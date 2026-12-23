// Deploy a finished build (backend/.aws-sam/build and frontend/dist) to dev or prod: the stack, then
// the site. GitHub Actions runs it for both; README.md, "Deployment", explains the pipeline.
// Usage: node scripts/deploy.mts <dev|prod>   (needs Node 24+, the AWS CLI and credentials)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Production is wage-growth-prod. Dev keeps the name it had when it was the only stack.
const STACKS: Record<string, { app: string; roles: string }> = {
  dev: { app: 'wage-growth-backend-sandbox', roles: 'wage-growth-deploy-dev' },
  prod: { app: 'wage-growth-prod', roles: 'wage-growth-deploy-prod' },
};
// Both stacks get the same build, so `npm run build:site` leaves this in place of the address
const PLACEHOLDER = 'site-domain.invalid';

const stack = STACKS[process.argv[2] ?? ''];
if (!stack) throw new Error('Usage: node scripts/deploy.mts <dev|prod>');

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}frontend/dist`;
const aws = (...args: string[]) =>
  execFileSync('aws', [...args, '--region', 'us-east-1'], { cwd: root, stdio: 'inherit' });

const outputsOf = (name: string) => {
  const outputs: { OutputKey: string; OutputValue: string }[] = JSON.parse(
    execFileSync('aws', [
      'cloudformation', 'describe-stacks', '--stack-name', name, '--region', 'us-east-1',
      '--query', 'Stacks[0].Outputs', '--output', 'json',
    ], { encoding: 'utf8' })
  );
  return (key: string): string => {
    const value = outputs.find(o => o.OutputKey === key)?.OutputValue;
    if (!value) throw new Error(`Stack ${name} has no output named ${key}`);
    return value;
  };
};

const indexFile = `${dist}/index.html`;
const builtIndex = readFileSync(indexFile, 'utf8');
if (!builtIndex.includes(PLACEHOLDER)) throw new Error('frontend/dist is not a build:site build');

// The stack. Parameters not named here, such as AlertEmail, keep the values they have.
const roles = outputsOf(stack.roles);
const packaged = join(tmpdir(), `${stack.app}.yaml`);
aws('cloudformation', 'package', '--template-file', 'backend/.aws-sam/build/template.yaml',
  '--s3-bucket', roles('ArtifactsBucketName'), '--output-template-file', packaged);
aws('cloudformation', 'deploy', '--stack-name', stack.app, '--template-file', packaged,
  '--role-arn', roles('ExecutionRoleArn'), '--capabilities', 'CAPABILITY_IAM', '--no-fail-on-empty-changeset',
  '--parameter-overrides', `PermissionsBoundaryArn=${roles('BoundaryArn')}`);

// The site. Asset names change with their content, so browsers can keep them. Old ones stay in the
// bucket for pages that were opened before this deploy. index.html goes up after them, and
// CloudFront keeps no-cache files for only a second, so there is no cache to clear.
const app = outputsOf(stack.app);
const domain = app('CloudFrontDistributionDomainName');
const target = `s3://${app('WageGrowthBucket')}/static`;
const index = builtIndex.replaceAll(PLACEHOLDER, domain);
writeFileSync(indexFile, index);
try {
  aws('s3', 'sync', `${dist}/assets`, `${target}/assets`, '--cache-control', 'public, max-age=31536000, immutable');
  aws('s3', 'sync', dist, target, '--exclude', 'assets/*', '--delete', '--cache-control', 'no-cache');
} finally {
  writeFileSync(indexFile, builtIndex);
}

for (let tries = 1; ; tries++) {
  const response = await fetch(`https://${domain}/`);
  if (response.ok && (await response.text()) === index) break;
  if (tries === 10) throw new Error(`https://${domain} does not serve this build (HTTP ${response.status})`);
  await sleep(3000);
}
console.log(`Published to https://${domain}`);
