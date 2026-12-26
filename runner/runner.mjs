// Watches Daftar and does two kinds of work, both with OpenSpec:
//   1. an idea            -> the agent proposes a spec for the owner to review
//   2. an approved spec   -> the agent applies it, and this script opens a pull request
// The agent only edits files. This script checks the result, archives the
// OpenSpec change, commits, pushes and opens the pull request.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';

const { SUPABASE_URL, SUPABASE_KEY, RUNNER_TOKEN, WORKSPACE, REPO_URL, SITE_URL, GIT_NAME, GIT_EMAIL } = process.env;
for (const [name, value] of Object.entries({ SUPABASE_URL, SUPABASE_KEY, RUNNER_TOKEN, WORKSPACE, REPO_URL, SITE_URL, GIT_NAME, GIT_EMAIL })) {
  if (!value) throw new Error(`${name} is missing from runner/.env`);
}

const POLL_MS = 3000;
const AGENT_TIMEOUT_MS = 10 * 60 * 1000;
const CODE_PATH = 'board/src/';
const REVIEW_CHECK_MS = 5_000;
const ONCE = process.argv.includes('--once');

// The agent and the tests it writes never see the runner's token or an API key.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|SUPABASE_|RUNNER_|GH_|GITHUB_)/.test(k)),
);
cleanEnv.OPENSPEC_TELEMETRY = '0';
cleanEnv.NG_CLI_ANALYTICS = 'false';
cleanEnv.CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR = '1'; // a `cd` lasts for one command only
// Let the agent call this project's own `openspec`. Windows spells the variable "Path".
const pathKey = Object.keys(cleanEnv).find((k) => k.toUpperCase() === 'PATH');
cleanEnv[pathKey] = path.join(WORKSPACE, 'node_modules', '.bin') + path.delimiter + cleanEnv[pathKey];

const log = (message) => console.log(`${new Date().toLocaleTimeString('en-GB')}  ${message}`);

async function rpc(name, args) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: RUNNER_TOKEN, ...args }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function run(command, args, { input, onLine, timeout = 120_000, env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: WORKSPACE, env, windowsHide: true });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      // On Windows, kill() leaves child processes running; taskkill /T stops this tree.
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      else child.kill('SIGKILL');
    }, timeout);
    child.stdout.setEncoding('utf8').on('data', (d) => (stdout += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (stderr += d));
    if (onLine) createInterface({ input: child.stdout }).on('line', onLine);
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && !timedOut) return resolve(stdout.trimEnd());
      const why = timedOut ? 'timed out' : `exited with ${code}`;
      reject(new Error(`${command} ${args[0]} ${why}: ${(stderr || stdout).trim().slice(-300)}`));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
  });
}

// The repo is public, so never fall back to this computer's own Git name and email.
const git = (...args) => run('git', ['-c', `user.name=${GIT_NAME}`, '-c', `user.email=${GIT_EMAIL}`, ...args]);
const NPM = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
const npm = (...args) => run(process.execPath, [NPM, ...args], { env: cleanEnv, timeout: 5 * 60 * 1000 });
const openspec = (...args) => run(process.execPath, ['node_modules/@fission-ai/openspec/bin/openspec.js', ...args], { env: cleanEnv });
const inWorkspace = (...parts) => path.join(WORKSPACE, ...parts);
// Permission rules need a full path (E:\x -> //e/x). Relative ones break when the agent changes folder.
const rulePath = (glob) => '/' + path.resolve(WORKSPACE).replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`).replaceAll('\\', '/') + `/${glob}`;

async function prepareWorkspace(branch) {
  if (!existsSync(inWorkspace('.git'))) {
    await mkdir(WORKSPACE, { recursive: true });
    await git('clone', REPO_URL, '.');
  }
  await git('fetch', 'origin', 'main');
  await git('checkout', '--force', '-B', branch, 'origin/main');
  await git('clean', '-fd');

  const lock = createHash('sha256').update(await readFile(inWorkspace('package-lock.json'))).digest('hex');
  const marker = inWorkspace('node_modules', '.daftar-lock');
  if (await readFile(marker, 'utf8').catch(() => '') !== lock) {
    log('Installing packages in the workspace');
    await npm('ci', '--ignore-scripts', '--no-audit', '--no-fund');
    await writeFile(marker, lock);
  }
}

const changeDir = (spec) => `openspec/changes/${spec.slug}`;

// The change's Markdown files, as { "proposal.md": "...", "specs/x/spec.md": "..." }.
async function readChange(spec) {
  const dir = inWorkspace(changeDir(spec));
  const names = await readdir(dir, { recursive: true }).catch(() => []);
  const files = {};
  for (const name of names.filter((n) => n.endsWith('.md')).sort()) {
    files[name.replaceAll('\\', '/')] = (await readFile(path.join(dir, name), 'utf8')).replace(/\r\n/g, '\n');
  }
  return files;
}

async function writeChange(spec) {
  const root = inWorkspace(changeDir(spec));
  await rm(root, { recursive: true, force: true });
  await openspec('new', 'change', spec.slug);
  for (const [name, text] of Object.entries(spec.files)) {
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || !file.endsWith('.md')) throw new Error(`Unexpected file name: ${name}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  }
}

