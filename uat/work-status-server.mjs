import http from 'node:http';
import { readFile } from 'node:fs/promises';

const origin = 'http://127.0.0.1:8895';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
const rows = new Map();
for (const [id, name, deposit, status, offset] of [
  ['sample-old', 'UAT Legacy Customer', 50, 'Pending', null],
  ['sample-new', 'UAT Pending Customer', 60, 'Pending', 60_000],
  ['sample-waived', 'UAT Waived Customer', 50, 'Booking', 120_000],
  ['sample-cancelled', 'UAT Cancelled Customer', 50, 'Cancelled', 180_000]
]) {
  rows.set('bookings/' + id, {
    id, name, car: 'Test Vehicle', plate: 'UAT 123', phone: '60000000000',
    date: today, time: '10:30', service: 'UAT service', price: 150,
    deposit, depositWaived: id === 'sample-waived', status, cloudRevision: 1,
    ...(offset === null ? {} : { createdAt: new Date(Date.now() - offset).toISOString() })
  });
}
for(const [id,name,phone,plate] of [
  ['smart-owner-a','UAT Ahmad','60123456789','VXX 1234'],
  ['smart-owner-b','UAT Badrul','60198765432','VXX 1234']
])rows.set('bookings/'+id,{id,customerId:id,name,phone,plate,car:'Bezza',date:today,time:'09:30 AM',service:'UAT service',price:150,deposit:50,status:'Cancelled',createdAt:new Date().toISOString(),cloudRevision:1});

const stamp=offset=>new Date(Date.now()-offset*3600000).toISOString();
for(const [id,name,status,paid,milestones] of [
 ['status-active','UAT ACTIVE WORK','In Progress',50,{arrivedAt:stamp(3)}],
 ['status-ready','UAT READY WORK','In Progress',50,{arrivedAt:stamp(4),pickupReadyAt:stamp(2)}],
 ['status-completed','UAT COMPLETED WORK','Completed',150,{arrivedAt:stamp(5),pickupReadyAt:stamp(3),completedAt:stamp(1),profitSchemaVersion:1}],
 ['status-confirmed','UAT CONFIRMED WORK','Booking',50,{}],
 ['status-pending','UAT PENDING WORK','Pending',0,{}]
]){
 rows.set('bookings/'+id,{id,customerId:'uat-'+id,name,phone:'60000000000',car:'Test Car',plate:'UAT 1234',date:today,time:'9:30 AM',service:'UAT cleaning',price:150,deposit:50,totalPaid:paid,paymentStatus:paid>=150?'Sudah Bayar':paid?'Terima Deposit':'Belum Bayar',status,cloudRevision:1,createdAt:stamp(6),...milestones});
 if(paid)rows.set('payments/payment-'+id,{id:'payment-'+id,jobId:id,customerId:'uat-'+id,amount:paid,date:today,method:'Cash',source:'synthetic-uat-seed',cloudRevision:1});
}

