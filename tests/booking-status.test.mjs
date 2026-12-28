import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../booking-lifecycle.js';
const lifecycle=globalThis.CSKBookingLifecycle;
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const received='2026-12-28T01:00:00.000Z',ready='2026-12-28T02:00:00.000Z',collected='2026-12-28T03:00:00.000Z';
const base=()=>({id:'synthetic-status',name:'UAT CUSTOMER',status:'Booking',date:'2026-12-28',time:'9:00 AM',service:'UAT service',price:150,deposit:50,paymentStatus:'Terima Deposit',totalPaid:50,cloudRevision:1,_synced:true});
function transition(booking,target,options){const p=lifecycle.plan(booking,target,options);assert.equal(p.ok,true,p.message);lifecycle.apply(booking,p);return p;}
test('existing lifecycle receives, marks ready, completes and preserves original milestone timestamps',()=>{
 const b=base();transition(b,'In Progress',{now:received});assert.equal(b.arrivedAt,received);
 transition(b,'Ready for Pickup',{now:ready});assert.equal(b.status,'In Progress');assert.equal(b.arrivedAt,received);assert.equal(b.pickupReadyAt,ready);
 transition(b,'Completed',{now:collected});assert.equal(b.completedAt,collected);assert.equal(b.arrivedAt,received);assert.equal(b.pickupReadyAt,ready);
 assert.equal(b.paymentStatus,'Terima Deposit');assert.equal(b.totalPaid,50);assert.equal(b.price,150);assert.equal(b.workStatusHistory.length,3);
});
test('corrections require a reason and archive invalidated timestamps without losing earlier history',()=>{
 const b={...base(),status:'Completed',arrivedAt:received,pickupReadyAt:ready,completedAt:collected};
 assert.equal(lifecycle.plan(b,'In Progress',{correction:false,reason:'Wrong status'}).ok,false);
 assert.equal(lifecycle.plan(b,'In Progress',{correction:true,reason:'x'}).ok,false);
 transition(b,'Ready for Pickup',{correction:true,reason:'Pickup tersalah tanda',now:'2026-12-28T04:00:00Z',ownerUid:'synthetic-owner'});
 assert.equal(b.completedAt,undefined);assert.equal(b.pickupReadyAt,ready);assert.equal(b.arrivedAt,received);
 assert.equal(b.workStatusHistory[0].before.completedAt,collected);assert.equal(b.workStatusHistory[0].ownerUid,'synthetic-owner');
 transition(b,'In Progress',{correction:true,reason:'Kerja belum siap',now:'2026-12-28T05:00:00Z'});
 assert.equal(b.pickupReadyAt,undefined);assert.equal(b.arrivedAt,received);assert.equal(b.workStatusHistory[1].before.pickupReadyAt,ready);assert.equal(b.workStatusHistory.length,2);
});
test('prerequisite stages cannot be skipped, cancelled/completed records require correction, legacy aliases work',()=>{
 for(const from of ['Enquiry','Pending','Booking'])for(const to of ['Ready for Pickup','Completed'])assert.equal(lifecycle.plan({...base(),status:from},to,{correction:true,reason:'Correction'}).ok,false);
 assert.equal(lifecycle.plan({...base(),status:'Cancelled'},'Booking').ok,false);
 assert.equal(lifecycle.current({...base(),status:'Complete'}),'Completed');assert.equal(lifecycle.current({...base(),status:'Confirmed'}),'Booking');
 assert.equal(lifecycle.plan({...base(),status:'Unknown'},'In Progress').ok,false);
});
test('duplicate status changes are no-ops and invalid milestone chronology is rejected',()=>{
 const b={...base(),status:'In Progress',arrivedAt:received,pickupReadyAt:ready};const before=JSON.stringify(b);
 const duplicate=lifecycle.plan(b,'Ready for Pickup',{now:collected});assert.equal(duplicate.changed,false);lifecycle.apply(b,duplicate);assert.equal(JSON.stringify(b),before);
 assert.equal(lifecycle.plan({...base(),status:'In Progress',arrivedAt:collected},'Ready for Pickup',{now:ready}).ok,false);
 assert.equal(lifecycle.plan({...base(),status:'In Progress',arrivedAt:'bad'},'Ready for Pickup',{now:ready}).ok,false);
 const legacy={...base(),status:'In Progress',arrivedAt:'2026-12-28',pickupReadyAt:ready};transition(legacy,'Completed',{now:collected});assert.equal(legacy.arrivedAt,'2026-12-28');
});
test('postponement/cancellation archive milestones; legacy missing earlier milestones are not invented',()=>{
 const b={...base(),status:'In Progress',arrivedAt:received,pickupReadyAt:ready};transition(b,'Postponed',{now:collected});
 assert.equal(b.arrivedAt,undefined);assert.equal(b.pickupReadyAt,undefined);assert.equal(b.workStatusHistory[0].before.arrivedAt,received);
 const legacy={...base(),status:'In Progress'};transition(legacy,'Ready for Pickup',{now:ready});assert.equal(legacy.arrivedAt,undefined);assert.equal(legacy.pickupReadyAt,ready);
});
function harness({booking=base(),owner=true,online=true,paid=50,capacity=true,persist=()=>{},write=async()=>true}={}){
 const state={bookings:[booking],payments:paid?[{id:'existing-payment',jobId:booking.id,amount:paid,method:'Cash'}]:[]},writes=[],renders=[];
 const context={state,CSKBookingLifecycle:lifecycle,firebase:{auth:()=>({currentUser:owner?{uid:'synthetic-owner'}:null})},navigator:{onLine:online},workStatusSaves:new Set(),pendingCloudWrites:new Map(),canConfirmBookingCapacity:()=>({ok:capacity,reason:'UAT capacity conflict'}),waiverReasonFromNotes:s=>s?.includes('waived')?'waived':'',rebuildCustomers(){renders.push('customers');},persistLocal:persist,renderAll(){renders.push('all');},updateSyncStatus(){},outstandingFor:b=>Math.max(0,b.price-state.payments.filter(p=>p.jobId===b.id).reduce((n,p)=>n+p.amount,0)),fbSet:async(coll,id,data)=>{writes.push({coll,id,status:data.status});return write(coll,id,data);}};
 const names=['paymentTotal','depositRequiredFor','bookingConfirmationIssue','updateWorkStatus','updateStatus'];
 const code=names.map(name=>{const start=html.search(new RegExp('    (?:async )?function '+name+'\\('));const lineEnd=html.indexOf('\n',start);return html.slice(start,html.slice(start,lineEnd).endsWith('}')?lineEnd:html.indexOf('\n    }',lineEnd)+6);}).join('\n');
 vm.runInNewContext(code+';this.run=updateStatus;',context);
 return {state,booking,writes,renders,context,run:(target,options={})=>context.run(booking.id,target,{workOnly:true,...options})};
}
test('new status control completes unpaid work without opening payment entry or modifying any payment fields/records',async()=>{
 const b={...base(),status:'In Progress',arrivedAt:received,pickupReadyAt:ready};const h=harness({booking:b,paid:50});const payments=JSON.stringify(h.state.payments),fields=[b.price,b.deposit,b.totalPaid,b.paymentStatus];
 const result=await h.run('Completed',{balance:100});assert.equal(result.ok,true);assert.equal(result.synced,true);assert.equal(b.status,'Completed');
 assert.equal(JSON.stringify(h.state.payments),payments);assert.deepEqual([b.price,b.deposit,b.totalPaid,b.paymentStatus],fields);assert.deepEqual(h.writes.map(w=>w.coll),['bookings']);assert.ok(h.renders.includes('customers'));assert.ok(h.renders.includes('all'));
});
test('confirmation preserves deposit, details and capacity checks and never opens payment entry',async()=>{
 const h=harness({booking:{...base(),status:'Pending'},paid:20});const before=JSON.stringify(h.state);assert.equal((await h.run('Booking')).ok,false);assert.equal(JSON.stringify(h.state),before);assert.equal(h.writes.length,0);
 const blocked=harness({booking:{...base(),status:'Pending'},capacity:false});assert.equal((await blocked.run('Booking')).ok,false);assert.equal(blocked.writes.length,0);
 const incomplete=harness({booking:{...base(),status:'Pending',time:''}});assert.equal((await incomplete.run('Booking')).ok,false);
 const waived=harness({booking:{...base(),status:'Pending',depositWaived:true,notes:'waived'},paid:0});assert.equal((await waived.run('Booking')).synced,true);assert.equal(waived.state.payments.length,0);
});
test('unauthenticated/offline/stale/conflicted changes are blocked before writes',async()=>{
 for(const config of [{owner:false},{online:false},{booking:{...base(),_syncConflict:true}},{booking:{...base(),_synced:false}}]){const h=harness(config);const before=JSON.stringify(h.state);assert.equal((await h.run('In Progress')).ok,false);assert.equal(h.writes.length,0);assert.equal(JSON.stringify(h.state),before);}
 const h=harness();assert.equal((await h.run('In Progress',{expected:'stale'})).ok,false);assert.equal(h.writes.length,0);
 const b={...base(),status:'In Progress',arrivedAt:received,pickupReadyAt:ready},changed=harness({booking:b});assert.equal((await changed.run('Completed',{balance:50})).ok,false);assert.equal(changed.writes.length,0);
});
test('pending duplicate submissions coalesce, cloud failure remains visibly pending, storage failure preserves original record',async()=>{
 let finish;const h=harness({write:()=>new Promise(resolve=>finish=resolve)});const first=h.run('In Progress');assert.equal((await h.run('In Progress')).ok,false);finish(true);assert.equal((await first).synced,true);assert.equal(h.writes.length,1);assert.equal(h.booking.workStatusHistory.length,1);
 const denied=harness({write:async()=>false});assert.equal((await denied.run('In Progress')).synced,false);assert.equal(denied.booking._synced,false);assert.equal((await denied.run('Ready for Pickup')).ok,false);assert.equal(denied.writes.length,1);
 const full=harness({persist:()=>{throw Error('Storage full');}}),before=JSON.stringify(full.booking);assert.equal((await full.run('In Progress')).ok,false);assert.equal(JSON.stringify(full.booking),before);assert.equal(full.writes.length,0);
});
test('existing progress and Dashboard entry points reuse the shared lifecycle without financial migration',()=>{
 assert.match(html,/row\.onclick = \(\) => openBookingDetails\(b\.id\)/);
 assert.match(html,/mountWorkStatusControls\(job,booking\)/);
 const controller=html.slice(html.indexOf('    async function updateWorkStatus('),html.indexOf('    function mountWorkStatusControls('));
 assert.doesNotMatch(controller,/addPaymentForBooking|recordPayment\(|migrateLegacyPayments|migrateStateV2/);
 assert.match(html,/Baki RM/);assert.match(html,/confirm\(summary\)/);
});
test('existing completion action also warns about debt and never opens or records payment',async()=>{
 const b={...base(),status:'In Progress',arrivedAt:received,pickupReadyAt:ready};const h=harness({booking:b});const payments=JSON.stringify(h.state.payments),messages=[];
 Object.assign(h.context,{isComplete:b=>['Completed','Complete'].includes(b.status),bookingStatusLabel:b=>lifecycle.current(b),confirm:message=>{messages.push(message);return true;},alert:message=>assert.fail(message),addPaymentForBooking:()=>assert.fail('Work completion must not open payment entry'),migrateStateV2(){},syncPending(){}});
 await h.context.run(b.id,'Completed');assert.equal(b.status,'Completed');assert.match(messages[0],/Baki RM100.00/);assert.equal(b.paymentStatus,'Terima Deposit');assert.equal(JSON.stringify(h.state.payments),payments);assert.deepEqual(h.writes.map(w=>w.coll),['bookings']);
});
test('existing ready action preserves local-first persistence and does not reset an existing ready timestamp',async()=>{
 const b={...base(),status:'In Progress',arrivedAt:received},writes=[];const context={state:{bookings:[b]},CSKBookingLifecycle:lifecycle,firebase:{auth:()=>({currentUser:{uid:'synthetic-owner'}})},persistLocal(){},renderAll(){},updateSyncStatus(){},waPhone:()=>'',fbSet:async collection=>{writes.push(collection);return true;}};
 const start=html.indexOf('    async function markReadyForPickup('),end=html.indexOf('\n    }',start)+6;
 vm.runInNewContext(html.slice(start,end)+';this.ready=markReadyForPickup;',context);await context.ready(b.id);const original=b.pickupReadyAt;await context.ready(b.id);
 assert.ok(original);assert.equal(b.pickupReadyAt,original);assert.equal(b.workStatusHistory.length,1);assert.deepEqual(writes,['bookings']);
});
test('completed-but-unpaid work remains visible in the existing outstanding-balance action',()=>{
 const state={bookings:[{...base(),status:'Completed'}],payments:[]},messages=[];
 const start=html.indexOf('    function showOutstandingBookings('),end=html.indexOf('\n    }',start)+6;
 const context={state,outstandingFor:b=>b.price-50,paymentTotal:()=>50,alert:message=>messages.push(message),renderOperationsDashboard(){}};
 vm.runInNewContext(html.slice(start,end)+';showOutstandingBookings();',context);
 assert.match(messages[0],/Completed/);assert.match(messages[0],/Baki: RM100/);assert.equal(state.payments.length,0);
});
