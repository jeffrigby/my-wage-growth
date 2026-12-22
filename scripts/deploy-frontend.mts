// Build the frontend and publish it to the stack's bucket and CloudFront distribution.
// Usage: npm run deploy:frontend [-- <stack name>]   (needs Node 24+ and AWS credentials)
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REGION = 'us-east-1';
const stack = process.argv[2] ?? 'wage-growth-backend-sandbox';
const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}frontend/dist`;

const run = (command: string, args: string[], env = {}) =>
  execFileSync(command, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
const aws = (...args: string[]) => run('aws', [...args, '--region', REGION]);

const outputs: { OutputKey: string; OutputValue: string }[] = JSON.parse(
  execFileSync('aws', [
    'cloudformation', 'describe-stacks', '--stack-name', stack, '--region', REGION,
    '--query', 'Stacks[0].Outputs', '--output', 'json',
  ], { encoding: 'utf8' })
);
const output = (key: string): string => {
  const value = outputs.find(o => o.OutputKey === key)?.OutputValue;
  if (!value) throw new Error(`Stack ${stack} has no output named ${key}`);
  return value;
};
const domain = output('CloudFrontDistributionDomainName');
const target = `s3://${output('WageGrowthBucket')}/static`;

run('npm', ['run', 'build', '-w', 'frontend'], { VITE_CPI_DOMAIN: domain });

// Asset names change with their content, so browsers can keep them. Old ones stay in the
// bucket for pages that were opened before this deploy. index.html goes up after them.
aws('s3', 'sync', `${dist}/assets`, `${target}/assets`, '--cache-control', 'public, max-age=31536000, immutable');
aws('s3', 'sync', dist, target, '--exclude', 'assets/*', '--delete', '--cache-control', 'no-cache');
aws('cloudfront', 'create-invalidation', '--distribution-id', output('CloudFrontDistribution'),
  '--paths', '/*', '--query', 'Invalidation.Status', '--output', 'text');

console.log(`Published to https://${domain}`);
