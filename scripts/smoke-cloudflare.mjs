import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout } from 'node:timers/promises';
import { randomBytes } from 'node:crypto';

const port = 4201;
const origin = `http://localhost:${port}`;
const child = spawn(
	process.execPath,
	[
		'node_modules/wrangler/bin/wrangler.js',
		'dev',
		'--local',
		'--ip',
		'127.0.0.1',
		'--port',
		String(port),
		'--inspector-port',
		'0',
		'--var',
		`PUBLIC_SITE_URL:${origin}`,
		'--var',
		'PUBLIC_SEO_INDEXABLE:false',
		'--var',
		'PUBLIC_CONVEX_URL:',
		'--var',
		'AUTH_ENABLED:true',
		'--var',
		'AUTH_PROFILE:better-auth',
		'--var',
		'AUTH_CLIENT_ID:smoke.apps.googleusercontent.com',
		'--var',
		'AUTH_CLIENT_SECRET:fixture-only',
		'--var',
		`AUTH_SESSION_SECRET:${randomBytes(32).toString('base64url')}`,
		'--var',
		'AI_ENABLED:false',
		'--var',
		'MCP_CLIENT_ENABLED:false',
		'--var',
		'MCP_SERVER_ENABLED:false'
	],
	{
		stdio: ['ignore', 'inherit', 'inherit'],
		env: {
			...process.env,
			WRANGLER_SEND_METRICS: 'false',
			CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false'
		}
	}
);
const closed = once(child, 'close');
function request(path, options) {
	return fetch(origin + path, {
		redirect: 'manual',
		signal: AbortSignal.timeout(5_000),
		...options
	});
}
try {
	let ready = false;
	for (let attempt = 0; attempt < 100; attempt++) {
		assert.equal(child.exitCode, null, 'The Worker exited before startup.');
		try {
			ready = (await fetch(origin, { signal: AbortSignal.timeout(500) })).ok;
		} catch {
			// The local Worker is still starting.
		}
		if (ready) break;
		await setTimeout(200);
	}
	assert.ok(ready, 'The Worker did not start.');
	for (const path of ['/', '/apps/dashboard', '/apps/notes', '/apps/assistant']) {
		const response = await request(path);
		assert.equal(response.status, 200, path);
		assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
		const html = await response.text();
		assert.match(html, /noindex,nofollow/, path);
		if (path === '/') {
			const asset = html.match(/(_app\/immutable\/[^"'\s<>]+\.js)/)?.[1];
			assert.ok(asset);
			assert.match((await request('/' + asset)).headers.get('content-type') ?? '', /javascript/);
		}
	}
	const login = await request('/auth/login');
	assert.equal(login.status, 303);
	const google = new URL(login.headers.get('location'));
	assert.equal(google.origin, 'https://accounts.google.com');
	assert.equal(google.searchParams.get('redirect_uri'), origin + '/api/auth/callback/google');
	assert.equal(google.searchParams.get('code_challenge_method'), 'S256');
	assert.ok(google.searchParams.get('state'));
	assert.match(login.headers.get('set-cookie') ?? '', /HttpOnly/i);
	assert.equal((await request('/auth/callback')).status, 404);
	assert.equal((await request('/api/auth/get-access-token')).status, 404);
	const callback = await request('/api/auth/callback/google?code=fixture&state=invalid');
	assert.equal(callback.status, 302);
	assert.match(callback.headers.get('location') ?? '', /error=/);
	const token = await request('/auth/token', {
		method: 'POST',
		headers: { origin, 'content-type': 'application/json' },
		body: '{}'
	});
	assert.equal(token.status, 200);
	assert.deepEqual(await token.json(), { idToken: null });
	const ai = await request('/api/ai/config');
	assert.deepEqual(await ai.json(), {
		ai: { enabled: false, providers: [] },
		mcp: { enabled: false, servers: [] }
	});
	assert.equal(ai.headers.get('cache-control'), 'no-store');
	console.log(
		'Cloudflare Worker SSR, assets, runtime bindings, auth isolation and disabled AI/MCP passed.'
	);
} finally {
	child.kill('SIGTERM');
	await closed;
}
