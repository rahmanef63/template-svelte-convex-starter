import { betterAuth } from 'better-auth/minimal';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AuthConfig } from './config';
import { GOOGLE_ISSUER } from './oidc';
import type { Session } from './session';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const sessionSeconds = 30 * 60;

function auth(config: AuthConfig) {
	return betterAuth({
		baseURL: config.origin,
		secret: Buffer.from(config.sessionKey).toString('base64url'),
		advanced: { cookiePrefix: 'starter-better-auth', useSecureCookies: config.secure },
		session: {
			expiresIn: sessionSeconds,
			cookieCache: { enabled: true, strategy: 'jwe', maxAge: sessionSeconds, refreshCache: false }
		},
		account: { storeStateStrategy: 'cookie', storeAccountCookie: true, encryptOAuthTokens: true },
		socialProviders: {
			google: {
				clientId: config.clientId,
				clientSecret: config.clientSecret,
				prompt: 'select_account'
			}
		},
		logger: { disabled: true }
	});
}

export async function startBetterAuth(config: AuthConfig, request: Request) {
	const response = await auth(config).api.signInSocial({
		headers: request.headers,
		body: { provider: 'google', callbackURL: '/apps/notes', disableRedirect: true },
		asResponse: true
	});
	if (!response.ok) return new Response(null, { status: 502 });
	const { url } = (await response.json()) as { url?: string };
	if (!url || new URL(url).origin !== GOOGLE_ISSUER) return new Response(null, { status: 502 });
	const headers = new Headers({ location: url, 'referrer-policy': 'no-referrer' });
	for (const cookie of response.headers.getSetCookie()) headers.append('set-cookie', cookie);
	return new Response(null, { status: 303, headers });
}

export function betterAuthCallback(config: AuthConfig, request: Request) {
	return auth(config).handler(request);
}

export async function logoutBetterAuth(config: AuthConfig, request: Request) {
	const response = await auth(config).api.signOut({ headers: request.headers, asResponse: true });
	if (!response.ok) return new Response(null, { status: 502 });
	const headers = new Headers({ location: '/apps/notes' });
	for (const cookie of response.headers.getSetCookie()) headers.append('set-cookie', cookie);
	return new Response(null, { status: 303, headers });
}

export async function readBetterAuth(
	config: AuthConfig,
	request: Request
): Promise<{
	session: Session;
	idToken: string;
} | null> {
	const instance = auth(config);
	try {
		const session = await instance.api.getSession({ headers: request.headers });
		if (!session) return null;
		const { idToken } = await instance.api.getAccessToken({
			headers: request.headers,
			body: { useAccountCookie: true }
		});
		if (!idToken) return null;
		const { payload } = await jwtVerify(idToken, googleKeys, {
			issuer: GOOGLE_ISSUER,
			audience: config.clientId,
			algorithms: ['RS256'],
			requiredClaims: ['sub', 'exp']
		});
		if (!payload.sub || !payload.exp) return null;
		return {
			idToken,
			session: {
				subject: payload.sub,
				tokenIdentifier: GOOGLE_ISSUER + '|' + payload.sub,
				...(payload.email_verified === true && typeof payload.email === 'string'
					? { email: payload.email }
					: {}),
				expiresAt: Math.min(new Date(session.session.expiresAt).getTime(), payload.exp * 1000)
			}
		};
	} catch {
		return null;
	}
}
