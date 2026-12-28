# Booking work-status controls — owner UAT

Branch: `feat/booking-work-status`, based on production `c7f3544`.
Run `node uat/work-status-server.mjs`; preview http://127.0.0.1:8895/.
Use Dashboard → UAT ACTIVE WORK → Kemajuan kerja → Ubah status kerja.

## Findings and implementation

- Existing `updateStatus`, `markReadyForPickup`, `bookingStatusLabel`, payment/deposit
  guards, capacity checks, `fbSet` revision protection, shared rendering and Firestore
  watchers are reused. Dashboard active-work rows previously opened a filtered list;
  they now open Booking Details directly.
- The existing Kemajuan kerja disclosure opens with current status, recorded
  milestones and the new inline Ubah status kerja action. No separate booking UI.
- `booking-lifecycle.js` shares the existing forward graph and ready-for-pickup
  representation (`In Progress` plus `pickupReadyAt`) across old/new actions.
- Valid next stages are offered; reverse/terminal corrections require the explicit
  correction option, a 5–300-character reason and confirmation. Stage skipping is
  blocked. Reconfirming a booking still validates appointment details, actual deposit
  or a documented waiver, and capacity. No payment dialog opens from the new control.
- Status history is appended to the same booking document with before/after
  milestones, reason, actor UID and event time. Invalid active milestones are cleared
  only with their originals retained in history. Existing earlier milestones are
  retained, missing historical ones remain unknown, and chronology is checked.
- Repeated stages are no-ops. New saves require an authenticated, online, synced
  record; duplicate submissions, stale revisions and conflicts are rejected.
  Cloud failures remain visibly pending and use the existing sync/conflict workflow.
- Completion warns about the actual outstanding balance and explicitly confirms
  pickup, independently of payment. The original completion entry point also no
  longer opens payment entry or changes payment status as a side effect. Existing
  legacy ready-action local-first persistence is preserved.
- No status action creates, voids or edits payment records. Unpaid completed work
  remains in the existing Finance outstanding-balance action. Prices, deposits,
  payment totals and existing payment status stay untouched.
- Dashboard, Bookings, Calendar and customer history use the same updated booking.
  No new collections, infrastructure, dependencies, rules or billing changes.

## Focused verification

`node --test tests/booking-status.test.mjs tests/booking-workflow.test.mjs tests/smart-paste.test.mjs tests/date-format.test.mjs`

**41 passed, 0 failed.** Covers forward stages, explicit corrections, timestamp
preservation/archiving, chronology, aliases, idempotency, unpaid completion and debt
visibility, unchanged payment data, confirmation/capacity guards, authentication,
offline/stale/conflict denial, duplicate submits and storage/cloud failures, plus
existing booking/payment, Smart Paste and Malaysian-date/PDF regression checks.

Browser UAT used only synthetic local records. Reception/ready/completion,
cancelled confirmation and a reasoned Completed → In Progress correction passed.
Two browser clients observed the synchronized state across Dashboard, Bookings,
Calendar and customer history. The synthetic backend record reached revision 4,
retained the original arrival timestamp and three history entries, and archived
the cleared ready/completion milestones. All four seeded payments retained their
original IDs, amounts and revision 1; payment status/total stayed Terima Deposit/RM50.

Desktop and emulated 390 × 844 mobile checks passed: no document overflow; controls
meet 44px touch targets. Real Firebase writes and physical-device synchronization
were not exercised. Existing authentication and Firestore Security Rules are unchanged.

Production unchanged. Owner approval required before deployment. Additional cost RM0.

## Radio status editor refinement (isolated UAT)

- Replaces the native dropdown with five visible, labelled work-status radio rows,
  a compact current-status badge and Navy/Gold full-width save action.
- Invalid transitions remain disabled; reverse stages explain correction mode.
  Additional legacy stages appear only when current/relevant or correction is enabled.
- Cancellation stays in the existing separate Booking Details action menu.
- Correction reasons remain conditional; completion balance warnings remain conditional.
  Existing confirmation, history, authentication, synchronization and payment guards
  are unchanged. No schema, backend, rules or business-record changes.
- Focused regression: 41 passed. Browser checks at 390×844 and 1366×1000:
  no horizontal overflow, five default work-status rows, zero native status dropdowns,
  minimum 61px row touch targets and 44px save button. Verified correction enable/reset,
  conditional reason and balance warning, and cancellable save confirmation.
- Synthetic loopback preview only; production unchanged. Physical-device checks are
  not claimed. Owner approval is required before deployment. Additional cost RM0.

## Release booking-status-management-v1.0.1

Owner approved cc0f872 radio design plus two final refinements for direct release.
The action bar now occupies its own non-scrolling row above the existing Details
footer, rather than overlapping the scrolling form. Its actual height is reserved
by flex layout, including when recovery adds another button. Existing footer safe
area handling remains in place. Save uses the same form and submission handler.
Muat semula is hidden for normal editing and validation; shown for unsynced/conflict
records, stale revision/balance errors and uncertain cloud outcomes. Recovery still
reopens Booking Details from current state; it never clears pending records.

41 focused tests pass. Mobile 390x844: content bottom and action top both 660px,
no horizontal overflow, recovery hidden normally, correction explanation unobscured,
and confirmation safely cancelled. No production business-record writes authorized.
Rollback checkpoint: rollback/booking-status-management-v1.0.1 -> e22a047.
