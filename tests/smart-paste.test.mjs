import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseBooking,matchCustomers,normalizePhone,normalizeName,normalizePlate,plateMatchKey,BOOKING_TIME_ZONE} from '../smart-paste-parser.mjs';
const example=`Baik, kita proceed booking untuk 17 Januari 2027 (Ahad), jam 9.30 pagi ya.

Nama: Ahmad
No. telefon: 0123456789
Model kereta: Bezza
No. plat: vxx 1234
Servis: Cucian bumbung &amp; stain treatment

Deposit RM50 diperlukan untuk pengesahan booking.`;
const canonicalRows=[['Nama','  ahmad  bin ali  '],['No. telefon','0123456789'],['Model kereta','Bezza'],['No. plat','vxx-1234'],['Servis','Cucian bumbung & stain treatment'],['Tarikh','17/01/2027 (Ahad)'],['Masa','9.30 pagi'],['Harga','RM150'],['Deposit','RM50']];
const canonical=canonicalRows.map(([label,value])=>label+': '+value).join('\n');
test('official template headings and emoji-decorated WhatsApp labels do not become field values',()=>{
  const text='*📋 CSK Official Booking Template v1.0*\n*👤 Maklumat Pelanggan*\n👤 *Nama:* ahmad bin ali\n📞 *No. telefon:* 0123456789\n*🚗 Maklumat Kenderaan*\n🚘 Model kereta: Bezza\n🔢 No. plat: vxx-1234\n*🧼 Servis*\n🧽 Servis: Cucian bumbung &amp; stain treatment\n*📅 Tarikh & Masa*\n📅 Tarikh: 17 Januari 2027 (Ahad)\n⏰ Masa: 9.30 pagi\n*💰 Harga & Deposit*\n💵 Harga: RM150\n💰 Deposit: RM50';
  assert.deepEqual(parseBooking(text),parseBooking(canonical));
  assert.deepEqual(parseBooking(text.replace(/^[^\p{L}\p{N}*]*\*?(?=(?:Nama|No\.|Model|Servis:|Tarikh:|Masa:|Harga:|Deposit:))/gmu,'')),parseBooking(canonical));
});
test('CSK Sales Assistant canonical template supports inline/next-line values and flags unfilled fields',()=>{
  const expected={name:'AHMAD BIN ALI',phone:'60123456789',car:'Bezza',plate:'VXX 1234',service:'Cucian bumbung & stain treatment',date:'2027-01-17',time:'09:30',price:'150',deposit:'50'};
  for(const text of [canonical,canonicalRows.map(([label,value])=>label+':\n'+value).join('\n')]){
    const p=parseBooking(text);assert.deepEqual(p.values,expected);assert.deepEqual(p.issues,{});
  }
  const empty=parseBooking(canonicalRows.map(([label])=>label+':').join('\n'));
  for(const key of Object.keys(expected)){assert.equal(empty.values[key],'');assert.ok(empty.issues[key]);}
  const received=parseBooking(canonical+'\nBayaran diterima: RM50');
  assert.equal(received.values.deposit,'50');assert.equal(received.values.price,'150');assert.ok(received.issues.payment);
});
test('owner example: embedded appointment, entities, normalized identity and deposit only',()=>{
  assert.deepEqual(parseBooking(example).values,{name:'AHMAD',phone:'60123456789',car:'Bezza',plate:'VXX 1234',service:'Cucian bumbung & stain treatment',date:'2027-01-17',time:'09:30',deposit:'50',price:''});
});
test('English aliases, WhatsApp formatting and multiline fields',()=>{
  const p=parseBooking('*Customer Name:*\nTest Owner\n*Phone Number:* +60 12-345 6789\nMake: Perodua\nModel: Bezza\nPlate Number: abc 123\nService Description:\nRoof cleaning\nand stain treatment\nAppointment Date: January 17, 2027\nAppointment Time: 2:15 pm\nRequired Deposit: RM50\nService Price: RM1,200.50');
  assert.equal(p.values.name,'TEST OWNER');assert.equal(p.values.car,'Perodua Bezza');assert.equal(p.values.service,'Roof cleaning\nand stain treatment');assert.equal(p.values.time,'14:15');assert.equal(p.values.price,'1200.5');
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
  assert.equal(parseBooking('Nama: &lt;img src=x onerror=alert(1)&gt;').values.name,'<IMG SRC=X ONERROR=ALERT(1)>');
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
  const context={window:{},CSKBookingNormalize:globalThis.CSKBookingNormalize,document:{getElementById:el,createElement:()=>({dataset:{}})},state,editingBookingId:null,bookingConversionId:null,walkInConversionId:null,bookingSaveInFlight:false,cloudUiLoading:false,cloudUiVerified:true,homeBookingDataState:'ready',selectedCustomerIdentity:null,normalizePhone,customerIdFor:()=>'',buildServiceChecklist:items=>services=items,selectBookingJourney:()=>{},syncDateDisplay(){},updateCapacityPreview(){},recalcTotal(){},updateBookingReview(){}};
  vm.runInNewContext(html.slice(start,end),context);
  const before=JSON.stringify(state);
  for(const input of [example,canonical]){
    context.window.CSKBookingPasteAdapter.apply(parseBooking(input).values,{id:'existing-owner'});
    assert.equal(el('deposit').value,'50');assert.equal(el('deposit-paid').value,'');assert.equal(el('time').value,'9:30 AM');assert.equal(el('date').value,'2027-01-17');
    assert.equal(el('name').value,input===example?'AHMAD':'AHMAD BIN ALI');assert.equal(el('plate').value,'VXX 1234');
    assert.equal(services[0].price,input===example?null:150);assert.equal(context.selectedCustomerIdentity.id,'existing-owner');assert.equal(JSON.stringify(state),before);
  }
  context.editingBookingId='old';assert.throws(()=>context.window.CSKBookingPasteAdapter.apply(parseBooking(example).values));
});
test('shared name normalization removes duplicate spaces without changing name characters',()=>{
  assert.equal(normalizeName('  ahmad  bin\tali  '),'AHMAD BIN ALI');
  assert.equal(normalizeName("  nur a'isyah / lee-anne  "),"NUR A'ISYAH / LEE-ANNE");
  assert.equal(parseBooking('Nama:  ahmad  bin ali\nName: AHMAD BIN ALI').values.name,'AHMAD BIN ALI');
});
test('plate normalization formats common registrations and conservatively preserves special series',()=>{
  for(const value of ['vxx1234','vxx-1234','vxx  1234',' vxx – 1234 '])assert.equal(normalizePlate(value),'VXX 1234');
  for(const [value,expected] of [['saa1234a','SAA 1234 A'],['qab-1234-c','QAB 1234 C'],['w1234a','W 1234 A'],['JEV0001','JEV 0001'],['putrajaya 12','PUTRAJAYA 12'],['1m4u 1234','1M4U 1234'],['12-34-dc','12-34-DC'],['T1M 0042','T1M 0042']]){
    assert.equal(normalizePlate(value),expected);assert.equal(normalizePlate(expected),expected);
  }
  assert.equal(plateMatchKey('VXX-1234'),plateMatchKey('vxx 1234'));
  const records=[{customerId:'a',name:'Ahmad',phone:'0123456789',plate:'vxx-1234'},{customerId:'b',phone:'0191111111',plate:'SAA1234A'}],before=JSON.stringify(records);
  assert.equal(matchCustomers({plate:'VXX 1234'},records)[0].id,'a');
  assert.equal(matchCustomers({plate:'saa 1234 a'},records)[0].id,'b');assert.equal(JSON.stringify(records),before);
});
test('confirmation sentences support Malay/English times and flag weekday conflicts and missing times',()=>{
  const good=parseBooking('17 Januari 2027 (Ahad), jam 9.30 pagi');assert.equal(good.values.date,'2027-01-17');assert.equal(good.values.time,'09:30');assert.equal(good.issues.date,undefined);
  assert.match(parseBooking('17 Januari 2027 (Isnin), jam 9.30 pagi').issues.date.join(' '),/Hari tidak sepadan/);
  assert.match(parseBooking('Monday, January 17, 2027 at 9:30 AM').issues.date.join(' '),/Hari tidak sepadan/);
  const en=parseBooking('Sunday, January 17, 2027 at 9:30 in the morning');assert.equal(en.values.time,'09:30');assert.equal(en.issues.date,undefined);
  assert.equal(parseBooking('17th January, 2027 at 2 in the afternoon').values.time,'14:00');
  assert.equal(parseBooking('17 Januari 2027 pukul 14:30').values.time,'14:30');
  assert.ok(parseBooking('17 Januari 2027 (Ahad)').issues.time);
  assert.equal(parseBooking('17 Januari 2027. Kedai tutup Isnin.').issues.date,undefined);
});
test('appointment civil date/time is Kuala Lumpur wall time independent of browser/system timezone',()=>{
  assert.equal(BOOKING_TIME_ZONE,'Asia/Kuala_Lumpur');const previous=process.env.TZ;
  try{for(const zone of ['UTC','America/Los_Angeles','Asia/Kuala_Lumpur']){
    process.env.TZ=zone;const p=parseBooking('17 Januari 2027 (Ahad), jam 12 malam');
    assert.equal(p.values.date,'2027-01-17');assert.equal(p.values.time,'00:00');assert.equal(p.issues.date,undefined);
  }}finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}
});
test('manual entry and explicit save use shared normalization before normal validation without writing records',async()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),elements={name:{value:' ahmad  bin ali ',checkValidity:()=>false},plate:{value:'vxx-1234'}};
  const context={CSKBookingNormalize:globalThis.CSKBookingNormalize,document:{getElementById:id=>elements[id],querySelector:selector=>selector.includes('label')?{textContent:'Nama pelanggan'}:{dataset:{}}},bookingJourney:'Booking',showBookingFieldError:()=>{}};
  for(const id of ['name','plate']){
    const tag=html.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'))[0];const handler=tag.match(/onblur="([^"]*)"/)[1];
    vm.runInNewContext('(function(){'+handler+'}).call(field)',{field:elements[id],CSKBookingNormalize:globalThis.CSKBookingNormalize,updateBookingReview(){}});
  }
  assert.equal(elements.name.value,'AHMAD BIN ALI');assert.equal(elements.plate.value,'VXX 1234');
  elements.name.value=' ahmad  bin ali ';elements.plate.value='vxx1234';
  const start=html.indexOf('    async function saveBookingForm('),end=html.indexOf('\n    }',start)+6;
  vm.runInNewContext(html.slice(start,end)+';this.save=saveBookingForm;',context);await context.save({});
  assert.equal(elements.name.value,'AHMAD BIN ALI');assert.equal(elements.plate.value,'VXX 1234');
});
