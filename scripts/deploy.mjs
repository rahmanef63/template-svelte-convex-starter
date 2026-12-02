import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const {
	PROJECT_ENV,
	VERCEL_ENV,
	DEPLOY_TARGET,
	CONVEX_DEPLOY_KEY,
	CONVEX_EXPECTED_DEPLOYMENT,
	CONVEX_PRODUCTION_DEPLOYMENT
} = process.env;
const target = DEPLOY_TARGET ?? 'vercel';
assert(
	PROJECT_ENV === 'preview' || PROJECT_ENV === 'staging' || PROJECT_ENV === 'production',
	'Set PROJECT_ENV to preview, staging or production before deploying.'
);
const preview = PROJECT_ENV === 'preview';
assert(
	preview
		? target === 'vercel' && VERCEL_ENV === 'preview'
		: PROJECT_ENV === 'staging'
			? target === 'vercel' && VERCEL_ENV === 'production'
			: target === 'cloudflare' && !VERCEL_ENV,
	'Logical preview uses Vercel Preview, staging uses a dedicated Vercel Production target, and production uses Cloudflare.'
);
assert(
	CONVEX_EXPECTED_DEPLOYMENT &&
		(preview ? /^[a-z0-9-]+:[a-z0-9-]+$/ : /^[a-z0-9][a-z0-9-]+$/).test(CONVEX_EXPECTED_DEPLOYMENT),
	'Set the expected Convex deployment name or preview project reference.'
);
assert(
	preview
		? CONVEX_DEPLOY_KEY?.startsWith(`preview:${CONVEX_EXPECTED_DEPLOYMENT}|`)
		: CONVEX_DEPLOY_KEY?.startsWith(`prod:${CONVEX_EXPECTED_DEPLOYMENT}|`),
	'The deployment key does not match the logical environment and expected Convex resource.'
);
assert(
	PROJECT_ENV !== 'staging' ||
		(CONVEX_PRODUCTION_DEPLOYMENT && CONVEX_EXPECTED_DEPLOYMENT !== CONVEX_PRODUCTION_DEPLOYMENT),
	'Staging requires the name of a different production Convex deployment for comparison.'
);
assert(
	PROJECT_ENV !== 'production' || CONVEX_EXPECTED_DEPLOYMENT === CONVEX_PRODUCTION_DEPLOYMENT,
	'Production requires the exact configured production Convex deployment.'
);

const commands = [
	['run', 'verify'],
	[
		'x',
		'--no-install',
		'convex',
		'deploy',
		'--cmd',
		'bun run build',
		'--cmd-url-env-var-name',
		'PUBLIC_CONVEX_URL'
	]
];
for (const args of commands) {
	if (process.argv.includes('--dry-run')) console.log(`bun ${args.join(' ')}`);
	else {
		const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
		if (result.status !== 0) process.exit(result.status ?? 1);
	}
}
