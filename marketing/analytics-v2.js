import '../date-format.js';
import {dailyTotals} from './overview-v2.js';

const social=['facebook','instagram','threads'];
const labels={
 page_media_view:'Paparan Facebook',reach:'Capaian Instagram',views:'Paparan',likes:'Suka',replies:'Balasan',reposts:'Siar semula',quotes:'Petikan'
};
const discovery=[
 ['BUSINESS_IMPRESSIONS_DESKTOP_SEARCH','BUSINESS_IMPRESSIONS_MOBILE_SEARCH','Carian Google'],
 ['BUSINESS_IMPRESSIONS_DESKTOP_MAPS','BUSINESS_IMPRESSIONS_MOBILE_MAPS','Google Maps']
];
const localActions=[
 ['WEBSITE_CLICKS','Klik laman web','globe'],['BUSINESS_DIRECTION_REQUESTS','Permintaan arah','route'],['CALL_CLICKS','Klik panggilan','phone']
];
const dayMs=86400000;
const dateKey=stamp=>new Date(stamp+8*3600000).toISOString().slice(0,10);
const shortDay=key=>globalThis.CSKDates.date(key);
const validCount=value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;

export function metaDailyPoints(series, fetchedAt){
 const cutoff=Date.parse(fetchedAt);
 const days=new Map();
 for(const row of series??[]){
  const end=Date.parse(row.at);
  if(!Number.isFinite(end)||end>cutoff||!Number.isFinite(cutoff))continue;
  const day=dateKey(end);
  days.set(day,days.has(day)||!validCount(row.value)?null:row.value);
 }
 return [...days].sort(([a],[b])=>a.localeCompare(b));
}

function comparison(points){
 const [previous,current]=points.slice(-2);
 if(!previous||!current||previous[1]===null||current[1]===null||Date.parse(current[0])-Date.parse(previous[0])!==dayMs)return '';
 const delta=current[1]-previous[1];
 return delta===0?'Sama seperti hari sebelumnya':(delta>0?'+':'−')+Math.abs(delta).toLocaleString('ms-MY')+' berbanding hari sebelumnya';
}

