import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../booking-lifecycle.js';
const L=globalThis.CSKBookingLifecycle;
assert.equal(fs.readFileSync(new URL('../../security/firestore.rules',import.meta.url),'utf8'),fs.readFileSync(new URL('./firestore.rules',import.meta.url),'utf8'),'Tested/deployment Rules differ');
const project='demo-csk-history',base=`http://127.0.0.1:8087/v1/projects/${project}/databases/(default)/documents/`,auth='http://127.0.0.1:9105';
assert.ok(project.startsWith('demo-'));
const admin={Authorization:'Bearer owner','Content-Type':'application/json'};
async function login(role){let r=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=synthetic',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:role+'@history.invalid',password:'emulator-only-123',returnSecureToken:true})});if(!r.ok)r=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=synthetic',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:role+'@history.invalid',password:'emulator-only-123',returnSecureToken:true})});assert.ok(r.ok);return r.json();}
const owner=await login('owner'),guest=await login('guest');
function encode(v){if(v===null)return {nullValue:null};if(typeof v==='string')return {stringValue:v};if(typeof v==='boolean')return {booleanValue:v};if(typeof v==='number')return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};}
function decode(v){if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decode(x)]));if('arrayValue'in v)return (v.arrayValue.values||[]).map(decode);if('integerValue'in v)return Number(v.integerValue);return v.stringValue??v.booleanValue??v.doubleValue??null;}
async function write(path,data,token='owner'){return fetch(base+path,{method:'PATCH',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:JSON.stringify({fields:encode(data).mapValue.fields})});}
async function read(path,token='owner'){let r=await fetch(base+path,{headers:{Authorization:'Bearer '+token}});assert.ok(r.ok);return decode({mapValue:{fields:(await r.json()).fields}});}
assert.ok((await write('config/legacyIntakeFreeze',{ownerUid:owner.localId})).ok);
let count=0;const pass=name=>{count++;console.log('PASS '+name);};
const at=new Date(Date.now()-60000).toISOString(),earlier=new Date(Date.now()-3600000).toISOString(),oldest=new Date(Date.now()-7200000).toISOString();
function row(status='Booking'){return {id:'synthetic',status,cloudRevision:2,price:300,totalPaid:300,paymentStatus:'Sudah Bayar',deposit:50,arrivedAt:oldest,...(['In Progress','Ready for Pickup','Completed'].includes(status)?{}:{}),...(status==='Ready for Pickup'?{status:'In Progress',pickupReadyAt:earlier}:{}),...(status==='Completed'?{pickupReadyAt:earlier,completedAt:at}:{})};}
function next(b,to,correction=false){let d=structuredClone(b),p=L.plan(d,to,{correction,reason:correction?'Synthetic correction reason':'',now:new Date().toISOString(),ownerUid:owner.localId});assert.ok(p.ok,p.message);L.apply(d,p);if(to==='Completed')d.profitSchemaVersion=1;d.cloudRevision=b.cloudRevision+1;return d;}
async function allow(name,b,d){let path='bookings/test-'+count;await write(path,b);let r=await write(path,d,owner.idToken);if(!r.ok)throw Error(name+' HTTP '+r.status+' '+(await r.text()).slice(0,350));assert.deepEqual(await read(path),d);pass(name);}
async function deny(name,b,d,token=owner.idToken){let path='bookings/test-'+count;await write(path,b);let r=await write(path,d,token);assert.equal(r.status,403,name+' should deny');assert.deepEqual(await read(path),b,name+' denial must preserve original');pass(name);}
for(const from of L.stages){const b=row(from),opts=L.options(b);for(const to of opts.forward)await allow('normal '+from+' -> '+to,b,next(b,to));for(const to of opts.corrections)await allow('correction '+from+' -> '+to,b,next(b,to,true));}
const b=row('Ready for Pickup'),good=next(b,'Completed');
await deny('guest write',b,good,guest.idToken);await deny('unauthenticated write',b,good,'');
for(const [name,mutate] of [
 ['forged actor',d=>d.workStatusHistory[0].ownerUid='other'],
 ['extra event field',d=>d.workStatusHistory[0].extra=true],
 ['missing actor',d=>delete d.workStatusHistory[0].ownerUid],
 ['invalid event type',d=>d.workStatusHistory[0]=42],
 ['invalid event time',d=>d.workStatusHistory[0].at='tomorrow'],
 ['invalid calendar date',d=>d.workStatusHistory[0].at='2026-02-31T12:00:00.000Z'],
 ['future event',d=>d.workStatusHistory[0].at=new Date(Date.now()+3600000).toISOString()],
 ['forged from',d=>d.workStatusHistory[0].from='Booking'],
 ['mismatched target',d=>d.workStatusHistory[0].to='In Progress'],
 ['incorrect before snapshot',d=>d.workStatusHistory[0].before.pickupReadyAt=oldest],
 ['incorrect after snapshot',d=>d.workStatusHistory[0].after.completedAt=earlier],
 ['skip lifecycle stage',d=>{d.workStatusHistory[0].from='Booking';}],
 ['modify payment total',d=>d.totalPaid=999],
 ['modify payment status',d=>d.paymentStatus='Belum Bayar'],
 ['modify service price',d=>d.price=999],
 ['modify deposit',d=>d.deposit=999],
 ['modify financial schema',d=>d.profitSchemaVersion=99],
 ['null snapshot value',d=>d.workStatusHistory[0].after.arrivedAt=null],
 ['incorrect revision',d=>d.cloudRevision=20],
 ['multiple events',d=>d.workStatusHistory.push(structuredClone(d.workStatusHistory[0]))],
 ['non-list history',d=>d.workStatusHistory={bad:true}],
 ['empty replacement history',d=>d.workStatusHistory=[]]
]){let d=structuredClone(good);mutate(d);await deny(name,b,d);}
const corrected=next(good,'In Progress',true);
await allow('append preserving existing history',good,corrected);
for(const [name,mutate] of [
 ['rewrite earlier reason',d=>d.workStatusHistory[0].reason='altered'],
 ['drop earlier event',d=>d.workStatusHistory.shift()],
 ['reorder history',d=>d.workStatusHistory.reverse()],
 ['remove entire history',d=>delete d.workStatusHistory],
 ['clear entire history',d=>d.workStatusHistory=[]],
 ['correction without reason',d=>d.workStatusHistory[1].reason=''],
 ['correction without flag',d=>d.workStatusHistory[1].correction=false],
 ['extra snapshot field',d=>d.workStatusHistory[1].after.payment=1],
 ['alter original arrival',d=>{d.arrivedAt=earlier;d.workStatusHistory[1].after.arrivedAt=earlier;}],
 ['backdate event before prior',d=>d.workStatusHistory[1].at=oldest]
]){let d=structuredClone(corrected);mutate(d);await deny(name,good,d);}
await deny('lifecycle bypass without history append',good,{...good,status:'Booking'});
await allow('ordinary booking update preserves history',good,{...good,notes:'Synthetic note',cloudRevision:good.cloudRevision+1});
let create=await write('bookings/new-with-fake-history',good,owner.idToken);assert.equal(create.status,403);pass('creation cannot inject history');
create=await write('bookings/new-empty-history',{id:'synthetic-new',status:'Pending',workStatusHistory:[]},owner.idToken);assert.ok(create.ok);pass('normal create accepts empty history');
const legacy={...b};delete legacy.arrivedAt;await allow('legacy missing arrival remains unknown',legacy,next(legacy,'Completed'));
const dateOnly={...b,arrivedAt:new Date(Date.now()-86400000).toISOString().slice(0,10),serviceItems:[{name:'Synthetic service',price:300,standardSnapshot:{capacityType:'Standard',activeMinutes:null}}]};
await allow('date-only legacy arrival with completed timestamp',dateOnly,next(dateOnly,'Completed'));
await allow('retained date-only correction with original ready archived',dateOnly,next(dateOnly,'In Progress',true));
let predated=next(dateOnly,'In Progress',true);predated.workStatusHistory[0].at=new Date(Date.now()-4*86400000).toISOString();await deny('correction cannot predate archived milestone',dateOnly,predated);
const midnight={...b,arrivedAt:'2026-12-27',pickupReadyAt:'2026-12-26T17:30:00.000Z'};
await allow('Kuala Lumpur midnight civil date is not UTC previous day',midnight,next(midnight,'Completed'));
let wrongDay={...midnight,arrivedAt:'2026-12-28'};let badDay=structuredClone(good);badDay.workStatusHistory[0].before={arrivedAt:wrongDay.arrivedAt,pickupReadyAt:wrongDay.pickupReadyAt};badDay.arrivedAt=wrongDay.arrivedAt;badDay.pickupReadyAt=wrongDay.pickupReadyAt;badDay.workStatusHistory[0].after.arrivedAt=wrongDay.arrivedAt;badDay.workStatusHistory[0].after.pickupReadyAt=wrongDay.pickupReadyAt;await deny('future local arrival cannot precede older ready timestamp',wrongDay,badDay);
let chain=row('Booking');for(let i=0;i<4;i++){const n=next(chain,'In Progress');await allow('multi-event append '+i,chain,n);chain=next(n,'Booking',true);await allow('multi-event correction '+i,n,chain);}
let deleteResult=await fetch(base+'bookings/test-0',{method:'DELETE',headers:{Authorization:'Bearer '+owner.idToken}});assert.equal(deleteResult.status,403);pass('existing delete denial preserved');
for(const [token,expected] of [[owner.idToken,200],[guest.idToken,403],['',403]]){let r=await fetch(base+'bookings/test-0',{headers:token?{Authorization:'Bearer '+token}:{}});assert.equal(r.status,expected);pass('booking read authorization '+expected);}
let p={id:'payment-synthetic',jobId:'synthetic',amount:50};assert.ok((await write('payments/payment-synthetic',p,owner.idToken)).ok);await allow('completion does not modify separate payment',b,good);assert.deepEqual(await read('payments/payment-synthetic'),p);pass('payment collection remains unchanged');
assert.equal((await write('payments/payment-synthetic',{...p,amount:-1},owner.idToken)).status,403);pass('existing negative payment denial preserved');
console.log(`SECURITY RESULT: ${count} passed, 0 failed. Synthetic emulator only; production untouched.`);
