# Phone preview delivery (review candidate)
The owner wants a persistent testing PWA on iPhone, including cellular access. Standard and preview deployments must use different origins, not just different paths, because browser storage and the cache namespace are origin-wide. Keep test data separate. No production sync or public release authorized by this change.

## Build and identity
Run Node 24, npm ci, npm test, npm run check, npm audit --package-lock-only --omit=dev --audit-level=high, then npm run build:phone-preview. This root-path build explicitly disables the cloud pilot, clears cloud endpoint/key inputs and uses a preview channel marker. The output is build/ (overwrites the previous local build output, not browser data). The manifest name is Chess Beta; page and footer identify preview. Icon artwork is still shared with the standard app. The standard Pages deployment is unchanged. Do not use the preview output for stable hosting.

## First optional controls
Settings has independently persisted per-origin voice and controller switches. Standard builds retain existing defaults; preview defaults both off. The current DistanceControls speech and remote/gamepad UI is gated, stopping active input when disabled. The distance panel itself, typed moves, ordinary board accessibility and activity actions remain available. Device-local preferences are deliberately outside current backup schema. No promise of a complete module manager, new controller/voice implementation, or cross-tab live preference propagation.

## Hosting and checks
Choose a separate persistent HTTPS hostname (e.g. dedicated Vercel or Cloudflare project); verify account authorization and project, use exact reviewed commit/build, confirm all required checks and pin the preview to that revision. Never connect to the current stable site or auto-promote every PR. Static assets only; no credentials or user data. Verify routing, manifest, engine, service-worker caching, actual iPhone Safari and Add to Home Screen, cellular access, airplane cold start, separate storage, update and rollback. Preserve original backup and don't clear existing site data. Host configuration, live URL and physical testing are still pending.

## Incident
PR #23 8b2a116 failed mobile WebKit offline navigation from Analysis to Play (run 49255942662, job 151537495295); 120 passed, 9 skipped, 1 failed. Rerun requested without weakening assertions; preserve original trace and inspect result independently. No claim of resolution.
