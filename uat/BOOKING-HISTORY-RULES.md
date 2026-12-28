# Booking status Security Rules recovery — v1.0.2

Scope: owner-only `workStatusHistory`, preserving the exact exported production
Rules baseline in `security/firestore.pre-history.rules`. No historical record
migration, payment writes, collection changes, billing or new infrastructure.

- Booking field allowlist gains only `workStatusHistory`.
- New bookings may omit history or use an empty list. Updates append exactly one
  entry; the existing prefix cannot be edited, deleted, replaced or reordered.
- Eight event fields only: from, to, at, correction, reason, ownerUid, before, after.
- Actor must match the authenticated existing owner. Forward/correction graphs
  match booking-lifecycle.js. Corrections require 5–300 character reasons.
- UTC event time is checked for valid calendar/time and bounded future skew (5m).
  History ordering, snapshots and milestone chronology preserve Asia/Kuala_Lumpur
  legacy date-only semantics. Unknown original milestones remain unknown; no backdating.
- Snapshots must match actual original/resulting fields. Newly set milestone times
  must equal the validated event; original timestamps are retained or archived by
  permitted transitions. Snapshot null/missing values represent unknown originals.
- History appends may change lifecycle fields, revision and the existing completion
  profit schema marker only. Price, deposit, totalPaid/paymentStatus and financial
  records cannot change as part of the append.
- Existing owner-only reads/writes, other collection validators, enquiry intake,
  legacy records with no history, and existing delete denial remain unchanged.
- Once a record has history, lifecycle changes require an appended valid event.

Deployment safety: installed Windows app was closed with one persisted pending
correction to prevent its old 20-second retry loop submitting during Rules rollout.
Application remediation skips automatic sync AND automatic conflict resolution
for retained booking writes containing history. Manual Sync sekarang requires an
explicit per-record review/confirmation; existing revision-guarded transactions
remain in place. No pending flags, storage, records or payments were discarded.

## Verification

Actual Firebase Standard Edition Emulator, demo-csk-history, localhost only;
Auth 9105, Firestore 8087. Existing installed tools/JRE reused, no dependency installs.
98 checks pass: every normal/correction graph edge, authorization, actor spoofing,
extra/missing event fields, invalid/future/backdated dates, snapshots, revision,
prefix rewriting/reordering/removal, unauthorized lifecycle bypass, unchanged
financial fields, payment validator/delete denial, legacy/UTC+8 dates and multi-event history.
45 focused application tests pass, including retained-write auto-sync exclusion,
manual recovery cancellation/approval, old status flows, Smart Paste and MY dates/PDFs.
No production business-record writes used for smoke checks.

Reproduce: copy security/firestore.rules to uat/history-rules/firestore.rules (exact
bytes; verification asserts equality); use existing Firebase CLI to start emulators
with --project demo-csk-history --config uat/history-rules/firebase.json; run
node uat/history-rules/verify.mjs. This test script uses only fixed localhost endpoints.

## Rollback and recovery

Application baseline: 1205cc4; Rules baseline: exported 6 December published version.
Both are preserved by rollback/booking-status-management-v1.0.2 and this baseline file.
Rules rollback command (only with owner authorization): firebase deploy
--only firestore:rules --project cuci-seat-kereta --config security/firebase.rollback.json.
For an app rollback, preserve the retry guard or keep the pending-write app closed:
restoring old retry behavior while the new Rules remain active may submit the correction.

Pending correction (sanitized): Ready for Pickup -> In Progress; one correction event;
existing arrival preserved, original ready timestamp archived, reason present;
local based on revision 4, previously rejected proposed revision 5. It is NOT the
reported pickup case. Separate owner approval is required before any retry.
After approval: open online on the patched release, preserve a private backup,
compare local intention/history with the current cloud revision, then explicitly
confirm this one record in Sync sekarang. Do not use another device's cloud version
to overwrite the unsynced correction. If revision changed, stop and review the
existing conflict UI; do not discard either version or blindly repeat writes.
Verify server acknowledgement and the revision/history before considering recovered.
The reported pickup remains unchanged and needs separate explicit owner action;
never infer its time from payment or from the rejected correction.
