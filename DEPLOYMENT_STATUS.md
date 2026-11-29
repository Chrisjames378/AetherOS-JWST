# Deployment status — AetherOS: JWST

Updated: 29 November 2026  
Working branch: `aetheros-jwst/production-readiness`  
Latest verified source commit at this update: `207cf423cd30b4d94e69cc920c8f996a4054cd40`

## Confirmed

- The existing production site remains online at https://aetheros-jwst.vercel.app/ and has not been redeployed or modified by this work.
- The working branch passes GitHub Actions: locked dependency install, TypeScript check, AI middleware tests, and Vite production build.
- Vercel project `aetheros-jwst` is configured for the Express framework, with Vite output generated under `public/`.
- The branch's first Express preview build reached READY, but its runtime smoke test returned HTTP 500 because Node 24 required an import attribute for the Firebase JSON config.
- The Firebase Admin config loader has been changed to use Node's `createRequire`, avoiding the JSON ESM import-attribute problem.

## Not yet confirmed

- The latest `createRequire` fix has not been deployed and smoke-tested on Vercel.
- The current preview URL must not be shared as a working demonstration until the homepage and `/api/health` return successful responses.
- Database connectivity, Firebase sign-in, Firestore persistence, and Gemini requests still need live integration tests.

## Deployment blocker

On 29 November 2026, Vercel's deployment API returned HTTP 402 with resource `api-deployments-free-per-day`: more than 100 deployments had been created and the API instructed us to retry after 86,400 seconds. No further deployment API attempts should be made until that limit resets or the account owner resolves the plan/resource limit.

After the limit resets:
1. Deploy the latest branch commit as a preview only.
2. Confirm deployment state is READY.
3. Check the homepage returns HTTP 200.
4. Check `/api/health` returns HTTP 200 and reports the expected service and integration-configuration flags.
5. Check static assets load without function errors.
6. Only then share the preview with potential collaborators or suppliers.

The main/production deployment must remain untouched until the preview passes these checks and the user explicitly approves promotion.
