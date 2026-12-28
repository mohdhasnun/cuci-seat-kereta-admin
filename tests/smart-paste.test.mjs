import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseBooking,matchCustomers,normalizePhone} from '../smart-paste-parser.mjs';
const example=`Baik, kita proceed booking untuk 17 Januari 2027 (Ahad), jam 9.30 pagi ya.

Nama: Ahmad
No. telefon: 0123456789
Model kereta: Bezza
No. plat: vxx 1234
Servis: Cucian bumbung &amp; stain treatment

Deposit RM50 diperlukan untuk pengesahan booking.`;
test('owner example: embedded appointment, entities, normalized identity and deposit only',()=>{
  assert.deepEqual(parseBooking(example).values,{name:'Ahmad',phone:'60123456789',car:'Bezza',plate:'VXX 1234',service:'Cucian bumbung & stain treatment',date:'2027-01-17',time:'09:30',deposit:'50',price:''});
});
test('English aliases, WhatsApp formatting and multiline fields',()=>{
  const p=parseBooking('*Customer Name:*\nTest Owner\n*Phone Number:* +60 12-345 6789\nMake: Perodua\nModel: Bezza\nPlate Number: abc 123\nService Description:\nRoof cleaning\nand stain treatment\nAppointment Date: January 17, 2027\nAppointment Time: 2:15 pm\nRequired Deposit: RM50\nService Price: RM1,200.50');
  assert.equal(p.values.name,'Test Owner');assert.equal(p.values.car,'Perodua Bezza');assert.equal(p.values.service,'Roof cleaning\nand stain treatment');assert.equal(p.values.time,'14:15');assert.equal(p.values.price,'1200.5');
});
test('valid and invalid calendar dates, no guessed year',()=>{
  for(const date of ['17/01/2027','17-01-2027','17.01.2027','2027-01-17','17 Jan 2027'])assert.equal(parseBooking('Date: '+date).values.date,'2027-01-17');
  assert.equal(parseBooking('Date: 31/02/2027').values.date,'');
  assert.equal(parseBooking('Date: 29/02/2028').values.date,'2028-02-29');
  assert.equal(parseBooking('Date: 17/01').values.date,'');
  assert.equal(parseBooking('Date: tomorrow').values.date,'');
  assert.ok(parseBooking('Date: 01/02/2027').issues.date);
  assert.equal(parseBooking('Time: 09:30').values.time,'09:30');
  assert.equal(parseBooking('Price: RM-50').values.price,'');
  assert.equal(parseBooking('Price: RM100.999').values.price,'');
  assert.equal(parseBooking('Masa: 12 malam').values.time,'00:00');
  assert.equal(parseBooking('Harga servis RM150\nDeposit required RM50').values.price,'150');
});
test('ambiguous, missing and contradictory values require review',()=>{
  const p=parseBooking('Nama: A\nNama: B\nTime: 9:30\nDate: 17/01/2027 and 18/01/2027');
  for(const key of ['name','phone','date','time','price'])assert.ok(p.issues[key]);
  assert.equal(p.values.time,'');assert.equal(p.values.name,'');assert.equal(p.values.date,'');
});
test('payments never become requested deposit or service price',()=>{
  const p=parseBooking('Deposit paid: RM50\nPayment received: RM100');
  assert.equal(p.values.deposit,'');assert.equal(p.values.price,'');assert.ok(p.issues.payment);
  const both=parseBooking('Deposit required: RM80\nDeposit paid: RM50');assert.equal(both.values.deposit,'80');
});
test('Malaysian phone conventions and repeated customer history deduplicate by identity',()=>{
  assert.equal(normalizePhone('0060 12-3456789'),'60123456789');
  const rows=[{customerId:'a',phone:'0123456789',plate:'ABC123'},{customerId:'a',phone:'60123456789',plate:'ABC 123'},{customerId:'b',phone:'0199999999',plate:'ABC123'}];
  assert.equal(matchCustomers({phone:'+60123456789'},rows).length,1);
  assert.equal(matchCustomers({phone:'0123456789',plate:'abc 123'},rows).length,2);
});
test('malicious text remains inert plain text and is never HTML-rendered',()=>{
  assert.equal(parseBooking('Nama: &lt;img src=x onerror=alert(1)&gt;').values.name,'<img src=x onerror=alert(1)>');
  const ui=readFileSync(new URL('../smart-paste-booking.js',import.meta.url),'utf8');
  assert.doesNotMatch(ui,/innerHTML|insertAdjacentHTML|localStorage|fetch\(/);
});
test('booking adapter does not save, create customers, or invoke financial writes',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const adapter=html.slice(html.indexOf('window.CSKBookingPasteAdapter ='),html.indexOf("document.addEventListener('DOMContentLoaded', initBookingWizard)"));
  assert.doesNotMatch(adapter,/saveBooking\(|addPayment\(|recordPayment\(|\.push\(|\.set\(/);
  assert.match(adapter,/deposit-paid'\).value=''/);
  assert.match(adapter,/selectedCustomerIdentity=customer/);
});
test('real form adapter preserves ledgers and explicit customer ID, leaves unknown pricing blank',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const start=html.indexOf('window.CSKBookingPasteAdapter =');
  const end=html.indexOf("document.addEventListener('DOMContentLoaded', initBookingWizard)",start);
  const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{value:'',checked:false,replaceChildren(){},options:[{value:'9:30 AM'}],querySelectorAll:()=>[],append(){}});return elements.get(id);};
  let services;
  const state={bookings:[{id:'old'}],payments:[{id:'payment-old',amount:50}],customers:[]};
  const context={window:{},document:{getElementById:el,createElement:()=>({dataset:{}})},state,editingBookingId:null,bookingConversionId:null,walkInConversionId:null,bookingSaveInFlight:false,cloudUiLoading:false,cloudUiVerified:true,homeBookingDataState:'ready',selectedCustomerIdentity:null,normalizePhone,customerIdFor:()=>'',buildServiceChecklist:items=>services=items,selectBookingJourney:()=>{},syncDateDisplay(){},updateCapacityPreview(){},recalcTotal(){},updateBookingReview(){}};
  vm.runInNewContext(html.slice(start,end),context);
  const before=JSON.stringify(state);
  context.window.CSKBookingPasteAdapter.apply(parseBooking(example).values,{id:'existing-owner'});
  assert.equal(el('deposit').value,'50');assert.equal(el('deposit-paid').value,'');assert.equal(el('time').value,'9:30 AM');
  assert.equal(services[0].price,null);assert.equal(context.selectedCustomerIdentity.id,'existing-owner');assert.equal(JSON.stringify(state),before);
  context.editingBookingId='old';assert.throws(()=>context.window.CSKBookingPasteAdapter.apply(parseBooking(example).values));
});
