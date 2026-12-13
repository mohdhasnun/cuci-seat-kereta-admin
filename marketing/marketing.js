import {createMarketingApi} from './api.js';
import {latestCompletedDay} from './metrics.js';
import {threadsSnapshotState} from './threads-snapshot.js';
import {brandIcon,captionCount,preferredCalendarView,connectionPresentation} from './presentation.js';
const names={facebook:'Facebook',instagram:'Instagram',threads:'Threads',google:'Google Business'};
const tabs=[['dashboard','Overview','layout-dashboard'],['calendar','Content Calendar','calendar-days'],['create','Create Post','square-pen'],['media','Media Library','images'],['analytics','Analytics','chart-no-axes-combined'],['comments','Comments & Reviews','messages-square'],['connections','Connections','link']];
const providers=['facebook','instagram','threads'];
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>'<i data-lucide="'+name+'" aria-hidden="true"></i>';
const date=value=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat('en-MY',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(value)):'—';
const dayKey=value=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(value));
const number=value=>typeof value==='number'&&Number.isFinite(value)?new Intl.NumberFormat('en-MY').format(value):'—';
const title=s=>({page_media_view:'Content views',reach:'Accounts reached',views:'Views',likes:'Likes',replies:'Replies',reposts:'Reposts',quotes:'Quotes'}[s]||s);
function safeLink(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?escape(u.href):'';}catch{return '';}}
let stylesheetReady;
function ensureStyles(){
 return stylesheetReady ||= new Promise((resolve,reject)=>{
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./marketing.css',import.meta.url).href;
  css.onload=resolve;css.onerror=()=>{css.remove();stylesheetReady=null;reject(new Error('Marketing styles unavailable'));};document.head.append(css);
 });
}
export async function mountMarketing({root,auth,apiBase}){
 await ensureStyles();
 if(root.dataset.mounted)return;root.dataset.mounted='true';
 const api=createMarketingApi(auth,apiBase),cache=new Map();let view='dashboard',caption='',selected=new Set(['facebook','instagram','threads']),inbox='all',reviews=false,month=new Date(),queue=Promise.resolve(),generation=0,captionMode='shared',captions={facebook:'',instagram:'',threads:''},perInitialized=false,previewPlatform='facebook',calendarChoice=null,selectedDay=null;
 const compactScreen=window.matchMedia('(max-width:720px)');
 const shortLabels={dashboard:'Overview',calendar:'Calendar',create:'Create Post',media:'Media',analytics:'Analytics',comments:'Inbox',connections:'Connections'};
 root.innerHTML='<header class="mh-head"><div><span class="mh-eyebrow">CSK Admin</span><h2>Marketing Hub</h2><p>Content & engagement</p></div><button class="mh-btn mh-primary-create" data-view="create">'+icon('plus')+'Create Post</button></header><nav class="mh-tabs" aria-label="Marketing sections">'+tabs.map(t=>'<button type="button" data-view="'+t[0]+'" aria-label="'+t[1]+'" title="'+t[1]+'">'+icon(t[2])+'<span>'+shortLabels[t[0]]+'</span></button>').join('')+'<button type="button" data-action="refresh" aria-label="Refresh current marketing data" title="Reload the current section">'+icon('refresh-cw')+'<span>Refresh</span></button></nav><div id="mh-content" tabindex="-1"></div><p class="mh-footer">Phase 1 · Read-only connections · Publishing, scheduling & moderation unavailable</p>';
 const main=root.querySelector('#mh-content');
 let staleTimer;
 const item=(p,r)=>cache.get(p+'/'+r)||{state:'idle'};
 function fetchData(p,r,force=false){
  const key=p+'/'+r,previous=cache.get(key);if(previous?.state==='loading'||(!force&&previous?.state==='ready'&&Date.now()-previous.at<120000))return;
  const entry={state:'loading'};cache.set(key,entry);render();const session=generation;
  queue=queue.catch(()=>{}).then(async()=>{
   if(session!==generation)return;
   try{const data=await api(p,r,AbortSignal.timeout(45000));if(session===generation)cache.set(key,{state:'ready',data,at:Date.now()});}
   catch(e){if(session===generation)cache.set(key,{state:'error',error:e.message||'Data unavailable.'});}
   if(session===generation)render();
  });
 }
 function load(force=false){
  if(!auth.currentUser)return;
  const resource=['dashboard','connections'].includes(view)?'connection':['calendar','media'].includes(view)?'posts':view==='analytics'?'insights':view==='comments'&&!reviews?'comments':null;
  if(resource)for(const p of providers)fetchData(p,resource,force);
 }
 function status(p){
  const state=p==='google'?{tone:'pending',label:'Pending approval'}:connectionPresentation(item(p,'connection'));
  return '<span class="mh-pill '+state.tone+'"><span class="mh-status-dot" aria-hidden="true"></span>'+escape(state.label)+'</span>';
 }
 function logo(p){return '<span class="mh-logo '+escape(p)+'">'+brandIcon(p)+'</span>';}
 
 function empty(heading,text){return '<div class="mh-empty"><strong>'+escape(heading)+'</strong>'+escape(text)+'</div>';}
 function state(p,r,renderData){
  if(!auth.currentUser)return empty('Owner sign-in required','Your existing CSK Admin session is used to load private platform data.');
  const entry=item(p,r);
  if(['idle','loading'].includes(entry.state))return '<div class="mh-loading" role="status">Loading '+names[p]+'…</div>';
  if(entry.state==='error')return '<div class="mh-error" role="alert">'+escape(entry.error)+'<p><button class="mh-btn" data-retry="'+p+'/'+r+'">Cuba semula</button></p></div>';
  return renderData(entry.data);
 }
 function warning(token){
  if(!token)return '';const deadlines=[token.expiresAt,token.dataAccessExpiresAt].filter(Boolean).map(Date.parse).filter(Number.isFinite),days=deadlines.length?Math.ceil((Math.min(...deadlines)-Date.now())/86400000):null;
  if(days!==null&&days<=14)return '<div class="mh-note">'+(days<=0?'Token or data-access deadline has passed.':'Renewal due in '+days+' days.')+' Renew privately, then verify the connection. Publishing remains disabled.</div>';
  return '';
 }
 function dashboard(){
  const metric=(p,key)=>{const entry=item(p,'insights');if(entry.state!=='ready')return {value:null,detail:'Open Analytics to load'};const m=entry.data.metrics?.find(m=>m.name===key),last=latestCompletedDay(m?.series,entry.data.fetchedAt);return {value:last?last.value:m?.value,detail:'Loaded '+date(entry.data.fetchedAt)+' · last completed day'};};
  const sample=r=>{const loaded=providers.filter(p=>item(p,r).state==='ready');return {value:loaded.length?loaded.reduce((n,p)=>n+(item(p,r).data.items?.length||0),0):null,detail:loaded.length?loaded.length+'/3 platforms · loaded sample':'Open '+(r==='posts'?'Calendar':'Inbox')+' to load'};};
  const views=metric('facebook','page_media_view'),reach=metric('instagram','reach'),published=sample('posts'),inboxCount=sample('comments');
  const kpi=(label,data,target,glyph)=>'<button class="mh-card mh-kpi" data-view="'+target+'"><span class="mh-kpi-title">'+icon(glyph)+escape(label)+'</span><strong class="mh-number">'+number(data.value)+'</strong><span class="mh-hint">'+escape(data.detail)+'</span></button>';
  return '<div class="mh-stack"><div class="mh-grid mh-platforms">'+Object.keys(names).map(p=>'<article class="mh-card mh-platform-card"><div class="mh-platform-heading">'+logo(p)+'<button class="mh-platform-link" data-view="connections">'+names[p]+'</button></div>'+status(p)+(p==='google'?'<p class="mh-account-name">Case 6-7013000041683</p>':item(p,'connection').state==='ready'?'<p class="mh-account-name" title="'+escape(item(p,'connection').data.profile?.name||item(p,'connection').data.profile?.username||'')+'">'+escape(item(p,'connection').data.profile?.name||'@'+(item(p,'connection').data.profile?.username||''))+'</p>':'<p class="mh-account-name">'+(auth.currentUser?'Account details in Connections':'CSK Admin session required')+'</p>')+'</article>').join('')+'</div><section><div class="mh-toolbar"><h3>Content & engagement</h3><span class="mh-hint">Real data from your loaded sections</span></div><div class="mh-grid mh-kpi-grid">'+kpi('Facebook views',views,'analytics','eye')+kpi('Instagram reach',reach,'analytics','users')+kpi('Published posts',published,'calendar','calendar-days')+kpi('Comments',inboxCount,'comments','messages-square')+'</div></section><section class="mh-card"><div class="mh-toolbar"><h3>Manage your content</h3><span class="mh-pill">Read-only phase</span></div><div class="mh-links">'+[['calendar','Content Calendar','calendar-days'],['media','Media Library','images'],['comments','Comments & Reviews','messages-square'],['connections','Connections','link']].map(t=>'<button class="mh-link" data-view="'+t[0]+'"><span>'+icon(t[2])+t[1]+'</span><span aria-hidden="true">›</span></button>').join('')+'</div></section>'+(posts().length?'<section class="mh-card mh-overview-posts"><div class="mh-toolbar"><h3>Recently loaded posts</h3><button class="mh-btn" data-view="calendar">View calendar</button></div>'+posts().slice(0,2).map(postRow).join('')+'</section>':'')+'</div>';
 }
 
 function posts(){return providers.flatMap(p=>item(p,'posts').state==='ready'?(item(p,'posts').data.items||[]):[]).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));}
 function loadNotes(r){
  if(!auth.currentUser)return '<p class="mh-hint">Your CSK Admin session is required to load content.</p>';
  return '<div class="mh-data-status" aria-live="polite">'+providers.map(p=>{const e=item(p,r);return '<span>'+logo(p)+' '+names[p]+': '+(e.state==='ready'?'loaded':e.state==='loading'?'loading':e.state==='error'?'<button class="mh-text-btn" data-retry="'+p+'/'+r+'" title="'+escape(e.error||'Data unavailable')+'">Retry</button>':'waiting')+'</span>';}).join('')+'</div>';
 }
 function calendar(){
  const y=month.getFullYear(),m=month.getMonth(),key=y+'-'+String(m+1).padStart(2,'0'),list=posts().filter(p=>p.publishedAt&&dayKey(p.publishedAt).startsWith(key)),mode=preferredCalendarView(window.innerWidth,calendarChoice);
  const label=new Intl.DateTimeFormat('en-MY',{month:'long',year:'numeric'}).format(month),days=new Date(y,m+1,0).getDate(),offset=(new Date(y,m,1).getDay()+6)%7;
  let grid=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<span class="mh-weekday">'+d+'</span>').join('')+Array.from({length:offset},()=>'<span class="mh-calendar-blank" aria-hidden="true"></span>').join('');
  for(let day=1;day<=days;day++){const k=key+'-'+String(day).padStart(2,'0'),records=list.filter(p=>dayKey(p.publishedAt)===k);grid+='<button id="mh-date-'+k+'" class="mh-calendar-day '+(k===dayKey(new Date())?'today':'')+'" data-calendar-day="'+k+'" aria-pressed="'+(selectedDay===k)+'" aria-label="'+day+' '+label+(records.length?' · '+records.length+' published in loaded sample':'')+'"><strong>'+day+'</strong><span class="mh-day-events">'+records.slice(0,2).map(p=>'<span class="mh-calendar-event" title="'+escape(names[p.platform]+': '+(p.text||'Published post'))+'">'+logo(p.platform)+'<span>'+escape(p.text||names[p.platform]+' post')+'</span></span>').join('')+(records.length>2?'<small>+'+(records.length-2)+' more</small>':'')+'</span></button>';}
  const pending=providers.some(p=>['idle','loading'].includes(item(p,'posts').state)),hasLoaded=providers.some(p=>item(p,'posts').state==='ready');
  const shown=mode==='list'?list:selectedDay?list.filter(p=>dayKey(p.publishedAt)===selectedDay):[];
  const records=shown.length?shown.map(postRow).join(''):pending?'<p class="mh-hint">Loading published content…</p>':mode==='month'&&list.length&&!selectedDay?'<p class="mh-hint">Select a date to view its published posts.</p>':hasLoaded?empty('No published items in this sample',selectedDay&&mode==='month'?'No loaded posts match the selected date.':'No loaded posts match this month. This is not the full platform history.'):'';
  return '<section class="mh-card"><div class="mh-toolbar"><div><h3>Content Calendar</h3><p class="mh-hint">Published content · Malaysia time</p></div><div class="mh-segment" aria-label="Calendar view"><button id="mh-calendar-month" data-calendar-mode="month" aria-pressed="'+(mode==='month')+'">'+icon('calendar-days')+'Month</button><button id="mh-calendar-list" data-calendar-mode="list" aria-pressed="'+(mode==='list')+'">'+icon('list')+'List</button></div></div><div class="mh-calendar-tools"><div class="mh-actions"><button class="mh-btn mh-icon-btn" data-action="prev-month" aria-label="Previous month">'+icon('chevron-left')+'</button><strong>'+label+'</strong><button class="mh-btn mh-icon-btn" data-action="next-month" aria-label="Next month">'+icon('chevron-right')+'</button></div><span class="mh-pill neutral">Scheduling unavailable</span></div>'+loadNotes('posts')+'<p class="mh-hint">Latest 10 posts per platform · published records only.</p>'+(mode==='month'?'<div class="mh-calendar" role="group" aria-label="'+label+' published content">'+grid+'</div>':'')+(selectedDay&&mode==='month'?'<h4 class="mh-selected-date">'+date(selectedDay+'T12:00:00+08:00').split(',')[0]+'</h4>':'')+records+'</section>';
 }
 function postRow(p){return '<article class="mh-post"><div>'+logo(p.platform)+'</div><div><div class="mh-post-meta"><strong>'+escape(names[p.platform])+'</strong><span class="mh-pill good">Published</span><time class="mh-hint">'+date(p.publishedAt)+'</time></div><p class="mh-post-caption">'+escape(p.text||'No caption returned.')+'</p>'+(captionCount(p.text)>160?'<details class="mh-caption-expand"><summary>Full caption</summary><p>'+escape(p.text)+'</p></details>':'')+(safeLink(p.url)?'<a href="'+safeLink(p.url)+'" target="_blank" rel="noopener noreferrer">Open original ↗</a>':'')+'</div></article>';}
 
 function draftText(p){return captionMode==='shared'?caption:captions[p];}
 function resetComposer(){caption='';captionMode='shared';captions={facebook:'',instagram:'',threads:''};perInitialized=false;previewPlatform='facebook';selected=new Set(providers);}
 function previewContent(){
  if(!selected.size)return empty('Select a destination','Choose Facebook, Instagram or Threads to preview your own caption.');
  if(!selected.has(previewPlatform))previewPlatform=[...selected][0];
  const p=previewPlatform,text=draftText(p),account=item(p,'connection').data?.profile,accountName=account?.name||(account?.username?'@'+account.username:names[p]+' account');
  const identity='<div class="mh-preview-identity">'+logo(p)+'<div><strong>'+escape(accountName)+'</strong><small>Unsaved preview</small></div><span aria-hidden="true">···</span></div>';
  const copy='<div class="mh-preview-text '+(!text?'is-empty':'')+'">'+escape(text||'Your caption will appear here.')+'</div>';
  const media='<div class="mh-preview-media" aria-label="Media placeholder">'+icon('image')+'<span>No media selected</span></div>';
  const reactions='<div class="mh-preview-reactions" aria-hidden="true">♡ <span>Comment</span><span>Share</span></div>';
  return '<div class="mh-preview-tabs" aria-label="Preview platform">'+[...selected].map(x=>'<button id="mh-preview-'+x+'" data-preview-platform="'+x+'" aria-pressed="'+(x===p)+'">'+logo(x)+'<span>'+names[x]+'</span></button>').join('')+'</div><div class="mh-social-preview '+p+'">'+identity+(p==='instagram'?media+reactions+copy:copy+media+reactions)+'</div><p class="mh-hint mh-preview-count" aria-live="polite">'+names[p]+' · '+captionCount(text)+' characters</p>';
 }
 function updateComposition(){
  const focus=document.activeElement?.id;
  root.querySelectorAll('[data-caption-count]').forEach(el=>{const p=el.dataset.captionCount;el.textContent=captionCount(p==='shared'?caption:captions[p])+' characters';});
  const host=root.querySelector('#mh-preview-host');if(host)host.innerHTML=previewContent();if(window.lucide)window.lucide.createIcons();
  if(focus?.startsWith('mh-preview-'))root.querySelector('#'+CSS.escape(focus))?.focus({preventScroll:true});
 }
 function create(){
  return '<div class="mh-grid mh-composer"><section class="mh-card"><div class="mh-toolbar"><h3>Create Post</h3><span class="mh-pill pending">Unsaved preview</span></div><p class="mh-hint" id="mh-draft-note">Preview only. Nothing is saved, uploaded or published. Leaving this section discards your text.</p><form class="mh-form" onsubmit="return false"><fieldset class="mh-destinations"><legend>Destinations</legend><div class="mh-checks">'+providers.map(p=>'<label><input id="mh-destination-'+p+'" type="checkbox" data-platform="'+p+'" '+(selected.has(p)?'checked':'')+'>'+logo(p)+'<span>'+names[p]+'</span></label>').join('')+'<label class="is-disabled"><input type="checkbox" disabled>'+logo('google')+'<span>Google <small>Pending</small></span></label></div></fieldset><div><div class="mh-toolbar mh-caption-toolbar"><strong>Caption</strong><div class="mh-segment" aria-label="Caption layout"><button id="mh-mode-shared" type="button" data-caption-mode="shared" aria-pressed="'+(captionMode==='shared')+'">Shared</button><button id="mh-mode-platform" type="button" data-caption-mode="platform" aria-pressed="'+(captionMode==='platform')+'">Per platform</button></div></div>'+(captionMode==='shared'?'<label class="mh-sr-only" for="mh-caption">Shared caption</label><textarea id="mh-caption" data-caption-editor="shared" maxlength="10000" placeholder="Write a caption for your selected destinations…">'+escape(caption)+'</textarea><small class="mh-hint" data-caption-count="shared">'+captionCount(caption)+' characters</small>':providers.filter(p=>selected.has(p)).map(p=>'<label class="mh-platform-caption" for="mh-caption-'+p+'"><span>'+logo(p)+names[p]+'</span><textarea id="mh-caption-'+p+'" data-caption-editor="'+p+'" maxlength="10000" placeholder="Write your '+names[p]+' caption…">'+escape(captions[p])+'</textarea><small class="mh-hint" data-caption-count="'+p+'">'+captionCount(captions[p])+' characters</small></label>').join('')||empty('No destinations selected','Choose a platform above to edit its caption.'))+'<p class="mh-hint">Character counts are editor counts. Publishing validation is unavailable in Phase 1.</p></div><div class="mh-dropzone" role="group" aria-label="Media upload unavailable" aria-disabled="true">'+icon('image-plus')+'<div><strong>Add images or video</strong><small>Upload and drop-zone unavailable in Phase 1</small></div><button type="button" class="mh-btn" disabled>Upload</button></div><div class="mh-schedule-row"><label for="mh-schedule">Schedule</label><input id="mh-schedule" type="datetime-local" disabled aria-describedby="mh-draft-note"></div></form></section><aside class="mh-card mh-preview-panel"><div class="mh-toolbar"><h3>Platform preview</h3></div><p class="mh-hint">Illustrative layout, not an exact platform rendering.</p><div id="mh-preview-host">'+previewContent()+'</div></aside><div class="mh-compose-actions"><span class="mh-hint">Preview only · publishing unavailable</span><div class="mh-actions"><button type="button" class="mh-btn" disabled>Save draft</button><button type="button" class="mh-btn" disabled>Schedule</button><button type="button" class="mh-btn primary" disabled>Publish</button></div></div></div>';
 }
 
 function media(){
  const images=posts().filter(p=>safeLink(p.imageUrl));
  return '<section class="mh-card"><div class="mh-toolbar"><h3>Media Library</h3><button class="mh-btn" disabled>＋ Upload media</button></div><div class="mh-note">Read-only media from the latest fetched social posts. No new files are stored. Reuse requires customer permission; consent is not recorded in this module yet.</div>'+loadNotes('posts')+(images.length?'<div class="mh-media">'+images.map(p=>'<figure><img src="'+safeLink(p.imageUrl)+'" alt="'+escape(names[p.platform]+' published media')+'" loading="lazy" referrerpolicy="no-referrer"><figcaption><strong>'+names[p.platform]+'</strong><p>'+date(p.publishedAt)+'</p><span class="mh-pill pending">Consent not recorded</span>'+(safeLink(p.url)?'<p><a href="'+safeLink(p.url)+'" target="_blank" rel="noopener noreferrer">View original ↗</a></p>':'')+'</figcaption></figure>').join('')+'</div>':empty('No supported images returned','Only images present in the fetched post sample appear here. Uploads and video storage are not enabled.'))+'</section>';
 }
 function analytics(){
  return '<div class="mh-stack"><div class="mh-toolbar"><div><h3>Analytics & Performance</h3><p class="mh-hint">Platform metrics are shown separately, with their own measurement period.</p></div></div><div class="mh-note">Facebook / Instagram: daily results for the last 7 days. Threads: saved lifetime metrics of the latest post in a verified snapshot. Live Threads Insights refresh is disabled. Reach is not added to views.</div>'+providers.map(p=>'<section class="mh-card"><div class="mh-toolbar"><h3>'+names[p]+'</h3><span class="mh-pill">'+(p==='threads'?'Saved snapshot · lifetime':'Daily · last 7 days')+'</span></div>'+state(p,'insights',d=>{const snapshot=p==='threads'?threadsSnapshotState(d):null;if(snapshot&&!snapshot.available)return empty('Temporarily unavailable','Live Threads Insights refresh is temporarily disabled. No verified saved analytics are available. Profiles, posts and comments remain available.');if(!d.metrics?.length)return empty('No metrics returned','The API did not return metrics for this scope. No zeros or historical data have been invented.');return (snapshot?'<div class="mh-note" role="status">'+escape(snapshot.label)+'<br>Collected '+date(snapshot.collectedAt)+' · Live refresh disabled. Refresh only checks saved data.'+(d.partial?'<br>Some saved metrics are unavailable.':'')+'</div>':'')+'<div class="mh-metrics">'+d.metrics.map(metric=>{const last=latestCompletedDay(metric.series,d.fetchedAt);return '<div class="mh-metric">'+escape(title(metric.name))+'<strong>'+number(metric.series?.length?last?.value:metric.value)+'</strong><small class="mh-hint">'+(metric.series?.length?(last?'Latest completed day · '+date(last.at):'No completed day returned'):p==='threads'?'Snapshot post lifetime':'Returned total')+'</small></div>';}).join('')+'</div>'+d.metrics.filter(x=>x.series?.length).map(metric=>'<table><caption class="mh-hint" style="text-align:left;margin:14px 0 3px">'+escape(title(metric.name))+' · returned daily values</caption><thead><tr><th scope="col">Period ending (MYT)</th><th scope="col">Value</th></tr></thead><tbody>'+metric.series.map(row=>'<tr><td>'+date(row.at)+'</td><td>'+number(row.value)+'</td></tr>').join('')+'</tbody></table>').join('')+(p==='threads'?'':'<p class="mh-hint">Fetched '+date(d.fetchedAt)+'</p>');})+'</section>').join('')+'</div>';
 }
 function comments(){
  return '<section class="mh-card"><div class="mh-toolbar"><h3>Comments & Reviews</h3><div class="mh-actions"><button class="mh-btn" data-action="comments" aria-pressed="'+!reviews+'">Comments</button><button class="mh-btn" data-action="reviews" aria-pressed="'+reviews+'">Google Reviews</button></div></div>'+(reviews?'<div class="mh-note">Google Business Profile · Pending Approval<br>Case 6-7013000041683</div>'+empty('Reviews are not available yet','No Google API requests are sent while approval is pending.'):'<div class="mh-note" id="mh-moderation-note">Read-only sample: up to 5 comments/replies on each of the latest 3 posts per platform. Replies, hiding and deletion are disabled.</div><div class="mh-actions" style="margin:15px 0">'+['all',...providers].map(p=>'<button class="mh-btn" data-inbox="'+p+'" aria-pressed="'+(inbox===p)+'">'+(p==='all'?'All platforms':names[p])+'</button>').join('')+'</div>'+providers.filter(p=>inbox==='all'||p===inbox).map(p=>'<section style="margin:22px 0"><h4>'+names[p]+'</h4>'+state(p,'comments',d=>{if(!d.items?.length)return empty('No comments returned in this sample','Checked '+d.postsChecked+' recent posts; this is not the full inbox.');return d.items.map(c=>'<article class="mh-post"><div>'+logo(p)+'</div><div><span class="mh-hint">'+escape(c.author||names[p]+' comment')+' · '+date(c.publishedAt)+'</span><p>'+escape(c.text||'No text returned.')+'</p><div class="mh-actions"><button class="mh-btn" disabled aria-describedby="mh-moderation-note">Reply</button><button class="mh-btn" disabled aria-describedby="mh-moderation-note">Moderate</button>'+(safeLink(c.postUrl)?'<a class="mh-btn" href="'+safeLink(c.postUrl)+'" target="_blank" rel="noopener noreferrer">Open post ↗</a>':'')+'</div></div></article>').join('')+'<p class="mh-hint">Fetched '+date(d.fetchedAt)+'</p>';})+'</section>').join(''))+'</section>';
 }
 function connections(){
  return '<section class="mh-card mh-connections"><div class="mh-toolbar"><div><h3>Connections</h3><p class="mh-hint">Your CSK Admin session is used automatically. Phase 1 access is read-only.</p></div></div>'+providers.map(p=>'<article class="mh-connection-row"><div class="mh-connection-heading">'+logo(p)+'<strong>'+names[p]+'</strong>'+status(p)+'</div>'+state(p,'connection',d=>{const t=d.token||{},account=d.profile?.name||d.profile?.username||d.profile?.id||'Not returned';return '<div class="mh-connection-body"><div class="mh-connection-account"><span class="mh-hint">Account</span><strong>'+escape(account)+'</strong></div><div class="mh-connection-meta"><span><small>Token expiry</small><strong>'+escape(t.expiresAt?date(t.expiresAt):t.expiresAtUnix===0?'No fixed expiry':'Not returned')+'</strong></span><span><small>Last verification</small><strong>'+date(t.metadataCheckedAt||d.fetchedAt)+'</strong></span></div><div class="mh-actions"><button class="mh-btn" data-retry="'+p+'/connection">'+icon('refresh-cw')+'Check</button><button class="mh-btn" disabled aria-describedby="mh-renewal-help">Renew</button></div></div><details class="mh-connection-details"><summary>Permissions & renewal details</summary>'+warning(t)+'<p class="mh-hint">Data access: '+date(t.dataAccessExpiresAt)+'. No fixed token expiry does not mean permanent access.</p><div class="mh-scopes">'+escape((t.scopes||[]).join(' · ')||'Scopes not returned')+'</div></details>';})+'</article>').join('')+'<article class="mh-connection-row"><div class="mh-connection-heading">'+logo('google')+'<strong>Google Business Profile</strong>'+status('google')+'</div><div class="mh-connection-body"><div><strong>Awaiting Google approval</strong><p class="mh-hint">Case 6-7013000041683 · No location or review requests enabled.</p></div><button class="mh-btn" disabled>Connect</button></div></article><p class="mh-hint" id="mh-renewal-help">Renewal requires secure manual setup outside this module. Credentials remain server-side.</p></section>';
 }
 
 function render(){
  clearTimeout(staleTimer);
  const focus=document.activeElement?.id;root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===view?'page':'false'));
  main.innerHTML=({dashboard,calendar,create,media,analytics,comments,connections}[view]||dashboard)();
  if(window.lucide)window.lucide.createIcons();
  if(focus&&root.querySelector('#'+CSS.escape(focus)))root.querySelector('#'+CSS.escape(focus)).focus({preventScroll:true});
  const saved=item('threads','insights').data;
  if(view==='analytics'&&saved){const state=threadsSnapshotState(saved),delay=Date.parse(saved.expiresAt)-Date.now();if(state.available&&!state.stale&&delay>0&&delay<=6*3600000)staleTimer=setTimeout(render,delay+50);}
 }
 function navigate(next){if(!tabs.some(t=>t[0]===next))return;if(view==='create'&&next!=='create')resetComposer();view=next;render();load();main.focus({preventScroll:true});}
 root.addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button||!root.contains(button)||button.disabled)return;
  if(button.dataset.view)return navigate(button.dataset.view);
  if(button.dataset.calendarMode){calendarChoice=button.dataset.calendarMode;render();return;}
  if(button.dataset.calendarDay){selectedDay=button.dataset.calendarDay;render();return;}
  if(button.dataset.captionMode){if(button.dataset.captionMode==='platform'&&!perInitialized){captions=Object.fromEntries(providers.map(p=>[p,caption]));perInitialized=true;}captionMode=button.dataset.captionMode;render();return;}
  if(button.dataset.previewPlatform){previewPlatform=button.dataset.previewPlatform;updateComposition();return;}
  if(button.dataset.retry){const [p,r]=button.dataset.retry.split('/');fetchData(p,r,true);return;}
  if(button.dataset.inbox){inbox=button.dataset.inbox;render();return;}
  const action=button.dataset.action;
  if(action==='refresh')load(true);
  if(action==='prev-month'||action==='next-month'){month=new Date(month.getFullYear(),month.getMonth()+(action==='next-month'?1:-1),1);selectedDay=null;render();}
  if(action==='reviews'||action==='comments'){reviews=action==='reviews';render();load();}
 });
 root.addEventListener('input',e=>{const p=e.target.dataset.captionEditor;if(!p)return;if(p==='shared')caption=e.target.value;else if(providers.includes(p))captions[p]=e.target.value;updateComposition();});
 root.addEventListener('change',e=>{const p=e.target.dataset.platform;if(providers.includes(p)){e.target.checked?selected.add(p):selected.delete(p);render();}});
 for(const action of ['dragover','drop'])root.addEventListener(action,e=>{if(e.target.closest('.mh-dropzone'))e.preventDefault();});
 compactScreen.addEventListener('change',()=>{if(view==='calendar'&&!calendarChoice)render();});
 auth.onAuthStateChanged(()=>{generation++;cache.clear();resetComposer();selectedDay=null;render();if(auth.currentUser)load();});
 render();
 return {navigate,refresh:()=>load(true)};
}
