import { error } from '@sveltejs/kit';
import { configuredAuth } from '$lib/server/auth/session';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, url }) => {
	const config = configuredAuth();
	if (config.profile !== 'better-auth') error(404, 'Sign-in route is not enabled.');
	if (url.origin !== config.origin) error(400, 'Open sign-in on the configured application URL.');
	const { betterAuthCallback } = await import('$lib/server/auth/better-auth');
	return betterAuthCallback(config, request);
};
