import http from 'node:http';
import { readFile } from 'node:fs/promises';

const origin = 'http://127.0.0.1:8898';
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
const approvedCollections = /^(bookings|payments|expenses|stock|closures|config)(\/[\w:-]+)?$/;
const mime = { css: 'text/css; charset=utf-8', mjs: 'text/javascript; charset=utf-8', html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', ico: 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  const send = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(value));
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "connect-src 'self'; worker-src 'none'; form-action 'self'; frame-ancestors 'none'");
  if (req.headers.host !== '127.0.0.1:8898' || (req.headers.origin && req.headers.origin !== origin)) return send(403, {});
  const url = new URL(req.url, origin);
  try {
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
      html = html.replace('<body>', '<body><p style="position:relative;z-index:1;background:#fff4d5;color:#523000;text-align:center;padding:6px">SMART PASTE UAT — TEST ENVIRONMENT · synthetic records only</p>');
      res.writeHead(200, { 'Content-Type': mime.html });
      return res.end(html);
    }
    const path = url.pathname === '/firebase-fixture.js' ? 'firebase-fixture.js' : /^\/(smart-paste-booking\.(js|css)|smart-paste-parser\.mjs|booking-normalization\.js|booking-status-menu\.js)$/.test(url.pathname) ? '..' + url.pathname :
      /^\/(vendor|icons)\/[\w.-]+$/.test(url.pathname) ? '..' + url.pathname : null;
    if (!path) return send(404, {});
    const body = await readFile(new URL(path, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime[path.split('.').at(-1)] || 'application/octet-stream' });
    res.end(url.pathname === '/firebase-fixture.js' ? body.toString().replaceAll('8794','8898') : body);
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) send(500, {});
    else res.end();
  }
});
server.listen(8898, '127.0.0.1', () => console.log('Booking UAT: ' + origin));
