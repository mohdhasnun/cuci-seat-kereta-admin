import '../date-format.js';
const googleLabels = {
  WEBSITE_CLICKS: ['globe','Klik web'],
  BUSINESS_DIRECTION_REQUESTS: ['route','Arah'],
  CALL_CLICKS: ['phone','Panggilan']
};
const impressionKeys = ['DESKTOP_MAPS','DESKTOP_SEARCH','MOBILE_MAPS','MOBILE_SEARCH']
  .map(device => 'BUSINESS_IMPRESSIONS_' + device);

export function dailyTotals(metrics, keys) {
  const totals = new Map();
  let referenceDays;
  for (const key of keys) {
    const rows = metrics?.find(metric => metric.name === key)?.series;
    if (!rows?.length) return [];
    const seen = new Set();
    for (const {date, value} of rows) {
      if (!date || ![date.year,date.month,date.day].every(Number.isInteger)) return [];
      const day = [date.year,date.month,date.day].map(part=>String(part).padStart(2,'0')).join('-');
      const count = value === undefined ? 0 : typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)) ? Number(value) : NaN;
      if (seen.has(day) || !Number.isSafeInteger(count) || count < 0) return [];
      seen.add(day);
      totals.set(day, (totals.get(day) ?? 0) + count);
    }
    if (referenceDays && (seen.size !== referenceDays.size || [...seen].some(day=>!referenceDays.has(day)))) return [];
    referenceDays = seen;
  }
  return [...totals].sort(([a],[b])=>a.localeCompare(b));
}

