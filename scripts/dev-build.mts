// Find the build promote.yml ships: the newest one deploy.yml put on dev, or the one for a commit.
// Prints sha=<commit> and run-id=<run> for GITHUB_OUTPUT.
// Usage: node scripts/dev-build.mts [<commit>]   (needs GH_TOKEN and GITHUB_REPOSITORY)

type Api = (path: string) => Promise<any>;
type Step = { name: string; conclusion: string | null };
type Job = { name: string; steps: Step[] };
type Artifact = { name: string; expired: boolean };

export const findDevBuild = async (api: Api, want = ''): Promise<{ sha: string; runId: number }> => {
  if (want && !/^[0-9a-f]{40}$/.test(want)) throw new Error(`Give the full 40-character commit SHA, not "${want}"`);
  const { workflow_runs: runs } = await api(
    `actions/workflows/deploy.yml/runs?branch=main&status=success&per_page=100${want && `&head_sha=${want}`}`
  );
  for (const run of runs) {
    // A tag can be named main too, so the branch name alone does not prove the commit is on main
    const { status } = await api(`compare/${run.head_sha}...main`);
    if (status !== 'identical' && status !== 'ahead') continue;
    // A run that a newer one overtook succeeds without deploying
    const { jobs }: { jobs: Job[] } = await api(`actions/runs/${run.id}/jobs`);
    const deployed = jobs.some(job =>
      job.name === 'deploy' && job.steps.some(step => step.name === 'Deploy' && step.conclusion === 'success'));
    if (!deployed) continue;
    const { artifacts }: { artifacts: Artifact[] } = await api(`actions/runs/${run.id}/artifacts`);
    if (!artifacts.some(artifact => artifact.name === 'release-build' && !artifact.expired)) {
      throw new Error(`The build of ${run.head_sha} has expired (90 days). Deploy main to dev again first.`);
    }
    return { sha: run.head_sha, runId: run.id };
  }
  throw new Error(`deploy.yml never put ${want || 'a commit'} on dev. Promote only what dev has run.`);
};

if (import.meta.main) {
  const api: Api = async path => {
    const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/${path}`, {
      headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`);
    return response.json();
  };
  const { sha, runId } = await findDevBuild(api, process.argv[2]);
  console.log(`sha=${sha}\nrun-id=${runId}`);
}
