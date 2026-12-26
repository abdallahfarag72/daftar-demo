// Puts the demo back to how it was at the `demo-start` tag, and makes sure the
// backup pull request (from the `demo-backup` tag) is open and ready to merge.
//   npm run demo:reset                       asks before changing anything
//   npm run demo:reset -- --keep-questions   leaves the question board alone
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { promisify } from 'node:util';

const { SUPABASE_URL, SUPABASE_KEY, RUNNER_TOKEN, REPO_URL, SITE_URL, GIT_NAME, GIT_EMAIL } = process.env;
const SLUG = process.env.REPO_SLUG ?? new URL(REPO_URL).pathname.slice(1).replace(/\.git$/, '');
const flag = (name) => process.argv.includes(name);
const BACKUP_BRANCH = 'backup/upvote-questions';
const PARTS = ['board', 'openspec']; // everything the agent can change

const exec = promisify(execFile);
const folder = await mkdtemp(path.join(tmpdir(), 'daftar-reset-'));
const run = async (command, ...args) => (await exec(command, args, { cwd: folder, windowsHide: true })).stdout.trim();
const git = (...args) => run('git', '-c', `user.name=${GIT_NAME}`, '-c', `user.email=${GIT_EMAIL}`, '-c', 'core.autocrlf=false', ...args);
const gh = (...args) => run('gh', ...args, '-R', SLUG);

async function resetDatabase(since, apply) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/reset_demo`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: RUNNER_TOKEN, p_since: since, p_questions: !flag('--keep-questions'), p_apply: apply }),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(`Daftar: ${result.message}`);
  return result;
}

// Makes board/ and openspec/ identical to a tag. Returns false if they already were.
async function restore(tag, message) {
  await git('rm', '-rq', '--ignore-unmatch', ...PARTS);
  await git('checkout', tag, '--', ...PARTS);
  if (!(await git('status', '--porcelain'))) return false;
  await git('commit', '-qm', message);
  return true;
}

async function main() {
  await git('clone', '-q', REPO_URL, '.');
  const since = await git('for-each-ref', 'refs/tags/demo-start', '--format=%(creatordate:iso-strict)');
  if (!since) throw new Error('The demo-start tag is missing');

  // Look first. Nothing is changed until the plan is confirmed.
  const found = await resetDatabase(since, false);
  if (found.busy) throw new Error('The agent is still working on a spec. Wait for it to finish, then try again.');
  const files = (await git('diff', '--name-only', 'demo-start', 'HEAD', '--', ...PARTS)).split('\n').filter(Boolean);
  const pulls = JSON.parse(await gh('pr', 'list', '--state', 'open', '--json', 'number,title,headRefName'))
    .filter((p) => p.headRefName.startsWith('spec/'));

  console.log(`\nGoing back to the demo start (${new Date(since).toLocaleString('en-GB')}):`);
  console.log(`  App and specs:   ${files.length ? `${files.length} files restored with a new commit` : 'already at the start'}`);
  console.log(`  Pull requests:   ${pulls.map((p) => `close #${p.number} ${p.title}`).join(', ') || 'none to close'}`);
  console.log(`  Daftar:          ${found.specs.length ? `delete ${found.specs.map((t) => `"${t}"`).join(', ')}` : 'nothing to delete'}`);
  console.log(`  Question board:  ${found.questions ? `delete ${found.questions} question(s) and their votes, permanently` : 'nothing to delete'}`);
  if (!flag('--yes')) {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await terminal.question('\nType "reset" to continue: ');
    terminal.close();
    if (answer.trim().toLowerCase() !== 'reset') return console.log('Nothing was changed.');
  }

  for (const pull of pulls) {
    await gh('pr', 'close', String(pull.number), '--comment', 'Closed by the demo reset.');
    await git('push', '-q', REPO_URL, '--delete', pull.headRefName);
  }
  const restored = await restore('demo-start', 'chore: reset the demo');
  if (restored) await git('push', '-q', REPO_URL, 'HEAD:refs/heads/main');
  const start = await git('rev-parse', 'HEAD');
  await resetDatabase(since, true);
  console.log('\nReset done.');

  // Rebuild the backup on top of the current main, so it can always be merged.
  const current = await git('rev-parse', '--verify', '-q', `origin/${BACKUP_BRANCH}`).catch(() => '');
  const upToDate = current && (await git('rev-parse', `${current}^`)) === start
    && !(await git('diff', '--name-only', current, 'demo-backup', '--', ...PARTS));
  if (!upToDate) {
    await restore('demo-backup', 'feat: Upvote questions (backup)');
    await git('push', '-q', '--force', REPO_URL, `HEAD:refs/heads/${BACKUP_BRANCH}`);
  }
  const url = await gh('pr', 'list', '--state', 'open', '--head', BACKUP_BRANCH, '--json', 'url', '--jq', '.[0].url // ""')
    || await gh('pr', 'create', '--base', 'main', '--head', BACKUP_BRANCH, '--title', 'Backup: Upvote questions', '--body',
      'A finished run of the upvoting feature, kept ready in case the live demo fails.\n\n'
      + 'Built by the agent from an approved spec during rehearsal. **Merge only if the live run does not work.** '
      + 'The demo reset opens a fresh copy.\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)');
  console.log(`Backup pull request: ${url}`);

  if (!restored || flag('--no-wait')) return;
  console.log('Waiting for the site to update...');
  for (const end = Date.now() + 4 * 60_000; Date.now() < end; await new Promise((r) => setTimeout(r, 4000))) {
    const online = await fetch(`${SITE_URL}/version.json?t=${Date.now()}`).then((r) => r.json()).catch(() => ({}));
    if (online.commit === start) return console.log('The site is back at the demo start.');
  }
  console.log(`The site has not updated yet. Check https://github.com/${SLUG}/actions`);
}

try {
  await main();
} catch (error) {
  console.error(`\nStopped: ${(error.stderr || error.message).trim()}\nFix this and run the reset again. It is safe to repeat.`);
  process.exitCode = 1;
} finally {
  await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
