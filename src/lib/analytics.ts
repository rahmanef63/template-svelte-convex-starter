import type { PostHog } from 'posthog-js/dist/module.no-external';

const defaultHost = 'https://us.i.posthog.com';
let client: Promise<PostHog> | undefined;

export async function capturePageview(env: Readonly<Record<string, string | undefined>>, url: URL) {
	const token = env.PUBLIC_POSTHOG_KEY;
	if (env.PUBLIC_POSTHOG_ENABLED !== 'true' || !token) return;
	try {
		const host = new URL(env.PUBLIC_POSTHOG_HOST || defaultHost);
		if (
			host.protocol !== 'https:' ||
			host.username ||
			host.password ||
			host.pathname !== '/' ||
			host.search ||
			host.hash
		)
			return;
		client ??= import('posthog-js/dist/module.no-external')
			.then(({ default: posthog }) => {
				posthog.init(token, {
					api_host: host.origin,
					autocapture: false,
					capture_pageview: false,
					capture_pageleave: false,
					disable_session_recording: true,
					disable_surveys: true,
					person_profiles: 'never',
					property_denylist: ['$referrer', '$initial_referrer', '$entry_referrer']
				});
				return posthog;
			})
			.catch((error: unknown) => {
				client = undefined;
				throw error;
			});
		(await client).capture('$pageview', { $current_url: url.origin + url.pathname });
	} catch {
		// Analytics is independent of app navigation.
	}
}
