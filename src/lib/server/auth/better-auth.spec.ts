import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, expect, test, vi } from 'vitest';
import {
	betterAuthCallback,
	logoutBetterAuth,
	readBetterAuth,
	startBetterAuth
} from './better-auth';
import { resolveAuthConfig } from './config';

afterEach(() => vi.unstubAllGlobals());

test('Better Auth signs in through Google and supplies the existing Convex identity', async () => {
	const origin = 'https://starter.example';
	const config = resolveAuthConfig({
		AUTH_ENABLED: 'true',
		AUTH_PROFILE: 'better-auth',
		AUTH_CLIENT_ID: 'fixture.apps.googleusercontent.com',
		AUTH_CLIENT_SECRET: 'fixture-secret',
		AUTH_SESSION_SECRET: Buffer.alloc(32, 13).toString('base64url'),
		PUBLIC_SITE_URL: origin
	});
	if (!config.enabled) throw new Error('Auth fixture failed to enable');
	const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
	const key = { ...(await exportJWK(publicKey)), kid: 'fixture', alg: 'RS256', use: 'sig' };
	const idToken = await new SignJWT({
		email: 'fixture@example.com',
		name: 'Fixture',
		email_verified: true
	})
		.setProtectedHeader({ alg: 'RS256', kid: key.kid })
		.setIssuer('https://accounts.google.com')
		.setAudience(config.clientId)
		.setSubject('google-subject')
		.setIssuedAt()
		.setExpirationTime('1h')
		.sign(privateKey);
	const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = input instanceof Request ? input.url : String(input);
		if (url === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [key] });
		if (url === 'https://oauth2.googleapis.com/token') {
			const accept =
				input instanceof Request ? await input.clone().text() : String(init?.body ?? '');
			expect(new URLSearchParams(accept).get('code_verifier')).toBeTruthy();
			return Response.json({
				access_token: 'fixture-access',
				id_token: idToken,
				token_type: 'Bearer',
				expires_in: 3600
			});
		}
		throw new Error('Unexpected provider URL');
	});
	vi.stubGlobal('fetch', fetcher);
	const cookies = new Map<string, string>();
	const updateCookies = (response: Response) => {
		for (const cookie of response.headers.getSetCookie()) {
			const pair = cookie.split(';', 1)[0];
			const separator = pair.indexOf('=');
			if (/Max-Age=0(?:;|$)/i.test(cookie)) cookies.delete(pair.slice(0, separator));
			else cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
		}
	};
	const request = (path: string, method = 'GET') =>
		new Request(origin + path, {
			method,
			headers: {
				origin,
				cookie: [...cookies].map(([name, value]) => name + '=' + value).join('; ')
			}
		});
	const start = await startBetterAuth(config, request('/auth/login'));
	expect(start.status).toBe(303);
	updateCookies(start);
	const provider = new URL(start.headers.get('location')!);
	const callback = await betterAuthCallback(
		config,
		request(
			'/api/auth/callback/google?code=fixture&state=' +
				encodeURIComponent(provider.searchParams.get('state')!)
		)
	);
	expect(callback.headers.get('location')).toBe('/apps/notes');
	updateCookies(callback);
	const session = await readBetterAuth(config, request('/apps/notes'));
	expect(session).toMatchObject({
		idToken,
		session: {
			subject: 'google-subject',
			tokenIdentifier: 'https://accounts.google.com|google-subject',
			email: 'fixture@example.com'
		}
	});
	const signedOut = await logoutBetterAuth(config, request('/auth/logout', 'POST'));
	expect(signedOut.status).toBe(303);
	updateCookies(signedOut);
	expect(await readBetterAuth(config, request('/apps/notes'))).toBeNull();
});
