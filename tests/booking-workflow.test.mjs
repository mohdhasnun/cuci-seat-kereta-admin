import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function load(names, globals = {}) {
  const code = names.map(name => {
    const start = html.search(new RegExp('    (?:async )?function ' + name + '\\('));
    assert.notEqual(start, -1, name);
    const lineEnd = html.indexOf('\n', start);
    return html.slice(start, html.slice(start, lineEnd).endsWith('}') ? lineEnd : html.indexOf('\n    }', lineEnd) + 6);
  }).join('\n');
  vm.runInNewContext(code + '\nthis.exports = {' + names.join(',') + '};', globals);
  return globals.exports;
}

test('creation ordering uses timestamps and puts undated legacy records last', () => {
  const { newestBookingFirst } = load(['bookingCreatedMillis', 'newestBookingFirst']);
  const bookings = [
    { id: 'legacy', date: '2099-12-12' },
    { id: 'old', createdAt: '2026-12-15T05:00:00Z' },
    { id: 'new', createdAt: { seconds: 1797480000, nanoseconds: 0 } },
    { id: 'invalid', createdAt: 'unknown' }
  ];
  assert.deepEqual(bookings.sort(newestBookingFirst).map(item => item.id), ['new', 'old', 'legacy', 'invalid']);
});

test('pending deposits follow the existing ledger and remove paid, waived or ineligible bookings', () => {
  const state = { payments: [] };
  const { pendingDepositFor } = load(['paymentTotal', 'depositRequiredFor', 'bookingPaymentBreakdown', 'pendingDepositFor'], { state });
  const booking = { id: 12, status: 'Pending', deposit: 50, price: 150 };
  assert.equal(pendingDepositFor(booking).depositRemaining, 50);
  state.payments.push({ jobId: '12', amount: 20 }, { jobId: 12, amount: 50, voided: true });
  assert.equal(pendingDepositFor(booking).depositRemaining, 30);
  state.payments.push({ jobId: 12, amount: 30 });
  assert.equal(pendingDepositFor(booking), null);
  for (const patch of [{ depositWaived: true }, { status: 'Cancelled' }, { status: 'Completed' }, { status: 'Complete' }, { pickupReadyAt: 'today' }, { deposit: 0 }]) {
    assert.equal(pendingDepositFor({ ...booking, id: 13, ...patch }), null);
  }
});

test('save failures surface a message, unlock retry and distinguish already-saved records', async () => {
  for (const saved of [null, { id: 123 }]) {
    const button = { textContent: 'Simpan booking' }, summary = {};
    const messages = [];
    const context = {
      bookingSaveInFlight: false,
      document: { getElementById: id => id === 'save-booking-btn' ? button : summary },
      saveBookingForm: async outcome => { outcome.saved = saved; throw new Error('Simulated persistence or render failure'); },
      bookingSaveMessage: message => messages.push(message),
      showBookingSaved: (booking, message) => { assert.equal(booking, saved); messages.push(message); },
      console: { error() {} }
    };
    const { saveBooking } = load(['saveBooking'], context);
    await saveBooking({ preventDefault() {} });
    assert.equal(button.disabled, false);
    assert.equal(context.bookingSaveInFlight, false);
    assert.match(messages[0], saved ? /disimpan pada peranti/ : /borang dikekalkan/);
  }
});

test('a repeated submit while saving cannot create a second record', async () => {
  let finish, calls = 0;
  const context = {
    bookingSaveInFlight: false,
    document: { getElementById: () => ({ textContent: 'Simpan booking' }) },
    saveBookingForm: () => { calls++; return new Promise(resolve => { finish = resolve; }); }
  };
  const { saveBooking } = load(['saveBooking'], context);
  const event = { preventDefault() {} };
  const first = saveBooking(event);
  await saveBooking(event);
  assert.equal(calls, 1);
  finish();
  await first;
});

test('deposit preview reuses the WhatsApp template and requests only the outstanding deposit', async () => {
  const booking = { id: 12, status: 'Pending', name: 'Synthetic Customer', phone: '60000000000', price: 150, deposit: 50 };
  const state = { bookings: [booking], payments: [{ jobId: 12, amount: 20 }] };
  const { requestDeposit } = load(['paymentTotal', 'depositRequiredFor', 'bookingPaymentBreakdown', 'pendingDepositFor', 'requestDeposit'], {
    state, waPhone: value => value, serviceListText: () => 'Service', formatWhatsAppDate: () => 'Tomorrow',
    BANK_INFO: { bank: 'Fixture', name: 'Fixture', account: 'Fixture' },
    openCustomerWhatsApp: () => assert.fail('Preview must not send'),
    fetchFiuuLink: () => assert.fail('Preview must not create a payment link'),
    alert: message => assert.fail(message)
  });
  let preview;
  await requestDeposit(12, (_phone, message) => { preview = message; });
  assert.match(preview, /Deposit Diperlukan : RM30/);
  assert.equal(state.payments.length, 1);
});

test('booking success dialog has all three actions and inline scripts parse', () => {
  const dialog = html.match(/<dialog id="booking-saved-dialog"[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(dialog);
  for (const action of ['WhatsApp Deposit', 'View Booking', 'Done']) assert.ok(dialog.includes(action));
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=|\btype=/i.test(match[1])) new vm.Script(match[2]);
  }
});

test('a recorded deposit uses one payment record and reports both cloud acknowledgements', async () => {
  const state = { payments: [] }, writes = [];
  const { recordPayment, pendingDepositFor } = load([
    'paymentTotal', 'depositRequiredFor', 'bookingPaymentBreakdown', 'pendingDepositFor', 'recordPayment'
  ], {
    state, customerIdFor: () => 'fixture-client', bookingConfirmationIssue: () => '',
    outstandingFor: job => job.price - state.payments.reduce((total, payment) => total + payment.amount, 0),
    persistLocal() {}, rebuildCustomers() {}, updateSyncStatus() {}, renderAll() {},
    fbSet: async (collection, id) => { writes.push([collection, id]); return true; }
  });
  const booking = { id: 123, status: 'Pending', deposit: 50, price: 150 };
  const payment = await recordPayment(booking, 50, 'Cash', '2026-12-17');
  assert.equal(state.payments.length, 1);
  assert.deepEqual(writes, [['payments', payment.id], ['bookings', booking.id]]);
  assert.equal(payment._synced, true);
  assert.equal(booking._synced, true);
  assert.equal(booking.status, 'Booking');
  assert.equal(pendingDepositFor(booking), null);
});
