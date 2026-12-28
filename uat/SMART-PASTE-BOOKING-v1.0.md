# CSK Smart Paste Booking v1.0 — owner UAT

Isolated branch: `feat/smart-paste-booking`, based on production `46347bb`.
Start: `node uat/smart-paste-server.mjs`.
Preview: http://127.0.0.1:8898/ → Booking baru → Paste WhatsApp.
This fixture replaces Firebase with the existing local synthetic datastore. Its
loopback/Origin checks and self-only connection policy prevent production writes.
No real authentication, Firestore or physical Pixel 7 verification is claimed.

## Scope and safety

- Client-side parser, no dependencies, external text services or raw-message storage.
- Malay/English labels, WhatsApp formatting/entities, multiline service values,
  Malaysian phones, uppercase plates, embedded dates/times, explicit prices/deposits.
- Editable review; missing/ambiguous values highlighted. Numeric dates use Malaysian
  day/month/year, with a warning where month/day is also plausible. No guessed year.
- Customer phone/plate matching reuses loaded booking/customer identities. Owner must
  select a match. Conflicting names/phones must be corrected before population;
  an existing phone cannot be bypassed by choosing a new customer.
- Quoted service imports as one editable service item; no speculative catalogue
  splitting or price allocation. Missing price stays blank, never FOC by inference.
- Population clears pasted source text, preserves the normal validation/capacity flow,
  and sets Pending rather than assuming a confirmed or paid booking. Existing
  recorded payments are not read or written by this adapter. Save stays explicit.
- Edit/conversion/in-flight-save flows cannot use Smart Paste; manual booking remains.

## Focused results

`node --test tests/smart-paste.test.mjs tests/booking-workflow.test.mjs`

16 tests: extraction, aliases, invalid/ambiguous dates, missing fields, duplicate
identity matching, XSS-safe text rendering, required deposit versus received payment,
adapter field population, untouched ledgers and existing booking/payment regression.

Browser UAT: owner sample populated with missing price/payment blank; confirmation
required; two conflicting plate matches required explicit customer selection;
one explicitly saved synthetic booking reused `smart-owner-a`, price RM150,
requested deposit RM50, status Pending, zero payment records. Raw text cleared.
Existing save confirmation and success dialog remained operational.
390 × 844 responsive check: review contained within viewport, apply target 44px.

Owner review pending. Production unchanged. RM0 additional infrastructure.

## Final focused mobile UX refinement

- Root cause of document overflow: the mobile booking page expanded its parent
  content width by 36px with -18px side margins, while the current content gutter
  was 16px. Both now use the same inherited gutter variable; no overflow clipping.
- Successful extraction collapses the source text. “Edit mesej asal” reopens the
  unchanged source; editing invalidates the old review until re-extraction.
- Only one editable workflow is rendered: review while confirming the paste,
  then the existing booking form. Cancel restores manual entry without losing
  pre-existing form values. “Sahkan & isi borang” explicitly confirms the review,
  removing the redundant general checkbox. Customer-match confirmation remains.
- Browser checks at 320 × 568 and 390 × 844: document scroll width equals client
  width during review and after population; confirmation target remains 44px.
  Missing price remains highlighted, source editing/re-extraction works, unresolved
  customer selection is blocked, confirmed form population preserves RM50 requested
  deposit and blank actual payment. No booking saved during this refinement check.
- All existing 16 focused tests pass unchanged. No parser, backend, payment,
  authentication or production changes. Final owner approval still required.

## Synthetic review message

```text
Booking untuk 17 Januari 2027, jam 9.30 pagi.

Nama: UAT Ahmad
Telefon: 0123456789
Model kereta: Bezza
No. plat: VXX 1234
Servis: Cucian bumbung & stain treatment
Harga servis: RM150
Deposit diminta: RM50
```

Two synthetic customers deliberately share that plate to exercise conflict handling.

## Shared normalization included in final UX refinement

- `booking-normalization.js` supplies the same name/plate functions to manual
  New Booking blur/save handlers, customer selection, and Smart Paste review/apply.
  Names are uppercase with trimmed, single whitespace. Only explicit form saves
  persist the normalized values; no load-time migration or historical bulk update.
- Recognized letter-prefix/1–4-digit/optional-letter-suffix plates receive a single
  prefix/number space; leading zeros and suffix letters survive. Mixed special
  series and diplomatic numeric-group formats are conservatively preserved.
  Matching ignores normalized spacing/separators without rewriting source records.
- Malay and English confirmation sentences populate the existing date and time
  fields as Malaysia civil date/time. The parser uses `Asia/Kuala_Lumpur` for
  weekday verification, independent of the device timezone. Numeric date ambiguity,
  conflicting accompanying weekdays and missing times retain review warnings.
- Existing 16 regression tests retained (name expectations updated to uppercase),
  plus five focused normalization/date/manual-entry tests: all 21 pass.
- Browser: manual ` ahmad  bin ali ` → `AHMAD BIN ALI`, `vxx-1234` → `VXX 1234`;
  mismatched Monday/17 January 2027 flagged; matching Sunday date and 9.30 pagi
  populate `2027-01-17` / `9:30 AM`. Legacy mixed-case customer identity still
  requires selection and matches correctly. Requested deposit stays RM50 and
  received payment blank; no save or financial write performed in this check.
- Responsive 320 × 568 and 390 × 844 checks retain zero document overflow, collapsed
  source text, highlighted missing price and 44px confirmation action.

Production unchanged. No new infrastructure, dependencies or monthly cost.

## Consolidated pre-release verification

One focused regression run: `node --test tests/smart-paste.test.mjs tests/booking-workflow.test.mjs`.
**22 passed, 0 failed.** No additional UI changes or UAT cycle.

- All nine canonical CSK Sales Assistant labels verified with both inline and
  next-line values; an empty template keeps values blank and highlights omissions.
- Canonical and legacy sentence-based messages both populate the real booking
  adapter with normalized name/plate, appointment date/time and explicit prices.
- Shared manual-entry normalization, suffix/special plate preservation, Malaysia
  timezone/weekday warnings, existing customer identity matching, booking validation,
  duplicate-submit prevention and payment regression checks remain passing.
- Required deposit stays separate from received-payment text. Population preserves
  existing booking/payment records and customer ID, leaves actual payment blank,
  and never calls booking save or financial writes.

Ready for owner-authorized production deployment with accepted UAT limitations.
Approval is still required; nothing has been pushed or deployed in this checkpoint.

## Production release: smart-paste-booking-v1.0.0

Owner authorized deployment of `aef420f`. The final requested formatting check
identified and corrected emoji-prefixed label recognition and section boundaries
without changing the accepted UI. Decorated and undecorated official-template
fixtures now produce identical values. Release checks: **23 passed, 0 failed**.

Release includes approved normalization and UX work. Authentication, authorization,
Firestore rules, Worker integrations, and business-data migrations are unchanged.
Production smoke checks are read-only; no synthetic bookings or payments are saved.
Installed PWAs retain the existing network-first HTML update behavior on online reopen.
Rollback checkpoint: `rollback/smart-paste-booking-v1.0.0` (previous production tip).
RM0 additional infrastructure or monthly cost.
