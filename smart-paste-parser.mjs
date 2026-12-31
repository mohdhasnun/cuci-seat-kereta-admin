// Plain-text only. No network, DOM rendering, storage or inferred prices/payments.
import './booking-normalization.js';
export const normalizeName=globalThis.CSKBookingNormalize.name;
export const normalizePlate=globalThis.CSKBookingNormalize.plate;
export const plateMatchKey=globalThis.CSKBookingNormalize.plateKey;
export const BOOKING_TIME_ZONE='Asia/Kuala_Lumpur';
export const fields = {
  name: 'Nama pelanggan', phone: 'Nombor telefon', car: 'Jenama / model kereta',
  plate: 'No. plat', service: 'Servis', date: 'Tarikh', time: 'Masa',
  deposit: 'Deposit diminta (RM)', price: 'Harga servis (RM)'
};
const aliases = {
  name: ['nama pelanggan','customer name','full name','nama','name','customer'],
  phone: ['no. telefon','no telefon','nombor telefon','phone number','mobile number','contact number','telefon','telephone','phone','mobile','contact','tel','whatsapp','no. hp','no hp'],
  car: ['model kereta','jenama dan model','car model','vehicle model','vehicle','kereta','car'],
  make: ['jenama kereta','vehicle make','car make','jenama','make'], model: ['model'],
  plate: ['no. plate','no plate','no. plat','no plat','no. plet','no plet','nombor plat','registration number','registration plate','plate number','no. pendaftaran','no pendaftaran','registration','reg no','plate','plat'],
  service: ['service description','jenis servis','perkhidmatan','services','service','servis'],
  date: ['appointment date','booking date','tarikh tempahan','tarikh booking','tarikh','date'],
  time: ['appointment time','booking time','masa tempahan','masa','time','jam'],
  deposit: ['required deposit','deposit required','deposit diminta','deposit diperlukan','deposit'],
  price: ['service price','harga servis','jumlah servis','total price','harga','price','total','jumlah'],
  paid: ['deposit received','deposit paid','bayaran diterima','deposit dibayar','payment received','paid','bayaran']
};
const lookup = new Map(Object.entries(aliases).flatMap(([key, names]) => names.map(name => [name,key])));
const labelRE = new RegExp('^\\s*(' + [...lookup.keys()].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|') + ')\\s*[:=：-]\\s*(.*)$','i');
export function plainText(input) {
  const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',bull:'•',colon:':',sol:'/'};
  return String(input).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(all,e)=>{
    if(e[0]!=='#')return entities[e.toLowerCase()] ?? all;
    const n=e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):Number(e.slice(1));
    return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):all;
  }).replace(/\r\n?/g,'\n').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g,'').replace(/[*_~`]/g,'').replace(/^[ \t]*[•>]+[ \t]*/gm,'').trim();
}
export function normalizePhone(value) { return String(value||'').replace(/\D/g,'').replace(/^0060/,'60').replace(/^0/,'60'); }
const months = 'januari january jan|februari february feb|mac march mar|april apr|mei may|jun june|julai july jul|ogos august aug|september sept sep|oktober october oct|november nov|disember december dec'.split('|');
const monthLookup = new Map(months.flatMap((s,i)=>s.split(' ').map(name=>[name,i+1])));
const monthPattern = [...monthLookup.keys()].sort((a,b)=>b.length-a.length).join('|');
function validDate(year,month,day) {
  const d=new Date(Date.UTC(+year,+month-1,+day));
  return +year>=1900&&+year<=2199&&d.getUTCFullYear()===+year&&d.getUTCMonth()===+month-1&&d.getUTCDate()===+day ? `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}` : '';
}
function dates(text) {
  const found=[], add=(m,y,month,day)=>found.push({raw:m[0],index:m.index,value:validDate(y,month,day)});
  for(const m of text.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g))add(m,m[1],m[2],m[3]);
  for(const m of text.matchAll(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})\b/g))add(m,m[3],m[2],m[1]);
  for(const m of text.matchAll(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+('+monthPattern+')[,]?\\s+(\\d{4})\\b','gi')))add(m,m[3],monthLookup.get(m[2].toLowerCase()),m[1]);
  for(const m of text.matchAll(new RegExp('\\b('+monthPattern+')\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+(\\d{4})\\b','gi')))add(m,m[3],monthLookup.get(m[1].toLowerCase()),m[2]);
  return found;
}
const weekdays=['ahad sunday sun','isnin monday mon','selasa tuesday tues tue','rabu wednesday wed','khamis thursday thurs thu','jumaat jumat friday fri','sabtu saturday sat'];
const weekdayLookup=new Map(weekdays.flatMap((row,index)=>row.split(' ').map(word=>[word,index])));
function weekdayConflict(text,ds) {
  const formatter=new Intl.DateTimeFormat('en-US',{timeZone:BOOKING_TIME_ZONE,weekday:'long'});
  for(const match of text.matchAll(new RegExp('\\b('+[...weekdayLookup.keys()].sort((a,b)=>b.length-a.length).join('|')+')\\b','gi'))){
    for(const date of ds){
      if(!date.value)continue;
      const end=date.index+date.raw.length, wordEnd=match.index+match[0].length;
      const gap=match.index>=end?text.slice(end,match.index):wordEnd<=date.index?text.slice(wordEnd,date.index):null;
      // Only a weekday directly accompanying a date, not unrelated business hours.
      if(gap===null||gap.length>24||!/^\s*[(),.\-\s]*(?:hari\s*)?$/i.test(gap))continue;
      const actual=weekdayLookup.get(formatter.format(new Date(date.value+'T12:00:00+08:00')).toLowerCase());
      if(actual!==weekdayLookup.get(match[0].toLowerCase()))return true;
    }
  }
  return false;
}
function times(text, labelled=false) {
  const pattern=/(?:\b(?:jam|pukul|at)\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|pagi|tengah\s*hari|petang|malam|(?:in\s+the\s+)?(?:morning|afternoon|evening)|(?:at\s+)?night|hrs?|hours?)\b|\b(\d{1,2})[:.](\d{2})\b/gi;
  const result=[];
  for(const m of text.matchAll(pattern)){
    // A full numeric date is not a time (e.g. 17.01.2027).
    if(/[/.\-]\d/.test(text.slice(m.index+m[0].length,m.index+m[0].length+3))||/\d[/.\-]$/.test(text.slice(Math.max(0,m.index-3),m.index)))continue;
    let h=Number(m[1]??m[4]),min=Number(m[2]??m[5]??0),period=(m[3]||'').toLowerCase().replace(/[.\s]/g,'');
    period=({morning:'am',inthemorning:'am',afternoon:'pm',intheafternoon:'pm',evening:'pm',intheevening:'pm',night:'malam',atnight:'malam'})[period]||period;
    if(!m[3]&&!labelled&&!/\b(?:jam|pukul|at)\s*$/i.test(text.slice(Math.max(0,m.index-8),m.index)))continue;
    let issue='';
    if(period&&!/^h/.test(period)){
      if(h<1||h>12)issue='Masa tidak sah.';
      else if(period==='malam'&&h===12)h=0;
      else if(period==='malam'&&h<6)issue='Sahkan masa awal pagi atau malam menggunakan AM/PM.';
      else h=h%12+(/^(pm|petang|malam|tengahhari)$/.test(period)?12:0);
    } else if(h<=12&&!/^h/.test(period)&&!String(m[1]??m[4]).startsWith('0')) issue='Sahkan pagi atau petang; gunakan format 24 jam atau AM/PM.';
    if(h>23||min>59)issue='Masa tidak sah.';
    result.push({value:issue?'':`${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')}`,raw:m[0],issue});
  }
  return result;
}
function money(text) {
  const tokens=[...text.matchAll(/(?:RM\s*)?([+-]?\d[\d,]*(?:\.\d+)?)/gi)].map(m=>m[1]);
  if(tokens.some(t=>!/^\+?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(t)))return [];
  return tokens.map(t=>String(Number(t.replace(/,/g,''))));
}
export function parseBooking(input) {
  const text=plainText(String(input).slice(0,20000)), raw={}, issues={}, values={};
  const warn=(key,message)=>{(issues[key]??=[]).push(message);};
  let active=null,ignoredBlock=false;
  const lines=text.split('\n'),ignoredLines=new Set();
  for(const [index,line] of lines.entries()){
    // Decorations are ignored for label/heading recognition only, never for values.
    const labelLine=line.replace(/^[^\p{L}\p{N}]+/u,'').trim();
    const match=labelLine.match(labelRE);
    if(match){ignoredBlock=false;active=lookup.get(match[1].toLowerCase());(raw[active]??=[]).push(match[2].trim());continue;}
    if(/^(?:(?:maklumat|butiran)\s+(?:pelanggan|customer|kenderaan|kereta|tempahan|booking|servis|bayaran)|(?:customer|vehicle|booking|appointment|payment)\s+(?:details|information)|servis|services|(?:tarikh|harga)\s*(?:&|dan|and|\/)\s*(?:masa|deposit)|jadual\s+tempahan|janji\s+temu|CSK\s+(?:official\s+)?booking\s+template\b.*)\s*[:：]?$/i.test(labelLine)){active=null;ignoredBlock=false;continue;}
    if(!line.trim()){active=null;ignoredBlock=false;continue;}
    // Unknown colon/equal-delimited fields are boundaries, not multiline values.
    // Exclude their values from global date/time/amount extraction as well.
    if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(labelLine)&&/^[\p{L}][\p{L} .()\/&-]{0,59}\s*[:=：]/u.test(labelLine)){
      if(active)warn(['make','model'].includes(active)?'car':active,'Label tidak dikenali diabaikan. Semak nilai yang diekstrak.');
      active=null;ignoredBlock=true;ignoredLines.add(index);continue;
    }
    if(ignoredBlock){ignoredLines.add(index);continue;}
    if(/^(deposit\b|baik\b|booking\b|thank|terima kasih|nota\b)/i.test(line)){active=null;continue;}
    if(active&&(active==='service'||active==='car'||!raw[active].at(-1)))raw[active][raw[active].length-1]+=(raw[active].at(-1)?'\n':'')+line.trim();
  }
  const recognizedText=lines.filter((_,index)=>!ignoredLines.has(index)).join('\n');
  for(const key of ['name','phone','plate','car','service']){
    const list=[...new Set((raw[key]||[]).map(v=>key==='name'?normalizeName(v):key==='plate'?normalizePlate(v):v).filter(Boolean))];
    values[key]=list.length===1?list[0]:'';
    if(list.length>1)warn(key,'Beberapa nilai ditemui: '+list.join(' / ')+'. Pilih dan isi nilai yang betul.');
  }
  if(!values.car)values.car=[raw.make?.[0],raw.model?.[0]].filter(Boolean).join(' ');
  if(raw.car?.length&&raw.make?.length)warn('car','Jenama dan model berasingan turut ditemui; semak model penuh.');
  if(values.phone){
    const phones=values.phone.split(/\s*(?:\/|;|,|\bor\b|\batau\b)\s*/).filter(Boolean);
    values.phone=phones.length===1?normalizePhone(phones[0]):'';
    if(phones.length>1||!/^60\d{8,10}$/.test(values.phone))warn('phone','Semak nombor Malaysia; beberapa nombor atau format tidak sah.');
  }
  values.plate=normalizePlate(values.plate);
  const ds=dates(recognizedText), uniqueDates=[...new Set(ds.map(d=>d.value).filter(Boolean))];
  values.date=uniqueDates.length===1?uniqueDates[0]:'';
  if(ds.some(d=>/^(\d{1,2})[/.\-](\d{1,2})[/.\-]\d{4}$/.test(d.raw)&&Number(d.raw.split(/[/.\-]/)[0])<=12&&Number(d.raw.split(/[/.\-]/)[1])<=12&&Number(d.raw.split(/[/.\-]/)[0])!==Number(d.raw.split(/[/.\-]/)[1])))warn('date','Format angka ditafsir hari/bulan/tahun (Malaysia). Sahkan susunan hari dan bulan.');
  if(ds.some(d=>!d.value)||uniqueDates.length>1)warn('date','Tarikh tidak sah atau beberapa tarikh ditemui. Sahkan tarikh janji temu.');
  if(weekdayConflict(recognizedText,ds))warn('date','Hari tidak sepadan dengan tarikh. Sahkan tarikh atau hari yang betul sebelum isi borang.');
  if(!ds.length&&/\b(esok|tomorrow|today|hari ini|\d{1,2}[/.\-]\d{1,2})\b/i.test(raw.date?.join(' ')||recognizedText))warn('date','Tarikh tidak lengkap / relatif. Isi tarikh penuh termasuk tahun.');
  const ts=[...times(recognizedText),...(raw.time?times(raw.time.join('\n'),true):[])], uniqueTimes=[...new Set(ts.map(t=>t.value).filter(Boolean))];
  values.time=uniqueTimes.length===1?uniqueTimes[0]:'';
  if(uniqueTimes.length>1)warn('time','Beberapa masa ditemui. Pilih satu masa janji temu.');
  for(const t of ts)if(t.issue)warn('time',t.issue);
  for(const key of ['deposit','price']){
    let chunks=raw[key]||[];
    if(key==='deposit'&&!chunks.length)chunks=[...recognizedText.matchAll(/\b(?:required\s+)?deposit\s+(?:(?:sebanyak|required|diminta|diperlukan)\s+)?RM\s*[-+\d,.]+[^\n]*/gi)].map(m=>m[0]);
    if(key==='price'&&!chunks.length)chunks=[...recognizedText.matchAll(/\b(?:harga(?:\s+servis)?|(?:service\s+|total\s+)?price)\s+RM\s*[-+\d,.]+[^\n]*/gi)].map(m=>m[0]);
    const amounts=[...new Set(chunks.filter(s=>!/(?:paid|received|diterima|dibayar|sudah bayar|telah bayar)/i.test(s)).flatMap(money))];
    values[key]=amounts.length===1?amounts[0]:'';
    if(chunks.length&&!amounts.length)warn(key,'Jumlah tidak sah atau merujuk bayaran diterima. Isi jumlah diminta secara manual.');
    if(amounts.length>1)warn(key,'Beberapa jumlah ditemui. Sahkan jumlah yang diminta, bukan bayaran.');
  }
  if(raw.paid||/\b(?:deposit|payment|bayaran)\b[^\n]*(?:paid|received|diterima|dibayar|sudah bayar|telah bayar)/i.test(recognizedText))warn('payment','Teks menyebut bayaran. Tiada bayaran diimport; rekod wang diterima secara berasingan selepas semakan.');
  for(const key of Object.keys(fields))if(!values[key])warn(key,'Tidak ditemui — isi atau semak dalam borang.');
  if(values.deposit&&values.price&&+values.deposit>+values.price)warn('deposit','Deposit melebihi harga servis. Semak jumlah.');
  return {values,issues};
}
export function matchCustomers(values, records) {
  const phone=normalizePhone(values.phone),plate=plateMatchKey(values.plate);
  const found=new Map();
  for(const record of records){
    const phoneMatch=!!phone&&normalizePhone(record.phone)===phone;
    const plateMatch=!!plate&&[record.plate,...(record.plates||[])].some(p=>plateMatchKey(p)===plate);
    if(!phoneMatch&&!plateMatch)continue;
    const id=String(record.customerId||record.id||normalizePhone(record.phone));
    const prior=found.get(id);
    found.set(id,{...record,id,phoneMatch:phoneMatch||prior?.phoneMatch,plateMatch:plateMatch||prior?.plateMatch});
  }
  return [...found.values()];
}
