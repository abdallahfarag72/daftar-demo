// Watches Daftar for approved specs and turns each one into a pull request.
// The agent only edits files. This script checks the result, commits, pushes
// and opens the pull request.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';

const { SUPABASE_URL, SUPABASE_KEY, RUNNER_TOKEN, WORKSPACE, REPO_URL, GIT_NAME, GIT_EMAIL } = process.env;
for (const [name, value] of Object.entries({ SUPABASE_URL, SUPABASE_KEY, RUNNER_TOKEN, WORKSPACE, REPO_URL, GIT_NAME, GIT_EMAIL })) {
  if (!value) throw new Error(`${name} is missing from runner/.env`);
}

const POLL_MS = 3000;
const AGENT_TIMEOUT_MS = 10 * 60 * 1000;
const ALLOWED_PATH = 'playground/';
const ONCE = process.argv.includes('--once');

// The agent and the tests it writes never see the runner's token or an API key.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|SUPABASE_|RUNNER_|GH_|GITHUB_)/.test(k)),
);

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
const runTests = () => run(process.execPath, ['--test', 'playground/**/*.test.mjs'], { env: cleanEnv });

async function prepareWorkspace(branch) {
  if (!existsSync(path.join(WORKSPACE, '.git'))) {
    await mkdir(WORKSPACE, { recursive: true });
    await git('clone', REPO_URL, '.');
  }
  await git('fetch', 'origin', 'main');
  await git('checkout', '--force', '-B', branch, 'origin/main');
  await git('clean', '-fd');
}

async function runAgent(specPath, report) {
  let result;
  const pending = [];
  const onLine = (line) => {
    let event;
    try { event = JSON.parse(line); } catch { return; }
    if (event.type === 'result') result = event;
    if (event.type !== 'assistant') return;
    for (const part of event.message.content) {
      if (part.type !== 'tool_use') continue;
      const file = part.input.file_path && path.basename(part.input.file_path);
      if (['Write', 'Edit'].includes(part.name)) pending.push(report(`Agent is editing ${file}`));
      if (part.name === 'Bash' && part.input.command?.trim() === 'npm test') pending.push(report('Agent is running the tests'));
    }
  };
  await run('claude', [
    '-p',
    '--model', 'sonnet',
    '--permission-mode', 'dontAsk',
    '--tools', 'Read,Write,Edit,Glob,Grep,Bash',
    '--allowedTools', 'Read,Write,Edit,Glob,Grep,Bash(npm test)',
    '--setting-sources', 'project',
    '--strict-mcp-config',
    '--output-format', 'stream-json', '--verbose',
  ], {
    env: cleanEnv,
    timeout: AGENT_TIMEOUT_MS,
    onLine,
    input: `Implement the approved spec in ${specPath}. Follow CLAUDE.md. `
      + 'Run the tests with exactly `npm test`. Finish with a two-sentence summary.',
  });
  await Promise.all(pending);
  if (!result || result.is_error) throw new Error(`Agent failed: ${result?.result ?? 'no result'}`);
  log(`Agent took ${Math.round(result.duration_ms / 1000)}s, ${result.num_turns} turns, `
    + `${result.permission_denials?.length ?? 0} blocked actions`);
  return result.result;
}

async function build(spec) {
  const report = async (message, extra = {}) => {
    log(message);
    await rpc('report_progress', { p_id: spec.id, p_message: message, ...extra });
  };
  try {
    const branch = `spec/${spec.slug}`;
    const specPath = `specs/${spec.slug}.md`;
    const specText = `# ${spec.title}\n\n${spec.body.replace(/\r\n/g, '\n').trim()}\n`;

    await prepareWorkspace(branch);
    await mkdir(path.join(WORKSPACE, 'specs'), { recursive: true });
    await writeFile(path.join(WORKSPACE, specPath), specText);
    await report('Agent started');
    const summary = await runAgent(specPath, report);

    if (await readFile(path.join(WORKSPACE, specPath), 'utf8') !== specText) {
      throw new Error('The agent changed the approved spec');
    }
    await git('add', '--all');
    const changed = (await git('diff', '--cached', '--name-only', '--no-renames')).split('\n').filter(Boolean);
    const code = changed.filter((f) => f !== specPath);
    const outside = code.filter((f) => !f.startsWith(ALLOWED_PATH));
    if (outside.length) throw new Error(`The agent changed files it should not: ${outside.join(', ')}`);
    if (!code.length) throw new Error(`The agent changed no code. It said: ${summary}`);

    await runTests();
    await report('Runner checked the changes and the tests pass');
    await git('commit', '-m', `feat: ${spec.title}`, '-m', 'Co-Authored-By: Claude <noreply@anthropic.com>');
    await git('push', '--force', 'origin', `HEAD:refs/heads/${branch}`);

    const existing = await run('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url', '--jq', '.[0].url // ""']);
    const url = existing || await run('gh', ['pr', 'create', '--base', 'main', '--head', branch, '--title', spec.title, '--body-file', '-'], {
      input: `Built from the approved spec in \`${specPath}\`.\n\n${summary}\n\n`
        + '🤖 Generated with [Claude Code](https://claude.com/claude-code)\n',
    });
    await report('Pull request is ready for review', { p_status: 'in_review', p_pr_url: url });
    log(url);
  } catch (error) {
    log(`FAILED: ${error.message}`);
    // Public page: keep local paths and command output in this terminal only.
    await rpc('report_progress', { p_id: spec.id, p_message: 'Build failed. See the runner terminal.', p_status: 'failed' })
      .catch((e) => log(`Could not report the failure: ${e.message}`));
  }
}

log('Runner is watching Daftar for approved specs. Press Ctrl+C to stop.');
for (;;) {
  try {
    const [spec] = await rpc('claim_spec', {});
    if (spec) {
      log(`Picked up "${spec.title}"`);
      await build(spec);
      if (ONCE) break;
    }
  } catch (error) {
    log(`Cannot reach Daftar, will retry: ${error.message}`);
  }
  await new Promise((r) => setTimeout(r, POLL_MS));
}
