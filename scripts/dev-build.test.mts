import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findDevBuild } from './dev-build.mts';

const sha = (digit: string) => digit.repeat(40);
type Run = { id: number; head_sha: string; onMain?: string; deploy?: string; expired?: boolean };

const github = (runs: Run[]) => async (path: string) => {
  if (path.includes('/runs?')) {
    const want = /head_sha=(\w+)/.exec(path)?.[1];
    return { workflow_runs: runs.filter(run => !want || run.head_sha === want) };
  }
  const run = runs.find(({ id, head_sha }) => path.includes(`/runs/${id}/`) || path.includes(head_sha))!;
  if (path.startsWith('compare/')) return { status: run.onMain ?? 'ahead' };
  if (path.endsWith('/jobs')) return { jobs: [{ name: 'deploy', steps: [{ name: 'Deploy', conclusion: run.deploy ?? 'success' }] }] };
  return { artifacts: [{ name: 'release-build', expired: run.expired ?? false }] };
};

test('takes the newest build dev ran, past overtaken runs and commits not on main', async () => {
  const api = github([
    { id: 4, head_sha: sha('4'), deploy: 'skipped' },
    { id: 3, head_sha: sha('3'), onMain: 'diverged' },
    { id: 2, head_sha: sha('2') },
    { id: 1, head_sha: sha('1') },
  ]);
  assert.deepEqual(await findDevBuild(api), { sha: sha('2'), runId: 2 });
  assert.deepEqual(await findDevBuild(api, sha('1')), { sha: sha('1'), runId: 1 });
});

test('refuses a commit dev never ran, an expired build and a short SHA', async () => {
  const api = github([{ id: 1, head_sha: sha('1'), expired: true }]);
  await assert.rejects(findDevBuild(api, sha('9')), /never put/);
  await assert.rejects(findDevBuild(api), /expired/);
  await assert.rejects(findDevBuild(api, 'abc123'), /40-character/);
});
