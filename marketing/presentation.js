const marks={
 facebook:'<path fill="currentColor" d="M14.2 22v-9h3l.5-3.5h-3.5V7.3c0-1 .3-1.8 1.8-1.8h1.9V2.4A25 25 0 0 0 15.1 2c-2.8 0-4.7 1.7-4.7 4.9v2.6H7.2V13h3.2v9z"/>',
 instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/>',
 threads:'<path d="M19 8.1C18.2 4.4 15.8 2.5 12 2.5c-5.2 0-8 3.4-8 9.5s2.8 9.5 8 9.5c4.2 0 7.7-2.5 7.7-6.2 0-3.1-2.5-5.2-6.5-5.2-3.2 0-5 1.5-5 3.7 0 1.7 1.3 2.8 3.2 2.8 2.7 0 4.2-2.1 4.2-5.1 0-2.8-1.1-4.4-3.5-4.4-1.3 0-2.4.6-3 1.6"/>',
 google:'<path stroke="#4285f4" d="M20 12h-8m8 0c0 5-3.2 8-8 8a8 8 0 0 1-5.7-2.3"/><path stroke="#34a853" d="M6.3 17.7A8 8 0 0 1 4 12"/><path stroke="#fbbc05" d="M4 12a8 8 0 0 1 2.3-5.7"/><path stroke="#ea4335" d="M6.3 6.3A8 8 0 0 1 17.7 6.3"/>'
};
export function brandIcon(platform){return '<svg width="24" height="24" style="width:24px;height:24px;max-width:24px;max-height:24px;flex-shrink:0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(marks[platform]||'')+'</svg>';}
export const captionCount=text=>Array.from(text||'').length;
export const preferredCalendarView=(width,choice)=>choice||(width<=720?'list':'month');
export function connectionPresentation(entry,now=Date.now()){
 if(!entry||entry.state==='idle')return {tone:'neutral',label:'Not checked'};
 if(entry.state==='loading')return {tone:'neutral',label:'Checking'};
 if(entry.state==='error')return /not configured|belum dikonfigurasi|belum tersedia/i.test(entry.error||'')?{tone:'neutral',label:'Unavailable'}:{tone:'bad',label:'Connection error'};
 const token=entry.data?.token;if(!token?.isValid)return {tone:'bad',label:'Access invalid'};
 const deadlines=[token.expiresAt,token.dataAccessExpiresAt].filter(Boolean).map(Date.parse).filter(Number.isFinite),remaining=Math.min(...deadlines)-now;
 if(remaining<=0)return {tone:'bad',label:'Access expired'};
 if(remaining<=14*86400000)return {tone:'pending',label:'Renewal due'};
 return {tone:'good',label:'Connected'};
}
