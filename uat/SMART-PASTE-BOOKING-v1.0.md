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
