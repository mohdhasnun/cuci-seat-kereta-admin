const googleLabels = {
  WEBSITE_CLICKS: 'Website clicks',
  BUSINESS_DIRECTION_REQUESTS: 'Directions',
  CALL_CLICKS: 'Calls'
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
  const ready = (platform,resource) => item(platform,resource).state === 'ready' ? item(platform,resource).data : null;
  const value = (platform,key) => {
    const data = ready(platform,'insights');
    const metric = data?.metrics?.find(metric=>metric.name===key);
    return latestCompletedDay(metric?.series,data?.fetchedAt)?.value ?? metric?.value ?? null;
  };
  const metrics = ready('google','insights')?.metrics;
  const impressions = dailyTotals(metrics,impressionKeys);
  const total = series => series.length ? series.reduce((sum,[,count])=>sum+count,0) : null;
  const reviewSample = (ready('google','reviews')?.items ?? []).map(review=>review.starRating)
    .filter(value=>Number.isInteger(value)&&value>=1&&value<=5);
  const rating = reviewSample.length ? (reviewSample.reduce((sum,score)=>sum+score,0)/reviewSample.length).toFixed(1)+' / 5' : '—';
  const button = (view,label) => '<button type="button" class="mh-btn" data-view="'+view+'">'+label+'</button>';
  const heading = (glyph,label) => '<h3>'+icon(glyph)+escape(label)+'</h3>';
  const kpi = (glyph,label,display,detail,target,action='') =>
    '<button class="mh-card mh-v2-stat" '+(action||'data-view="'+target+'"')+'>'+icon(glyph)+'<span><span class="mh-v2-label">'+label+'</span><strong>'+display+'</strong><small>'+detail+'</small></span></button>';
  const row = (glyph,label,detail,action) => '<div class="mh-v2-row">'+icon(glyph)+'<div><strong>'+label+'</strong><small>'+detail+'</small></div>'+action+'</div>';
  const googleStatus = status('google');
  const connections = Object.keys(names).map(p=>'<div class="mh-v2-platform">'+logo(p)+'<strong>'+escape(names[p])+'</strong>'+status(p)+'</div>').join('');
  const platformStats = [
    ['facebook','Content views',value('facebook','page_media_view'),'Latest completed day'],
    ['instagram','Accounts reached',value('instagram','reach'),'Latest completed day'],
    ['threads','Views',ready('threads','insights')?.liveRefreshDisabled?ready('threads','insights')?.metrics?.find(m=>m.name==='views')?.value:null,'Saved post snapshot'],
    ['google','Impressions',total(impressions),'Returned daily series']
  ];
  const platformRows = platformStats.filter(([p])=>p!=='google'||gbpEnabled).map(([p,label,count,period])=>
    '<div class="mh-v2-platform">'+logo(p)+'<strong>'+escape(names[p])+'</strong><span><b>'+number(count)+'</b> '+label+'<small>'+period+'</small></span></div>').join('');
  const max = Math.max(1,...impressions.map(([,count])=>count));
  const chart = impressions.length ? '<div class="mh-v2-chart">'+impressions.map(([day,count])=>
    '<div><span>'+day.slice(5)+'</span><meter min="0" max="'+max+'" value="'+count+'" aria-label="Impressions on '+day+'"></meter><strong>'+number(count)+'</strong></div>').join('')+'</div>'
    : '<p class="mh-hint">Google impressions appear when the daily series is available.</p>';
  return '<div class="mh-v2-overview"><div class="mh-v2-kpis">'
    +kpi('notebook-pen','Drafts',draftsLoaded?number(drafts):'—','Open saved drafts','', 'data-open-drafts="draft"')
    +kpi('eye','Facebook views',number(value('facebook','page_media_view')),'Latest completed day','analytics')
    +kpi('users','Instagram reach',number(value('instagram','reach')),'Latest completed day','analytics')
    +kpi('star','Google rating',rating,reviewSample.length?'Latest '+reviewSample.length+' reviews · sample':'Latest review sample unavailable','comments','data-action="reviews"')
    +'</div><div class="mh-v2-pair"><section class="mh-card">'+heading('clock','Perlu Tindakan')
    +row('star','Google reviews',reviewSample.length?reviewSample.length+' recent ratings loaded':'Open the reviews inbox', '<button class="mh-btn" data-action="reviews">Lihat</button>')
    +row('message-circle','Social comments','Review recent comments', '<button class="mh-btn" data-action="comments">Lihat</button>')
    +row('clipboard-list','Drafts needing attention',draftsLoaded?number(attention)+' drafts aged 3+ days':'Draft status unavailable', '<button class="mh-btn" data-open-drafts="draft">Sambung</button>')
    +'</section><section class="mh-card"><div class="mh-v2-card-top"><h3>'+logo('google')+'Google Business Profile</h3>'+googleStatus+'</div>'
    +'<p class="mh-hint">'+escape(ready('google','connection')?.profile?.name||'Business profile details')+'</p><div class="mh-v2-google">'
    +[['Impressions',impressions],...Object.entries(googleLabels).map(([key,label])=>[label,dailyTotals(metrics,[key])])].map(([label,series])=>'<div><strong>'+number(total(series))+'</strong><small>'+label+'</small></div>').join('')
    +'</div><div class="mh-v2-card-foot">'+button('analytics','View analytics')+'</div></section></div>'
    +'<div class="mh-v2-pair"><section class="mh-card">'+heading('trending-up','Platform performance')+platformRows+'</section><section class="mh-card">'+heading('list','Recent content')
    +(posts.length?posts.slice(0,2).map(postRow).join(''):'<p class="mh-hint">Published posts appear when the platforms return them.</p>')
    +'<div class="mh-v2-card-foot">'+button('calendar','View content')+'</div></section></div>'
    +'<div class="mh-v2-pair mh-v2-pair-wide"><section class="mh-card">'+heading('chart-no-axes-combined','Google impressions by day')+chart+'</section><section class="mh-card">'+heading('link','Platform connections')+connections
    +'<div class="mh-v2-card-foot">'+button('connections','Manage connections')+'</div></section></div>'
    +'<section class="mh-card mh-v2-counts">'+heading('calendar-days','Content status')+counts+'</section></div>';
}
