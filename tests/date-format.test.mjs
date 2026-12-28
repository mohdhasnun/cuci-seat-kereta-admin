import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import '../date-format.js';
import {parseBooking} from '../smart-paste-parser.mjs';
import {plannedUtc,plannedLocal,calendarRecords} from '../marketing/drafts.js';
import {metaDailyPoints} from '../marketing/analytics-v2.js';
const dates=globalThis.CSKDates;
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function helper(name,extra={}){
 const re=new RegExp('    function '+name+'\\([^\\n]*\\) \\{[\\s\\S]*?\\n    \\}');
 const code=html.match(re)?.[0];assert.ok(code,name);
 const context={CSKDates:dates,...extra};vm.runInNewContext(code+';this.result='+name,context);return context.result;
}
test('shared display uses full Malaysian dates and Kuala Lumpur instant boundaries',()=>{
 assert.equal(dates.locale,'en-MY');assert.equal(dates.timeZone,'Asia/Kuala_Lumpur');
 assert.equal(dates.date('2027-01-17'),'17/01/2027');
 assert.equal(dates.date('2027-01-16T16:30:00Z'),'17/01/2027');
 assert.equal(dates.date('2027-01-16T15:59:59Z'),'16/01/2027');
 assert.match(dates.dateTime('2027-01-16T16:30:00Z'),/^17\/01\/2027 · 12:30 AM$/);
 assert.equal(dates.date('2027-02-30'),'—');assert.equal(dates.date('not-a-date'),'—');assert.equal(dates.date(null),'—');
 assert.equal(dates.month('2027-01'),'01/2027');
});
test('Firestore timestamps and civil dates remain immutable across device timezones',()=>{
 const value={seconds:Date.parse('2027-01-16T16:30:00Z')/1000,nanoseconds:0},before=JSON.stringify(value),old=process.env.TZ;
 try{for(const zone of ['UTC','America/Los_Angeles','Asia/Kuala_Lumpur']){
  process.env.TZ=zone;assert.equal(dates.date(value),'17/01/2027');assert.equal(dates.date('2027-01-17'),'17/01/2027');
  assert.equal(dates.date({toDate:()=>new Date('2027-01-16T16:30:00Z')}),'17/01/2027');
 }}finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}
 assert.equal(JSON.stringify(value),before);
});
test('Dashboard, booking/customer/calendar/finance helpers and native input values stay consistent',()=>{
 for(const name of ['formatDMY','formatBookingDate'])assert.equal(helper(name)('2027-01-17'),'17/01/2027');
 assert.match(helper('homeDateLabel')('2027-01-17'),/17\/01\/2027/);
 assert.equal(helper('formatWhatsAppDate')('2027-01-17','en'),'Sunday, 17/01/2027');
 const input={value:'2027-01-17'},display={style:{}};
 helper('syncDateDisplay',{document:{getElementById:id=>id==='date'?input:display}})();
 assert.equal(display.textContent,'17/01/2027');assert.equal(input.value,'2027-01-17');
 assert.ok([...html.matchAll(/<input[^>]*type="date"[^>]*>/g)].every(([tag])=>tag.includes('lang="en-MY"')));
});
test('Smart Paste, scheduling and chronological records preserve internal ISO semantics',()=>{
 const p=parseBooking('Tarikh: 17 Januari 2027 (Ahad)\nMasa: 9.30 pagi');
 assert.equal(p.values.date,'2027-01-17');assert.equal(p.values.time,'09:30');
 assert.equal(plannedUtc('2027-01-17T09:30'),'2027-01-17T01:30:00.000Z');
 assert.equal(plannedLocal('2027-01-17T01:30:00Z'),'2027-01-17T09:30');
 const rows=[{platform:'facebook',id:'b',publishedAt:'2027-01-18T00:00:00Z'},{platform:'facebook',id:'a',publishedAt:'2027-01-17T00:00:00Z'}],before=JSON.stringify(rows);
 assert.deepEqual(calendarRecords(rows,[]).map(r=>r.id),['a','b']);assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(metaDailyPoints([{at:'2027-01-16T16:30:00Z',value:0}],'2027-01-17T03:00:00Z'),[['2027-01-17',0]]);
});
test('real PDF generation uses DD/MM/YYYY for all document date fields and quotation validity',async()=>{
 const require=createRequire(import.meta.url),PDFLib=require('../vendor/pdf-lib.min.js');
 for(const type of ['quotation','invoice','deposit','receipt']){
  const text=[];const wrapped={...PDFLib,PDFDocument:{create:async()=>{const pdf=await PDFLib.PDFDocument.create(),add=pdf.addPage.bind(pdf);pdf.addPage=(...args)=>{const page=add(...args.map(v=>Array.isArray(v)?Array.from(v):v)),draw=page.drawText.bind(page);page.drawText=(s,options)=>{text.push(s);return draw(s,options);};return page;};return pdf;}}};
  const build=new Function('CSKDates','PDFLib',fs.readFileSync(new URL('../vendor/csk-document-pdf.js',import.meta.url),'utf8')+';return createCustomerDocumentPdf;')(dates,wrapped);
  const blob=await build({type,title:'UAT '+type,reference:'UAT-ONLY',date:'2027-01-17',name:'SYNTHETIC CUSTOMER',car:'Test Car',phone:'',plate:'UAT 1234',services:[{name:'Roof cleaning',price:150}],total:150,depositRequested:50,paid:50,balance:100,depositDate:'2027-01-18',depositAmount:50,depositMethod:'Cash',bookingDate:'2027-01-19',bookingTime:'9:30 AM',confirmed:false,payments:[{date:'2027-01-18',method:'Cash',amount:50}],bank:{bank:'Test',name:'Test',account:'Test'}});
  assert.equal(blob.type,'application/pdf');assert.ok(blob.size>1000);assert.ok(text.includes('Date: 17/01/2027'));
  if(type==='quotation')assert.ok(text.some(s=>s.includes('Valid until 24/01/2027')));
  if(type==='deposit')assert.ok(text.some(s=>s.includes('19/01/2027')));
  if(type==='deposit'||type==='receipt')assert.ok(text.some(s=>s.includes('18/01/2027')));
 }
});
