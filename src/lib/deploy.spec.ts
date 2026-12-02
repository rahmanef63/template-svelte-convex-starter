import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';

test.each([
	['preview', 'vercel', 'preview', 'team:project', 'preview:team:project|test-key', true],
	['preview', 'vercel', 'preview', 'team:other', 'preview:team:project|test-key', false],
	['preview', 'vercel', 'preview', 'starter-staging', 'prod:starter-staging|test-key', false],
	['staging', 'vercel', 'production', 'starter-staging', 'prod:starter-staging|test-key', true],
	['staging', 'vercel', 'preview', 'starter-staging', 'prod:starter-staging|test-key', false],
	['staging', 'vercel', 'production', 'starter-prod', 'prod:starter-prod|test-key', false],
	['staging', 'vercel', 'production', 'starter-staging', 'prod:starter-prod|test-key', false],
	['production', 'cloudflare', '', 'starter-prod', 'prod:starter-prod|test-key', true],
	['production', 'vercel', 'production', 'starter-prod', 'prod:starter-prod|test-key', false],
	['', 'vercel', 'production', 'starter-prod', 'prod:starter-prod|test-key', false]
])('guards logical %s on %s / %s (%s)', (logical, target, platform, expected, key, allowed) => {
	const result = spawnSync(process.execPath, ['scripts/deploy.mjs', '--dry-run'], {
		encoding: 'utf8',
		env: {
			...process.env,
			PROJECT_ENV: logical,
			DEPLOY_TARGET: target,
			VERCEL_ENV: platform,
			CONVEX_EXPECTED_DEPLOYMENT: expected,
			CONVEX_PRODUCTION_DEPLOYMENT: 'starter-prod',
			CONVEX_DEPLOY_KEY: key
		}
	});
	expect(result.status === 0).toBe(allowed);
	if (allowed) {
		expect(result.stdout.split('\n')[0]).toBe('bun run verify');
		expect(result.stdout).toContain('--cmd-url-env-var-name PUBLIC_CONVEX_URL');
	} else expect(result.stdout).toBe('');
	expect(result.stdout + result.stderr).not.toContain('test-key');
});
