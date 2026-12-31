import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBooking,plateMatchKey} from '../smart-paste-parser.mjs';
const rows=[['Nama','ahmad bin ali'],['No. telefon','0123456789'],['Model kereta','Bezza'],['No. plate','vxx1234'],['Servis','Cucian bumbung'],['Tarikh','17 Januari 2027 (Ahad)'],['Masa','9.30 pagi'],['Harga','RM150'],['Deposit','RM50']];
const expected={name:'AHMAD BIN ALI',phone:'60123456789',car:'Bezza',plate:'VXX 1234',service:'Cucian bumbung',date:'2027-01-17',time:'09:30',price:'150',deposit:'50'};
test('six official plate aliases are case-insensitive in complete inline and multiline templates',()=>{
  for(const alias of ['No. plate','No. plat','No. plet','Nombor plat','Plate number','No. pendaftaran'])for(const label of [alias,alias.toUpperCase(),alias.toLowerCase()])for(const separator of [' ','\n']){
    const text=rows.map(([key,value])=>`${key==='No. plate'?label:key}:${separator}${value}`).join('\n');
    assert.deepEqual(parseBooking(text).values,expected,label);
  }
});
test('official WhatsApp decorations and entities preserve normalized matching',()=>{
  const text='*📋 CSK Official Booking Template v1.0*\n'+rows.map(([key,value])=>`🚗 *${key}:* ${value}`).join('\n');
  assert.deepEqual(parseBooking(text).values,expected);
  assert.equal(plateMatchKey(parseBooking(text).values.plate),plateMatchKey('vxx-1234'));
});
test('unknown fields and their multiline values cannot contaminate adjacent fields or global extraction',()=>{
  const result=parseBooking('Model kereta: Bezza\nWarna: Merah\n17 Januari 2027 jam 9.30 pagi\nharga RM999 deposit RM99\nServis: Cucian\nKod dalaman: test\nTambahan rahsia\nNama: Ahmad');
  assert.equal(result.values.car,'Bezza');assert.equal(result.values.service,'Cucian');assert.equal(result.values.name,'AHMAD');
  for(const key of ['plate','date','time','price','deposit'])assert.equal(result.values[key],'',key);
});
test('missing or empty plates remain missing while genuine multiline values survive',()=>{
  for(const plate of ['', 'No. plate:\n']){
    const result=parseBooking('Model kereta: Perodua\nBezza\n'+plate+'Servis: Cucian bumbung\nStain treatment\nHarga: RM150');
    assert.equal(result.values.car,'Perodua\nBezza');assert.equal(result.values.service,'Cucian bumbung\nStain treatment');assert.equal(result.values.plate,'');assert.ok(result.issues.plate);
  }
});
test('older confirmation sentences and URL multiline values retain compatibility',()=>{
  const result=parseBooking('Booking untuk 17 Januari 2027 (Ahad), jam 9.30 pagi.\nModel kereta: Bezza\nNo. plat: vxx-1234\nServis: Cucian\nhttps://example.com/reference\n\nDeposit RM50 diperlukan.');
  assert.equal(result.values.date,'2027-01-17');assert.equal(result.values.time,'09:30');assert.equal(result.values.plate,'VXX 1234');assert.equal(result.values.deposit,'50');assert.match(result.values.service,/https:\/\//);
});
