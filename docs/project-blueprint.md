# Project provisioning blueprint v1

This is a planning contract, not a provider executor or a proof of successful setup.

- SvelteKit + Bun + Convex; use Vercel for PR previews and stable staging.
- Cloudflare Workers is the preferred production target, pending adapter/runtime acceptance in the starter. Node or Vercel production may be explicit alternatives.
- Stable staging and production use separate Convex projects. Local development uses a development deployment, not the staging production deployment. PR previews are isolated or unlinked.
- Google OIDC is the starter's implemented profile. Better Auth callback generation assumes the default base path; selecting it does not install Better Auth. Google OAuth client creation, branding, audience, test users, developer/support contacts, authorized domains and consent verification require the official Console.
- Only public, non-secret planning data belongs in this manifest. Provider IDs and URLs are outputs from actual resource discovery/provisioning. Keep app runtime, Convex, hosting build and provisioning credentials scoped separately.
- Composio, SI-Coder and MSO are optional. Prefer native API/CLI with explicit resource selection, dry-run, idempotency, approval for production, and live verification.
- Do not use Vercel's platform environment name as the logical project environment: a dedicated staging Vercel project has a platform Production target.
- Never overwrite existing project resources or mark checks complete from a plan.

Cloudflare integration acceptance: add maintained adapter and Wrangler with a reproducible lockfile; verify OIDC, crypto, streaming AI, MCP, runtime environment bindings, build size and local Worker tests; then run a live staging smoke test. Do not claim support before these checks pass.


Generate using `bun scripts/print-project-blueprint.ts public-project.json`. Input fields: slug, owner, productionOrigin, stagingOrigin, auth (none, google-oidc, better-auth), convex, storage, analytics. Do not include secrets. Existing deployment script remains unchanged pending explicit logical environment mapping.