export function renderOverview({icon,logo,names,status,item,drafts,draftsLoaded,attention,posts,postRow,number,escape,latestCompletedDay,counts,gbpEnabled}) {
  const ready=(p,r)=>item(p,r).state==='ready'?item(p,r).data:null;
  const stateLabel=(p,r)=>({idle:'Belum dimuat',loading:'Memuat…',error:'Tidak tersedia',ready:'Tiada data'}[item(p,r).state]);
  const metric=(p,key)=>{
    const record=ready(p,'insights'),metric=record?.metrics?.find(m=>m.name===key);
    return latestCompletedDay(metric?.series,record?.fetchedAt)?.value ?? metric?.value ?? null;
  };
  const lastDay='Hari lengkap terkini';
  const metrics=ready('google','insights')?.metrics;
  const impressions=dailyTotals(metrics,impressionKeys);
  const total=series=>series.length?series.reduce((sum,[,count])=>sum+count,0):null;
  const sample=ready('google','reviews')?.items??[];
  const ratings=sample.map(review=>review.starRating).filter(value=>Number.isInteger(value)&&value>=1&&value<=5);
  const rating=ratings.length?(ratings.reduce((sum,score)=>sum+score,0)/ratings.length).toFixed(1):null;
  const button=(view,label)=>'<button type="button" class="mh-btn mh-overview-link" data-view="'+view+'">'+label+icon('arrow-right')+'</button>';
  const heading=(glyph,label,badge='')=>'<h3>'+icon(glyph)+escape(label)+badge+'</h3>';
  const empty=(label)=>'<p class="mh-overview-empty">'+escape(label)+'</p>';
  const kpi=(glyph,label,value,detail,action,suffix='')=>
    '<button type="button" class="mh-card mh-v2-stat" '+action+'><span class="mh-overview-stat-icon">'+icon(glyph)+'</span><span class="mh-overview-stat-body"><span class="mh-v2-label">'+label+'</span><strong>'+escape(value)+(suffix?'<small>'+suffix+'</small>':'')+'</strong><small>'+escape(detail)+'</small></span></button>';
  const row=(glyph,label,detail,action)=>'<div class="mh-v2-row"><span class="mh-overview-action-icon">'+icon(glyph)+'</span><div><strong>'+label+'</strong><small>'+escape(detail)+'</small></div>'+action+'</div>';
  const action=(attribute,label)=>'<button type="button" class="mh-btn mh-overview-action" '+attribute+'>'+label+'</button>';
  const attentionCount=draftsLoaded&&attention>0?'<span class="mh-overview-attention-count">'+number(attention)+'</span>':'';
  const rows=[
    ['star','Ulasan Google',ratings.length?number(ratings.length)+' dalam sampel terkini':stateLabel('google','reviews'),action('data-action="reviews"','Lihat')],
    ['message-circle','Komen sosial','Semak komen mengikut platform',action('data-action="comments"','Lihat')],
    ['clipboard-list','Draf tertangguh',draftsLoaded?(attention?number(attention)+' draf berusia 3+ hari':'Tiada draf berusia 3+ hari'):'Status draf belum dimuat',action('data-open-drafts="draft"','Sambung')]
  ];
  const views=metric('facebook','page_media_view'),reach=metric('instagram','reach');
  const threadViews=ready('threads','insights')?.liveRefreshDisabled?ready('threads','insights')?.metrics?.find(m=>m.name==='views')?.value:null;
  const stats=[['facebook','Paparan',views,lastDay],['instagram','Capaian',reach,lastDay],['threads','Paparan',threadViews,'Snapshot siaran'],['google','Paparan',total(impressions),'Siri harian']];
  const platformRows=stats.filter(([p])=>p!=='google'||gbpEnabled).map(([p,label,count,period])=>
    '<div class="mh-v2-platform">'+logo(p)+'<strong>'+escape(names[p])+'</strong><span><b>'+number(count)+'</b> '+label+'<small>'+escape(count==null?stateLabel(p,'insights'):period)+'</small></span></div>').join('');
  const connections=Object.keys(names).map(p=>'<div class="mh-v2-platform">'+logo(p)+'<strong>'+escape(names[p])+'</strong>'+status(p)+'</div>').join('');
  const googleStats=[
    ['eye','Paparan',impressions],
    ...Object.entries(googleLabels).map(([key,[glyph,label]])=>[glyph,label,dailyTotals(metrics,[key])])
  ];
  const shortDate=day=>globalThis.CSKDates.date(day);
  const googlePeriod=impressions.length?shortDate(impressions[0][0])+' hingga '+shortDate(impressions.at(-1)[0])+' · MYT':stateLabel('google','insights');
  const max=Math.max(1,...impressions.map(([,count])=>count));
  const chart=impressions.length?'<div class="mh-v2-chart">'+impressions.map(([day,count])=>
    '<div><span>'+shortDate(day)+'</span><meter min="0" max="'+max+'" value="'+count+'" aria-label="Paparan pada '+shortDate(day)+'"></meter><strong>'+number(count)+'</strong></div>').join('')+'</div>':empty(stateLabel('google','insights'));
  const noPosts=Object.keys(names).filter(p=>p!=='google').map(p=>item(p,'posts').state);
  const contentEmpty=noPosts.includes('loading')?'Memuat siaran…':noPosts.includes('ready')?'Tiada siaran terkini':noPosts.includes('error')?'Siaran tidak tersedia':'Siaran belum dimuat';

  return '<div class="mh-v2-overview"><div class="mh-v2-kpis" aria-label="Ringkasan pemasaran">'
    +kpi('notebook-pen','Draf',draftsLoaded?number(drafts):'—',draftsLoaded?'Buka senarai draf':'Belum dimuat','data-open-drafts="draft"')
    +kpi('eye','Paparan Facebook',number(views),views==null?stateLabel('facebook','insights'):lastDay,'data-view="analytics"')
    +kpi('users','Capaian Instagram',number(reach),reach==null?stateLabel('instagram','insights'):lastDay,'data-view="analytics"')
    +kpi('star','Penilaian Google',rating??'—',rating==null?stateLabel('google','reviews'):'Sampel '+number(ratings.length)+' ulasan terkini','data-action="reviews"',rating==null?'':' / 5')
    +'</div><div class="mh-v2-pair mh-overview-primary"><section class="mh-card">'+heading('clock','Perlu Tindakan',attentionCount)
    +rows.map(r=>row(...r)).join('')
    +'</section><section class="mh-card"><div class="mh-v2-card-top"><h3>'+logo('google')+'Google Business Profile</h3>'+status('google')+'</div>'
    +(ready('google','connection')?.profile?.name?'<p class="mh-hint">'+escape(ready('google','connection').profile.name)+'</p>':'')
    +'<div class="mh-v2-google">'+googleStats.map(([glyph,label,series])=>'<div>'+icon(glyph)+'<strong>'+number(total(series))+'</strong><small>'+label+'</small></div>').join('')+'</div>'
    +'<div class="mh-v2-card-foot"><small>'+escape(googlePeriod)+'</small>'+button('analytics','Lihat analitik')+'</div></section></div>'
    +'<div class="mh-v2-pair"><section class="mh-card">'+heading('trending-up','Prestasi Platform')+platformRows+'</section>'
    +'<section class="mh-card">'+heading('list','Kandungan Terkini')+(posts.length?posts.slice(0,2).map(postRow).join(''):empty(contentEmpty))
    +'<div class="mh-v2-card-foot">'+button('calendar','Lihat Planner')+'</div></section></div>'
    +'<div class="mh-v2-pair mh-v2-pair-wide"><section class="mh-card">'+heading('chart-no-axes-combined','Paparan Google Mengikut Hari')+chart+'</section>'
    +'<section class="mh-card">'+heading('link','Sambungan Platform')+connections+'<div class="mh-v2-card-foot">'+button('connections','Urus sambungan')+'</div></section></div>'
    +'<section class="mh-card mh-v2-counts">'+heading('calendar-days','Status Kandungan')+counts+'</section></div>';
}
