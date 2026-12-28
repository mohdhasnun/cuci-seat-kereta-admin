# Malaysian date display — isolated UAT

Branch: `feat/malaysian-date-format`, based on production `1c3c23a`.
Preview: `node uat/date-format-server.mjs` → http://127.0.0.1:8896/.
The preview uses synthetic local records and read-only Marketing fixtures, with
production connections blocked by its self-only connect policy. No production deployment.

## Display-only changes

- Shared `date-format.js`: en-MY DD/MM/YYYY, Asia/Kuala_Lumpur timestamps, safe
  date-only interpretation, Firestore Timestamp support and invalid-date fallbacks.
- Existing booking, Dashboard, customer history, Calendar detail, finance transaction,
  payment timestamp, WhatsApp date, Marketing post/draft/connection/Inbox/Analytics
  renderers use the shared utility. Month-only headings and calendar day numbers
  retain their existing contextual layout; accessible full-date labels use DD/MM/YYYY.
- PDF quotation, invoice, receipt, deposit receipt and quotation validity use the
  shared full-year format. PDF helper URL is versioned to avoid an old PWA cache entry.
- Existing booking date overlay uses DD/MM/YYYY; native date/datetime-local controls
  receive `lang="en-MY"`. Native widgets may still follow browser/OS preferences:
  HTML cannot universally enforce their visual format. Their values remain ISO.
- Original ISO strings, Firestore timestamps, sorting/filter keys, validation,
  appointment-capacity logic, draft scheduling and historical records remain unchanged.
- No backend, authentication, security-rule, infrastructure or billing changes.

## Focused results

Command:

```text
node --test --test-skip-pattern="existing operational Admin source" tests/date-format.test.mjs tests/booking-workflow.test.mjs tests/smart-paste.test.mjs marketing/drafts.test.mjs marketing/hybrid.test.mjs marketing/phase1.test.mjs marketing/threads-snapshot.test.mjs marketing/presentation.test.mjs marketing/draft-attention.test.mjs
```

70 passing tests, 0 failures. The historical Phase 1 byte-snapshot assertion compares
the entire Admin against `a97bb63`; verified that it already fails against current
production `1c3c23a`. It is excluded above, not edited or treated as a new regression.

Tests cover UTC/Malaysia date boundaries, independent host timezones, immutable
Firestore timestamps, date-only values, Smart Paste normalization/extraction,
ISO scheduling round-trips and ordering, existing payment/booking safeguards,
and actual generation of all four PDF document types with checked rendered dates.

Browser UAT: desktop booking list and Calendar accessible labels; mobile Dashboard,
Calendar five-day dates, customer history, Finance ISO filter, Smart Paste date/time,
Marketing posts, Analytics and Inbox dates. At 390 × 844, checked views retain equal
document/client width with no horizontal overflow. Chart date columns size to their
full dates while preserving the existing chart layout. No test bookings/payments saved.

Native picker limitation reference:
https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date

Owner approval required before deployment. RM0 additional infrastructure cost.
