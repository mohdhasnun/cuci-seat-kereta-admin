# Reliability Stage 1 v1.0.0

Independent production-based release. Base: 8d25789. Rollback reference: rollback/reliability-stage1-v1.0.0. Production URL: https://mohdhasnun.github.io/cuci-seat-kereta-admin/.

## Included
- Saving appears while actual writes are pending; read synchronization remains Syncing. Pending, Synced, Conflict, Sync Error and Offline remain explicit.
- Booking/payment conflicts are never resolved automatically by preferring the device. Existing owner-confirmed, version-guarded manual review and private conflict backup remain available.
- Failed booking edits explicitly retain local data and state that cloud persistence is unconfirmed.
- Ready-for-pickup notification is offered only after Firestore acknowledgement. Rejection or stale revision retains the local status/history as pending and does not open a customer notification. Duplicate Ready actions do not append another history entry.
- Versioned public service-worker assets update on normal reopen/reload. No forced reload while editing, cache deletion, localStorage/IndexedDB clearing or pending-queue deletion.

## Explicitly excluded
No Financial Integrity scripts, new collections, financial config, cutover activation, enrollment, financial restrictions, modified payment calculations, reporting changes, combined Payment & Pickup, Firebase Auth changes, Rules changes, backend changes or infrastructure changes. Existing payment recording and correction behavior stays exactly at 8d25789; this release does not certify financial-integrity problems as resolved. The unmerged financial UAT work remains on its separate branch.

## Independent verification
29 focused checks passed: 5 new Stage 1 separation/feedback/pending/PWA checks and 24 affected booking/status/recovery regressions. Three focused integration scenarios passed using real Firebase SDK + app functions against unchanged production Rules in localhost emulator: acknowledged status writes; rejected actor; stale revision. All three preserve the separate synthetic payment unchanged. The VM harness normalizes object prototypes before the real SDK, without changing application payloads. Earlier unchanged Rules/security and unrelated module results are reused; no historical audit or physical UAT PASS is claimed.

Pre-release authorized readback confirms current production Rules match the tested baseline. Rule source and release metadata are backed up privately under outputs/reliability-stage1/production-rules-before.json. No production business records are written during preflight or smoke checks.

## Deployment / rollback
Create and push rollback/reliability-stage1-v1.0.0 -> 8d25789 before updating main. Only fast-forward the isolated Stage 1 commit; stop on a moved production head. GitHub Pages uses the existing production site. Verify live release marker, service worker, unchanged Firebase configuration and Marketing asset availability, plus unchanged Rules release. No Firebase/Cloudflare deployment commands.

Rollback restores the prior app commit through a normal reviewed Git update. Rules and data remain untouched. Preserve pending writes and use existing backup/review; never clear storage or reset device queues as a recovery method.

## Stage 2 remains blocked
Privileged deployed source for fiuuNotify / generatePaymentLink is still unavailable: direct archive reads 403 and Functions download API billing-related denial. Local source/config/history searches are already complete. The observed runtime role is datastore.viewer, but alternate credentials/effective write grants cannot be excluded without source. Minimum owner action: authorized local source folder containing entry modules, package.json and imports, excluding keys/.env; no broader IAM access or billing activation is requested.

The previously reported physical UAT session is uncorroborated by the empty UAT database and is NOT used to approve this release. Financial activation, trusted enrollment, new financial Rules and Smart Payment & Pickup stay absent/disabled until their own mandatory gates and separate approval pass.

Additional infrastructure cost RM0. No redesign or new product features.
