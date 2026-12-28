// Shared work lifecycle. Payment/deposit fields and records are deliberately untouched.
(function(root){
 'use strict';
 const stages=['Enquiry','Pending','Booking','In Progress','Ready for Pickup','Completed','Postponed','Cancelled'];
 const forward={Enquiry:['Pending','Booking','Cancelled'],Pending:['Booking','Postponed','Cancelled'],Booking:['In Progress','Postponed','Cancelled'],'In Progress':['Ready for Pickup','Postponed','Cancelled'],'Ready for Pickup':['Completed','Postponed','Cancelled'],Postponed:['Booking','Pending','Cancelled'],Completed:[],Cancelled:[]};
 const corrections={Enquiry:[],Pending:['Enquiry'],Booking:['Enquiry','Pending'],'In Progress':['Enquiry','Pending','Booking'],'Ready for Pickup':['Enquiry','Pending','Booking','In Progress'],Completed:['Pending','Booking','In Progress','Ready for Pickup','Postponed'],Cancelled:['Enquiry','Pending','Booking','Postponed'],Postponed:['Enquiry']};
 const fields=['arrivedAt','pickupReadyAt','completedAt'];
 const canonical=value=>({Complete:'Completed',Confirmed:'Booking',Booked:'Booking'})[value]||value;
 const current=booking=>booking.status==='In Progress'&&booking.pickupReadyAt?'Ready for Pickup':canonical(booking.status);
 const snapshot=booking=>Object.fromEntries(fields.filter(key=>booking[key]!=null).map(key=>[key,booking[key]]));
 const fingerprint=booking=>JSON.stringify([booking.status,...fields.map(key=>booking[key]??null),booking.cloudRevision??0,booking.workStatusHistory?.length??0]);
 const options=booking=>({current:current(booking),forward:[...(forward[current(booking)]||[])],corrections:[...(corrections[current(booking)]||[])]});
 function canTransition(booking,target,correct=false){
  target=canonical(target);const from=current(booking);
  return target===from||!!forward[from]?.includes(target)||correct&&!!corrections[from]?.includes(target);
 }
 function day(value){const date=new Date(value);return Number.isFinite(+date)?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(date):'';}
 function after(a,b){
  if(!a||!b)return false;
  if(/^\d{4}-\d{2}-\d{2}$/.test(a)||/^\d{4}-\d{2}-\d{2}$/.test(b))return day(a)>day(b);
  return Date.parse(a)>Date.parse(b);
 }
 function plan(booking,target,{correction=false,reason='',now=new Date().toISOString(),ownerUid=''}={}){
  target=canonical(target);const from=current(booking),isCorrection=!!corrections[from]?.includes(target);
  if(!canTransition(booking,target,correction))return {ok:false,message:'Perubahan status tidak dibenarkan. Ikut langkah kemajuan kerja yang tersedia.'};
  if(from===target)return {ok:true,changed:false};
  reason=String(reason).trim();
  if(isCorrection&&(!correction||reason.length<5||reason.length>300))return {ok:false,message:'Isi sebab pembetulan (5–300 aksara).'};
  if(!Number.isFinite(Date.parse(now)))return {ok:false,message:'Masa perubahan tidak sah.'};
  const before=snapshot(booking),milestones={...before};
  if(['Enquiry','Pending','Booking','Postponed','Cancelled'].includes(target))fields.forEach(key=>delete milestones[key]);
  if(target==='In Progress'){
   delete milestones.pickupReadyAt;delete milestones.completedAt;
   if(!milestones.arrivedAt)milestones.arrivedAt=now;
  }
  if(target==='Ready for Pickup'){
   delete milestones.completedAt;
   // Legacy missing earlier milestones remain explicitly unknown, never backdated.
   if(!milestones.pickupReadyAt)milestones.pickupReadyAt=now;
  }
  if(target==='Completed'){
   if(!milestones.pickupReadyAt)return {ok:false,message:'Tandakan kerja siap dahulu sebelum kereta diambil.'};
   if(!milestones.completedAt)milestones.completedAt=now;
  }
  if(Object.values(milestones).some(value=>!Number.isFinite(Date.parse(value)))||after(milestones.arrivedAt,milestones.pickupReadyAt)||after(milestones.pickupReadyAt,milestones.completedAt))return {ok:false,message:'Cap masa kemajuan tidak konsisten. Semak rekod asal sebelum menukar status.'};
  return {ok:true,changed:true,status:target==='Ready for Pickup'?'In Progress':target,milestones,entry:{from,to:target,at:now,correction:isCorrection,reason:isCorrection?reason:'',ownerUid,before,after:{...milestones}}};
 }
 function apply(booking,planned){
  if(!planned.ok||!planned.changed)return booking;
  booking.status=planned.status;
  for(const key of fields){if(Object.hasOwn(planned.milestones,key))booking[key]=planned.milestones[key];else delete booking[key];}
  booking.workStatusHistory=[...(booking.workStatusHistory||[]),planned.entry];
  return booking;
 }
 root.CSKBookingLifecycle=Object.freeze({stages,current,canonical,options,canTransition,plan,apply,fingerprint});
})(globalThis);