export function renderAnalytics({filter,names,logo,icon,item,number,escape,date,snapshotState,gbpEnabled,signedIn}){
 const platforms=[...social,...(gbpEnabled?['google']:[])];
 const active=filter==='all'?platforms:[filter];
 const ready=(p,r)=>item(p,r).state==='ready'?item(p,r).data:null;
 const panel=(title,markup,extra='')=>'<section class="mh-card mh-analytics-panel '+extra+'"><h4>'+title+'</h4>'+markup+'</section>';
 const notice=(label)=>'<p class="mh-analytics-empty">'+escape(label)+'</p>';
 const dataState=(p,r)=>{
  if(!signedIn)return notice('Log masuk untuk melihat data.');
  const entry=item(p,r);
  if(entry.state==='error')return '<p class="mh-analytics-empty">Data tidak tersedia. <button type="button" class="mh-text-btn" data-retry="'+p+'/'+r+'">Cuba semula</button></p>';
  return notice(entry.state==='loading'?'Memuat…':entry.state==='ready'?'Tiada data dalam respons.':'Belum dimuat.');
 };
 const freshness=value=>value?'<span class="mh-analytics-fresh">Dikemas kini '+escape(date(value))+'</span>':'';
 const actualRange=points=>points.length?shortDay(points[0][0])+'–'+shortDay(points.at(-1)[0])+' · MYT':'';
 const coverage=points=>points.length<7||points.some((_,i)=>i>0&&Date.parse(points[i][0])-Date.parse(points[i-1][0])!==dayMs)||points.some(([,v])=>v===null)?' · Data separa':'';
 const chart=(points,label)=>{
  if(!points.some(([,value])=>value!==null))return notice('Tiada nilai harian tersedia.');
  const max=Math.max(1,...points.map(([,value])=>value??0));
  return '<div class="mh-analytics-chart" role="group" aria-label="'+escape(label)+'">'+points.map(([day,value])=>
   '<div><span>'+shortDay(day)+'</span>'+(value===null?'<span class="mh-analytics-gap">Tiada data</span>':'<meter min="0" max="'+max+'" value="'+value+'" aria-label="'+escape(label+' '+shortDay(day))+'"></meter>')+'<strong>'+number(value)+'</strong></div>').join('')+'</div>';
 };
 const line=(glyph,label,value,detail)=>'<div class="mh-analytics-kpi">'+icon(glyph)+'<span>'+escape(label)+'</span><strong>'+number(value)+'</strong><small>'+escape(detail)+'</small></div>';
 const group=active.filter(p=>p==='facebook'||p==='instagram').map(p=>{
  const data=ready(p,'insights'),key=p==='facebook'?'page_media_view':'reach',metric=data?.metrics?.find(m=>m.name===key);
  const points=metaDailyPoints(metric?.series,data?.fetchedAt), latest=points.at(-1)?.[1]??null;
  return {p,data,points,latest,label:labels[key]};
 });
 const google=active.includes('google'),gbp=ready('google','insights'),keywords=ready('google','keywords');
 const googleMetrics=discovery.map(([desktop,mobile,label])=>({label,points:dailyTotals(gbp?.metrics,[desktop,mobile])}));
 const signals=localActions.map(([key,label,glyph])=>({label,glyph,points:dailyTotals(gbp?.metrics,[key])}));
 const sum=points=>points.length?points.reduce((total,[,value])=>total+value,0):null;
 const audience=active.some(p=>social.includes(p))?panel('Pertumbuhan pengikut',notice('Sejarah pengikut belum tersedia daripada sambungan semasa.')):'';
 const threads=active.includes('threads')?ready('threads','insights'):null;
 const snapshot=threads?snapshotState(threads):null;
 const recent=active.filter(p=>social.includes(p)).flatMap(p=>ready(p,'posts')?.items??[])
  .filter(post=>Number.isFinite(Date.parse(post.publishedAt)))
  .sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,2);
 const content=active.some(p=>social.includes(p))?panel('Prestasi kandungan',
  (snapshot?.available?'<div class="mh-analytics-post">'+logo('threads')+'<div><strong>Siaran Threads dalam snapshot</strong><p>'+escape(threads.post?.text||'Ringkasan siaran')+'</p><div class="mh-analytics-post-metrics">'+threads.metrics.map(m=>'<span>'+escape(labels[m.name]||m.name)+' <b>'+number(m.value)+'</b></span>').join('')+'</div><small>Sepanjang hayat siaran · '+escape(date(snapshot.collectedAt))+(snapshot.stale?' · Data lama':'')+(threads.partial?' · Data separa':'')+'</small></div></div>':active.includes('threads')?(threads?notice('Snapshot Threads belum tersedia.'):dataState('threads','insights')):'')
  +notice('Kedudukan siaran teratas memerlukan metrik bagi setiap siaran.')
  +(recent.length?'<h5>Siaran terkini</h5><ul class="mh-analytics-terms">'+recent.map(post=>'<li><span>'+escape((post.text||names[post.platform]||'Siaran').slice(0,96))+'</span><small>'+escape(date(post.publishedAt))+'</small></li>').join('')+'</ul>':'')
  +'<button type="button" class="mh-btn" data-view="calendar">Lihat siaran di Planner</button>'):'';
 const search=google?panel('Carian Google & Maps',gbp?
  '<div class="mh-analytics-kpis">'+googleMetrics.map(x=>line('eye',x.label,sum(x.points),x.points.length?actualRange(x.points)+coverage(x.points):'Data tidak lengkap')).join('')+'</div>'
  +googleMetrics.map((x,i)=>'<details'+(i===0?' open':'')+'><summary>'+x.label+' mengikut hari</summary>'+chart(x.points,x.label)+'</details>').join('')
  +freshness(gbp.fetchedAt):dataState('google','insights')):'';
 const actions=google?panel('Tindakan pelanggan',gbp?
  '<div class="mh-analytics-kpis">'+signals.map(x=>line(x.glyph,x.label,sum(x.points),x.points.length?actualRange(x.points)+coverage(x.points):'Tidak tersedia')).join('')+'</div>'+freshness(gbp.fetchedAt)
  :dataState('google','insights')):'';
 const termRows=items=>items.map(k=>'<li><span>'+escape(k.searchKeyword)+'</span><strong>'+escape(k.insightsValue?.value??(k.insightsValue?.threshold!=null?'Kurang daripada '+k.insightsValue.threshold:'Tidak tersedia'))+'</strong></li>').join('');
 const terms=google?panel('Kata kunci carian tempatan',keywords?
  '<p class="mh-hint">'+escape(globalThis.CSKDates.month(keywords.month))+(keywords.hasMore?' · 25 hasil pertama':'')+'</p>'
  +(keywords.items?.length?'<ul class="mh-analytics-terms">'+termRows(keywords.items.slice(0,5))+'</ul>'
  +(keywords.items.length>5?'<details><summary>Baki '+(keywords.items.length-5)+' kata kunci</summary><ul class="mh-analytics-terms">'+termRows(keywords.items.slice(5))+'</ul></details>':''):notice('Tiada kata kunci dilaporkan.'))
  +freshness(keywords.fetchedAt):dataState('google','keywords')):'';
 return '<div class="mh-analytics-v2"><header class="mh-analytics-heading"><div><h3>Analitik Pemasaran</h3><p class="mh-hint">Sasaran 30 hari · liputan sebenar dipaparkan pada setiap laporan.</p></div></header>'
  +'<div class="mh-analytics-filters" role="group" aria-label="Tapis platform">'+['all',...platforms].map(p=>'<button type="button" class="mh-btn" data-analytics-platform="'+p+'" aria-pressed="'+(p===filter)+'">'+(p==='all'?'Semua':logo(p)+escape(names[p]))+'</button>').join('')+'</div>'
  +(group.length?'<div class="mh-analytics-grid">'+group.map(({p,data,points,latest,label})=>panel(logo(p)+escape(names[p]),data?
   line(p==='facebook'?'eye':'users',label,latest,latest===null?'Hari terkini tidak tersedia':shortDay(points.at(-1)[0])+' · hari lengkap terkini')
   +(comparison(points)?'<p class="mh-analytics-compare">'+escape(comparison(points))+'</p>':'')
   +chart(points,label)+(points.length?'<p class="mh-hint">'+escape(actualRange(points)+coverage(points))+'</p>':'')+freshness(data.fetchedAt):dataState(p,'insights'))).join('')+'</div>':'')
  +'<div class="mh-analytics-grid">'+search+actions+terms+content+audience+'</div></div>';
}