const approvedCollections = /^(bookings|payments|expenses|stock|closures|config)(\/[\w:-]+)?$/;
const mime = { json: 'application/json', css: 'text/css; charset=utf-8', mjs: 'text/javascript; charset=utf-8', html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', ico: 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  const send = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(value));
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "connect-src 'self'; worker-src 'none'; form-action 'self'; frame-ancestors 'none'");
  if (req.headers.host !== '127.0.0.1:8895' || (req.headers.origin && req.headers.origin !== origin)) return send(403, {});
  const url = new URL(req.url, origin);
  try {

    if(url.pathname.startsWith('/marketing-api/api/marketing/')){
      if(req.method!=='GET')return send(405,{error:'Read-only date UAT'});
      const key=url.pathname.split('/').slice(-2),platform=key[0],resource=key[1],now=new Date().toISOString();
      if(resource==='drafts')return send(200,{drafts:[{id:'date-uat-draft',version:1,status:'planned',updatedAt:now,content:{caption:'SYNTHETIC date display check',overrides:{},platforms:['facebook'],plannedAt:now}}]});
      if(resource==='publications')return send(200,{publications:[]});
      const common={platform,fetchedAt:now};
      if(resource==='connection')return send(200,{...common,status:'connected',profile:{name:'UAT '+platform,username:'uat_only'},token:{isValid:true,expiresAt:new Date(Date.now()+30*86400000).toISOString()}});
      if(resource==='posts')return send(200,{...common,items:[{id:'date-uat-post',platform,text:'SYNTHETIC date display check',publishedAt:now,url:'https://example.invalid/uat'}]});
      if(resource==='comments')return send(200,{...common,items:[{id:'date-uat-comment',author:'UAT commenter',text:'SYNTHETIC comment',publishedAt:now}]});
      if(resource==='reviews')return send(200,{...common,items:[{name:'uat-review',reviewer:{displayName:'UAT reviewer'},comment:'SYNTHETIC review',starRating:5,createTime:now}],hasMore:false});
      if(resource==='keywords')return send(200,{...common,month:today.slice(0,7),items:[],hasMore:false});
      if(resource==='insights'&&platform==='threads')return send(200,{...common,availability:'unavailable',liveRefreshDisabled:true});
      if(resource==='insights'&&platform==='google'){
        const keys=['DESKTOP_MAPS','DESKTOP_SEARCH','MOBILE_MAPS','MOBILE_SEARCH'].map(k=>'BUSINESS_IMPRESSIONS_'+k).concat(['WEBSITE_CLICKS','BUSINESS_DIRECTION_REQUESTS','CALL_CLICKS']);
        return send(200,{...common,metrics:keys.map(name=>({name,series:[{date:{year:Number(today.slice(0,4)),month:Number(today.slice(5,7)),day:Number(today.slice(8))},value:'1'}]}))});
      }
      if(resource==='insights')return send(200,{...common,metrics:[{name:platform==='facebook'?'page_media_view':'reach',series:[{at:new Date(Date.now()-86400000).toISOString(),value:0}]}]});
      return send(404,{});
    }
    if (url.pathname === '/fixture') {
      const key = url.searchParams.get('key');
      if (!key || !approvedCollections.test(key)) return send(400, {});
      if (req.method === 'GET') {
        if (key.includes('/')) return send(200, rows.get(key) || null);
        return send(200, [...rows].filter(([path]) => path.startsWith(key + '/')).map(([path, data]) => ({ id: path.split('/')[1], data })));
      }
      if (req.method !== 'PUT' || !key.includes('/')) return send(405, {});
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 65536) return send(413, {});
      }
      const { data, expected } = JSON.parse(raw);
      if (expected != null && Number(rows.get(key)?.cloudRevision || 0) !== expected) return send(409, {});
      rows.set(key, data);
      return send(200, { saved: true });
    }
    if (req.method !== 'GET') return send(405, {});
    if (url.pathname === '/') {
      let html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
      const start = html.indexOf('  <!-- Firebase (loaded');
      const end = html.indexOf('  <style>', start);
      if (start < 0 || end < 0) throw new Error('Firebase bootstrap markers missing');
      html = html.slice(0, start) + '  <script src="/firebase-fixture.js"></script>\n' + html.slice(end);
      html = html.replace('<body>', '<body><p style="position:relative;z-index:1;background:#fff4d5;color:#523000;text-align:center;padding:6px">WORK STATUS UAT — TEST ENVIRONMENT · synthetic records only</p>');
      res.writeHead(200, { 'Content-Type': mime.html });
      return res.end(html);
    }
    const path = url.pathname === '/firebase-fixture.js' ? 'firebase-fixture.js' : /^\/(smart-paste-booking\.(js|css)|smart-paste-parser\.mjs|booking-normalization\.js|booking-lifecycle\.js|date-format\.js|booking-status-menu\.js)$/.test(url.pathname) ? '..' + url.pathname :
      /^\/(?:vendor|icons|marketing(?:\/media)?)\/[\w.-]+$/.test(url.pathname) ? '..' + url.pathname : null;
    if (!path) return send(404, {});
    const body = await readFile(new URL(path, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime[path.split('.').at(-1)] || 'application/octet-stream' });
    res.end(url.pathname === '/firebase-fixture.js' ? body.toString().replaceAll('8794','8895').replace("email: 'fixture@invalid.example'", "email: 'fixture@invalid.example', getIdToken: async () => 'uat-only-not-a-real-token'").replace("callback => addEventListener('DOMContentLoaded', () => callback(fixtureUser), { once: true })", "callback => { if(document.readyState==='loading')addEventListener('DOMContentLoaded',()=>callback(fixtureUser),{once:true}); else queueMicrotask(()=>callback(fixtureUser)); return ()=>{}; }") : body);
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) send(500, {});
    else res.end();
  }
});
server.listen(8895, '127.0.0.1', () => console.log('Booking UAT: ' + origin));
