export function draftAttention(draft,now=Date.now()){
 const modified=Date.parse(draft.updatedAt),current=Number(now);if(!Number.isFinite(modified)||!Number.isFinite(current))return {key:'unknown',label:'Age unavailable',tone:'neutral',days:null};
 const malaysiaDay=t=>Math.floor((t+8*3600000)/86400000),days=Math.max(0,malaysiaDay(current)-malaysiaDay(modified));
 return days>=7?{key:'stale',label:'Stale draft',tone:'bad',days}:days>=3?{key:'attention',label:'Needs attention',tone:'pending',days}:{key:'recent',label:'Recent',tone:'neutral',days};
}
export function draftOverview(drafts,published,now=Date.now()){
 const summary={drafts:0,planned:0,published:new Set(published.map(p=>p.platform+':'+p.id)).size,recent:0,attention:0,stale:0};
 for(const d of drafts){summary[d.content.plannedAt?'planned':'drafts']++;const age=draftAttention(d,now).key;if(age in summary)summary[age]++;}return summary;
}
export function filterDraftAttention(drafts,filter,now=Date.now()){return filter==='all'?drafts:drafts.filter(d=>draftAttention(d,now).key===filter);}
