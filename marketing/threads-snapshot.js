export function threadsSnapshotState(data,now=Date.now()){
 const collected=Date.parse(data.collectedAt),expires=Date.parse(data.expiresAt);
 if(data.source!=='d1_snapshot'||data.liveRefreshDisabled!==true||data.availability!=='available'||!Number.isFinite(collected)||!Number.isFinite(expires)||collected>now||expires<=collected||!Array.isArray(data.metrics)||!data.metrics.some(m=>typeof m.value==='number'&&Number.isFinite(m.value)))return {available:false,label:'Temporarily unavailable'};
 const stale=data.stale===true||now>=expires;
 return {available:true,stale,label:stale?'Stale snapshot · 6 hours or older':'Saved snapshot · within 6 hours',collectedAt:data.collectedAt};
}
