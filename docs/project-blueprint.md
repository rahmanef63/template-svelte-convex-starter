# Project provisioning blueprint v1

Generate public configuration with `bun scripts/print-project-blueprint.ts public-project.json`. Inputs are slug, GitHub owner, production and staging origins, authentication profile, and the Convex, storage and analytics switches. The generated steps describe dependencies. Provider account, resource discovery and verification remain part of project setup.

| Logical environment  | Hosting                  | Provider target | Convex                                                      |
| -------------------- | ------------------------ | --------------- | ----------------------------------------------------------- |
| Development          | Local Vite               | Development     | Separate development deployment                             |
| Pull request preview | Vercel                   | Preview         | Isolated preview deployment or unlinked                     |
| Staging              | Dedicated Vercel project | Production      | Production deployment of a dedicated staging Convex project |
| Production           | Cloudflare Workers       | Worker          | Production Convex project                                   |

The optional `bun run build:deploy` command requires `PROJECT_ENV`, `CONVEX_DEPLOY_KEY` and `CONVEX_EXPECTED_DEPLOYMENT`. Use `team:project` for a preview project reference. For staging and production, set `CONVEX_PRODUCTION_DEPLOYMENT` to the real production deployment name so the guard can distinguish it from staging. A dry run prints the commands after checking the mapping and key prefix. Regular `bun run build` has no provider write side effects. Use `DEPLOY_TARGET=cloudflare bun run build` for the Worker bundle.

The checklist schedules production resource preparation and environment updates after staging QA.

Select `AUTH_PROFILE=google-oidc` for the existing callback at `/auth/callback`, or select `better-auth` for `/api/auth/callback/google`. Google OAuth branding, audience, test users and separate clients are configured in Google Auth Platform. Set the matching client ID in Convex to keep notes scoped to the Google account subject. Better Auth uses encrypted, database-free cookies with a 30-minute session. Users sign in again after switching profiles.

Enable PostHog explicitly with `PUBLIC_POSTHOG_ENABLED=true` and a public `PUBLIC_POSTHOG_KEY`. Set `PUBLIC_POSTHOG_HOST` for a different HTTPS ingestion origin. The starter sends pageviews, with autocapture, replay and person profiles disabled.

Run `DEPLOY_TARGET=cloudflare bun run build`, `node scripts/smoke-cloudflare.mjs` and `bun run wrangler deploy --dry-run` to exercise local Worker routing and bindings and inspect upload size. A real staging rollout still needs its own OAuth, data ownership, analytics and enabled integration checks.

Keep secrets in each runtime's environment. Composio, SI-Coder and MSO are optional.
