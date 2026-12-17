# Booking and deposit UAT

Run `node uat/booking-server.mjs` from this checkout and open http://127.0.0.1:8794/. The loopback server uses synthetic records held in memory and a Firebase-compatible test fixture. The fixture shares updates between local browser tabs and simulates the WhatsApp launch. The preview cannot connect to production Firestore. It is for desktop and mobile-width review on this computer.

## Workflow

- The booking list defaults to descending creation time. Creation timestamps may be ISO strings, epoch milliseconds or Firestore timestamps. Missing and invalid timestamps sort last deterministically. NEW lasts 24 hours. Appointment sort choices, search and status filters remain available.
- Save errors display feedback and release the submit lock. A failure before local persistence keeps the form for retry. If the booking has already been stored, the UI directs the owner to the saved record and sync or payment history before retrying. List rendering follows persistence.
- A new booking opens a confirmation with WhatsApp Deposit, View Booking and Done. The WhatsApp action uses the existing deposit message preview. It is disabled when the booking has no outstanding required deposit or a usable number is absent.
- Pending Deposit shows three bookings initially. Expand to see the remaining bookings. Its status is calculated from non-voided existing payments and the existing deposit requirement. Partial payments remain visible, while paid or waived deposits, cancelled or completed work and explicitly zero deposits are excluded.
- Record Deposit uses the existing payment entry workflow and checks current booking/payment state again before submitting. The existing duplicate-payment confirmation stays in force.

## Checks

Seven focused Node tests passed. Browser UAT covered visible form validation, successful booking creation and first-row placement, NEW, deposit template preview, direct booking view, deposit recording, dashboard removal and propagation to a second browser client at mobile width. Payment confirmation correctly reflected the fixture cloud acknowledgement.

The two-client test used the in-memory fixture. Live Firestore and physical-device sync remain outside this isolated run. Existing records, Calendar ordering, production, marketing and billing were preserved.