const countTasks = (text = '') => ({
  done: (text.match(/^\s*- \[\s*x\s*\]/gim) ?? []).length,
  total: (text.match(/^\s*- \[[^\]]*\]/gm) ?? []).length,
});

async function changedFiles() {
  await git('add', '--all');
  const names = await git('diff', '--cached', '--name-only', '--no-renames');
  return names.split('\n').filter(Boolean);
}

// Runs one agent step. onActivity(message) is told about each visible action, and
// onStep() runs, one at a time, whenever the agent may have changed files.
async function runAgent(prompt, { edit, tests, onActivity, onStep }) {
  let result;
  let queue = Promise.resolve();
  const enqueue = (job) => { queue = queue.then(job).catch((e) => log(`Progress not shown: ${e.message}`)); };
  const onLine = (line) => {
    let event;
    try { event = JSON.parse(line); } catch { return; }
    if (event.type === 'result') result = event;
    if (event.type === 'user') enqueue(onStep);
    if (event.type !== 'assistant') return;
    for (const part of event.message.content) {
      if (part.type !== 'tool_use') continue;
      const command = part.input.command?.trim();
      const file = part.input.file_path && path.basename(part.input.file_path);
      if (part.name === 'Bash' && /^(openspec|npm test|npm run build)( [^\n;&|<>$`]+)?$/.test(command)) enqueue(() => onActivity(`$ ${command}`));
      if (['Write', 'Edit'].includes(part.name) && file !== 'tasks.md') enqueue(() => onActivity(`Agent is writing ${file}`));
    }
  };
  const allowed = ['Skill', 'Read', 'Glob', 'Grep',
    ...edit.map((glob) => `Edit(${rulePath(glob)})`),
    ...['list', 'show', 'status', 'instructions', 'context', 'validate', 'schemas', 'new change'].map((c) => `Bash(openspec ${c} *)`),
    ...(tests ? ['Bash(npm test)', 'Bash(npm test *)', 'Bash(npm run build)'] : [])];
  try {
    await run('claude', [
      '-p',
      '--model', 'sonnet',
      '--permission-mode', 'dontAsk',
      '--tools', 'Skill,Read,Write,Edit,Glob,Grep,Bash',
      '--allowedTools', allowed.join(','),
      '--setting-sources', 'project',
      '--strict-mcp-config',
      '--output-format', 'stream-json', '--verbose',
    ], { env: cleanEnv, timeout: AGENT_TIMEOUT_MS, onLine, input: prompt });
  } finally {
    await queue;
  }
  if (!result || result.is_error) throw new Error(`Agent failed: ${result?.result ?? 'no result'}`);
  log(`Agent took ${Math.round(result.duration_ms / 1000)}s, ${result.num_turns} turns`);
  for (const d of result.permission_denials ?? []) log(`  blocked: ${d.tool_name} ${JSON.stringify(d.tool_input).slice(0, 160)}`);
  return result.result;
}

// Step 1: idea (plus any change request) -> spec files for review.
async function propose(spec, report) {
  await prepareWorkspace(`spec/${spec.slug}`);
  const revising = spec.feedback && Object.keys(spec.files).length > 0;
  let shown = '';
  if (revising) {
    await writeChange(spec);
    shown = JSON.stringify(await readChange(spec));
  }
  const share = async () => {
    const files = await readChange(spec);
    const now = JSON.stringify(files);
    if (now === shown) return;
    await report(null, { p_files: files });
    shown = now;
  };

  await report(revising ? 'OpenSpec update: revising the spec' : 'OpenSpec propose: writing the spec');
  const idea = `Title: ${spec.title}\n\n${spec.body}`;
  await runAgent(revising
    ? `/openspec-update-change ${spec.slug}\n\nRevise all affected planning files of this change. The owner reviewed them and asked for:\n\n${spec.feedback}\n\nThe original idea was:\n\n${idea}`
    : `/openspec-propose ${spec.slug}\n\nUse exactly "${spec.slug}" as the change name. The owner's idea:\n\n${idea}`,
  { edit: [`${changeDir(spec)}/**`], tests: false, onActivity: report, onStep: share });

  const outside = (await changedFiles()).filter((f) => !f.startsWith(`${changeDir(spec)}/`));
  if (outside.length) throw new Error(`The agent changed files it should not: ${outside.join(', ')}`);
  const files = await readChange(spec);
  for (const name of ['proposal.md', 'design.md', 'tasks.md']) if (!files[name]) throw new Error(`The agent did not write ${name}`);
  await report(`$ openspec validate ${spec.slug} --strict`);
  await openspec('validate', spec.slug, '--type', 'change', '--strict');
  await report('The spec is valid and ready for your review', { p_files: files, p_status: 'ready' });
}

// Step 2: approved spec files -> pull request.
async function apply(spec, report) {
  const branch = `spec/${spec.slug}`;
  await prepareWorkspace(branch);
  await writeChange(spec);

  let ticked = 0;
  const showTasks = async () => {
    const text = (await readChange(spec))['tasks.md'];
    const { done, total } = countTasks(text);
    if (done === ticked) return;
    await report(`Task ${done} of ${total} done`, { p_tasks: text });
    ticked = done;
  };
  await report('OpenSpec apply: building the approved spec');
  const summary = await runAgent(
    `/openspec-apply-change ${spec.slug}\n\nThe owner approved this change. Complete every task, ticking each one in tasks.md `
      + 'as soon as it is done. Run the tests with exactly `npm test` from the project root. '
      + 'Read files with the Read tool, not the shell. Finish with a two-sentence summary of what changed for users.',
    { edit: [`${CODE_PATH}**`, `${changeDir(spec)}/tasks.md`], tests: true, onActivity: report, onStep: showTasks },
  );

  // Nothing but task checkboxes may differ from what the owner approved.
  const built = await readChange(spec);
  const { done, total } = countTasks(built['tasks.md']);
  if (!total || done < total) throw new Error(`Only ${done} of ${total} tasks are done. The agent said: ${summary}`);
  const untick = (files) => JSON.stringify(Object.entries(files).sort().map(([name, text]) =>
    [name, name === 'tasks.md' ? text.replace(/^(\s*- \[)[^\]]*\]/gm, '$1 ]') : text]));
  if (untick(built) !== untick(spec.files)) throw new Error('The agent changed the approved spec');

  const code = (await changedFiles()).filter((f) => !f.startsWith(`${changeDir(spec)}/`));
  const outside = code.filter((f) => !f.startsWith(CODE_PATH));
  if (outside.length) throw new Error(`The agent changed files it should not: ${outside.join(', ')}`);
  if (!code.length) throw new Error(`The agent changed no code. It said: ${summary}`);

  await Promise.all([npm('test'), npm('run', 'build')]);
  await report('Runner checked the changes: the tests pass and the app builds');
  await report(`$ openspec archive ${spec.slug}`);
  await openspec('archive', spec.slug, '--yes');
  await openspec('validate', '--all', '--strict');
  await report('The current specs now include this change');

  await git('add', '--all');
  await git('commit', '-m', `feat: ${spec.title}`, '-m', 'Co-Authored-By: Claude <noreply@anthropic.com>');
  await git('push', '--force', 'origin', `HEAD:refs/heads/${branch}`);
  const existing = await run('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url', '--jq', '.[0].url // ""']);
  const url = existing || await run('gh', ['pr', 'create', '--base', 'main', '--head', branch, '--title', spec.title, '--body-file', '-'], {
    input: `Built from version ${spec.version} of the spec, as approved in Daftar.\n\n${summary}\n\n`
      + 'Merging this also updates the current specs in `openspec/specs/`.\n\n'
      + '🤖 Generated with [Claude Code](https://claude.com/claude-code)\n',
  });
  await report('Pull request is ready for review', { p_status: 'in_review', p_pr_url: url });
  log(url);
}

const reporter = (spec) => async (message, extra = {}) => {
  if (message) log(message);
  await rpc('report_progress', { p_id: spec.id, p_message: message, ...extra });
};

async function work(spec) {
  const report = reporter(spec);
  try {
    await (spec.status === 'writing' ? propose : apply)(spec, report);
  } catch (error) {
    log(`FAILED: ${error.message}`);
    // Public page: keep local paths and command output in this terminal only.
    await report('This step failed. See the runner terminal.', { p_status: 'failed' })
      .catch((e) => log(`Could not report the failure: ${e.message}`));
  }
}

// Follow pull requests after the build: merged on GitHub, then really online.
const checkedAgainst = new Map(); // spec id -> the online commit it was last compared with
async function checkReviews() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/specs?select=id,title,status,pr_url&status=in.(in_review,merged)`, {
    headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Reading reviews: ${res.status}`);
  for (const spec of await res.json()) {
    const pr = async (field) => run('gh', ['pr', 'view', spec.pr_url, '--json', field.split('.')[0], '--jq', `.${field}`]);
    if (spec.status === 'in_review') {
      const state = await pr('state');
      if (state === 'MERGED') await reporter(spec)('Owner merged the pull request. Going live…', { p_status: 'merged' });
      if (state === 'CLOSED') await reporter(spec)('The pull request was closed without merging', { p_status: 'failed' });
      continue;
    }
    const online = await onlineCommit();
    if (!online || checkedAgainst.get(spec.id) === online) continue;
    const repo = new URL(spec.pr_url).pathname.split('/').slice(1, 3).join('/');
    const position = await run('gh', ['api', `repos/${repo}/compare/${await pr('mergeCommit.oid')}...${online}`, '--jq', '.status']);
    checkedAgainst.set(spec.id, online);
    if (['identical', 'ahead'].includes(position)) await reporter(spec)('The change is live', { p_status: 'live' });
  }
}

// The deployment writes the commit it was built from into version.json.
async function onlineCommit() {
  const res = await fetch(`${SITE_URL}/version.json?t=${Date.now()}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) return null;
  const { commit } = await res.json();
  return /^[0-9a-f]{40}$/.test(commit) ? commit : null;
}

await mkdir(WORKSPACE, { recursive: true });
await rpc('release_stuck', {});
await prepareWorkspace('idle'); // install packages now, not during the first job
log('Runner is watching Daftar. Press Ctrl+C to stop.');
let nextReviewCheck = 0;
for (;;) {
  try {
    const [spec] = await rpc('claim_spec', {});
    if (spec) {
      log(`Picked up "${spec.title}"`);
      await work(spec);
      if (ONCE) break;
    }
    if (Date.now() >= nextReviewCheck) {
      nextReviewCheck = Date.now() + REVIEW_CHECK_MS;
      await checkReviews();
    }
  } catch (error) {
    log(`Will retry: ${error.message}`);
  }
  await new Promise((r) => setTimeout(r, POLL_MS));
}
