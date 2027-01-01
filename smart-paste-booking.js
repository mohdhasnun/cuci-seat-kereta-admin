import {fields,parseBooking,normalizeName,normalizePhone,normalizePlate,matchCustomers} from './smart-paste-parser.mjs?v=smart-paste-plate-hotfix-v1.0.0';
const root=document.getElementById('smart-paste-booking');
const panel=root.querySelector('[data-paste-panel]'),raw=root.querySelector('textarea'),review=root.querySelector('[data-paste-review]');
const note=root.querySelector('[data-paste-note]');
const source=root.querySelector('[data-paste-source]'),edit=root.querySelector('[data-paste-edit]');
const bookingForm=document.querySelector('#add-booking form'),open=root.querySelector('[data-paste-open]');
// Move the existing trigger, retaining its handler and eligibility state.
const mobileLayout=matchMedia('(max-width:650px)'),top=open.parentElement;
const dock=document.querySelector('#add-booking .booking-form-actions');
const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
const path=document.createElementNS('http://www.w3.org/2000/svg','path'); path.setAttribute('d','M9 5H6v15h11v-4M9 3h6v4H9zM17 10l4 4-4 4M12 14h9'); path.setAttribute('fill','none'); path.setAttribute('stroke','currentColor'); path.setAttribute('stroke-width','1.8'); icon.append(path);
open.prepend(icon);
function positionTrigger(){
  if(mobileLayout.matches)dock.prepend(open);else top.append(open);
  root.classList.toggle('smart-paste-mobile',mobileLayout.matches);
}
mobileLayout.addEventListener('change',positionTrigger);positionTrigger();
new MutationObserver(()=>{const hide=!panel.hidden||root.hidden;if(open.hidden!==hide)open.hidden=hide;}).observe(root,{attributes:true,subtree:true,attributeFilter:['hidden']});
let parsed=null, matching=[], selected=null;
const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const inputFor=key=>root.querySelector('[data-field="'+key+'"]');
const values=()=>Object.fromEntries(Object.keys(fields).map(key=>[key,key==='name'?normalizeName(inputFor(key).value):key==='plate'?normalizePlate(inputFor(key).value):inputFor(key).value.trim()]));
function sourceOpen(visible){source.hidden=!visible;edit.setAttribute('aria-expanded',String(visible));}
function reset(){raw.value='';review.replaceChildren();review.hidden=true;panel.hidden=true;parsed=null;selected=null;note.textContent='';sourceOpen(true);edit.hidden=true;open.hidden=false;bookingForm.hidden=false;open.setAttribute('aria-expanded','false');}
function matchesChanged(){
  const adapter=window.CSKBookingPasteAdapter, data=values();
  matching=matchCustomers(data,adapter.records());
  const box=root.querySelector('[data-customer-choice]');box.replaceChildren();selected=null;
  if(adapter.loading()){box.append(node('p','Rekod pelanggan sedang dimuatkan. Tunggu sync sebelum menggunakan nilai.'));return;}
  if(!matching.length){box.append(node('p','Tiada padanan telefon atau plat. Pelanggan baharu hanya dicipta apabila booking disimpan.'));return;}
  box.append(node('strong',matching.length>1?'Beberapa rekod sepadan — pilih pelanggan yang betul.':'Rekod sedia ada ditemui — sahkan pelanggan.'));
  for(const item of matching){
    const label=node('label'),radio=node('input');radio.type='radio';radio.name='smart-paste-customer';radio.value=item.id;
    label.append(radio,node('span',[item.name,item.phone,item.car,item.plate].filter(Boolean).join(' · ')));box.append(label);
    radio.addEventListener('change',()=>{selected=item.id;});
  }
  if(!matching.some(m=>m.phoneMatch)){
    const label=node('label'),radio=node('input');radio.type='radio';radio.name='smart-paste-customer';
    label.append(radio,node('span','Pelanggan lain / baharu — saya telah semak konflik plat.'));box.append(label);radio.onchange=()=>selected='new';
  }
  box.append(node('p','Jika memilih rekod lama, nama dan telefon mesti sepadan. Betulkan medan semakan dahulu jika perlu.'));
}
function showReview(){
  parsed=parseBooking(raw.value);review.replaceChildren();review.hidden=false;selected=null;
  sourceOpen(false);edit.hidden=false;open.hidden=true;bookingForm.hidden=true;
  const title=node('h3','Semak maklumat booking');review.append(title);
  review.append(node('p','Tarikh & masa mengikut waktu Malaysia (Asia/Kuala_Lumpur).'));
  const grid=node('div');grid.className='smart-paste-grid';
  for(const [key,label] of Object.entries(fields)){
    const wrap=node('div'),caption=node('label',label),input=node(key==='service'?'textarea':'input');
    input.id='smart-paste-'+key;input.dataset.field=key;caption.htmlFor=input.id;
    if(key==='service'){input.rows=2;input.maxLength=2000;}else{
      input.type=key==='date'?'date':key==='time'?'time':['price','deposit'].includes(key)?'number':key==='phone'?'tel':'text';
      if(['price','deposit'].includes(key)){input.min='0';input.step='0.01';input.inputMode='decimal';}input.maxLength=300;
    }
    if(key==='date')input.lang='en-MY';
    input.value=parsed.values[key]||'';wrap.append(caption,input);
    if(parsed.issues[key]){wrap.className='smart-paste-warning';const hint=node('small',parsed.issues[key].join(' '));hint.id=input.id+'-hint';input.setAttribute('aria-describedby',hint.id);wrap.append(hint);}
    input.addEventListener('input',()=>{if(['phone','plate','name'].includes(key))matchesChanged();});
    if(['name','plate'].includes(key))input.addEventListener('blur',()=>{input.value=key==='name'?normalizeName(input.value):normalizePlate(input.value);});
    grid.append(wrap);
  }
  review.append(grid);
  const payment=node('p',parsed.issues.payment?.join(' ')||'Deposit diminta sahaja. Tiada rekod bayaran akan dicipta.');payment.className='smart-paste-safety';review.append(payment);
  const customers=node('fieldset');customers.dataset.customerChoice='';customers.className='smart-paste-customers';review.append(customers);
  review.append(node('p','Sahkan nilai dan amaran sebelum menggantikan medan dalam borang. Booking hanya disimpan apabila anda tekan Simpan booking.'));
  const apply=node('button','Sahkan & isi borang');apply.type='button';apply.className='smart-paste-primary';apply.dataset.pasteApply='';apply.onclick=applyValues;review.append(apply);
  matchesChanged();note.textContent='Semak dan betulkan nilai. Booking belum disimpan.';title.tabIndex=-1;title.focus();
}
function applyValues(){
  const data=values(),adapter=window.CSKBookingPasteAdapter;
  const fail=message=>{note.textContent=message;note.focus();};
  if(!adapter.canUse())return fail('Smart Paste hanya untuk booking baharu, bukan rekod sedia ada.');
  if(adapter.loading())return fail('Tunggu rekod pelanggan selesai sync, kemudian cuba lagi.');
  const fresh=matchCustomers(data,adapter.records());
  if(JSON.stringify(fresh)!==JSON.stringify(matching)){matchesChanged();return fail('Padanan pelanggan berubah. Sahkan padanan terkini dahulu.');}
  if(matching.length&&!selected)return fail('Pilih atau sahkan pelanggan yang sepadan dahulu.');
  const chosen=matching.find(m=>m.id===selected);
  if(chosen&&(normalizePhone(chosen.phone)!==normalizePhone(data.phone)||normalizeName(chosen.name)!==normalizeName(data.name)))return fail('Nama / telefon tidak sepadan dengan pelanggan dipilih. Betulkan medan semakan atau pilih rekod yang betul.');
  if(data.phone&&!/^60\d{8,10}$/.test(normalizePhone(data.phone)))return fail('Nombor telefon Malaysia tidak sah.');
  if(['price','deposit'].some(k=>data[k]!==''&&(!Number.isFinite(+data[k])||+data[k]<0||!/^\d+(?:\.\d{1,2})?$/.test(data[k]))))return fail('Isi jumlah RM yang sah, maksimum 2 tempat perpuluhan.');
  if(data.price&&!data.service)return fail('Isi servis untuk harga yang diberikan; harga tidak akan dipadankan secara tekaan.');
  if(data.price&&data.deposit&&+data.deposit>+data.price)return fail('Deposit diminta melebihi harga servis.');
  const result=adapter.apply({...data,phone:normalizePhone(data.phone),plate:normalizePlate(data.plate)},chosen);
  reset();note.textContent='Borang telah diisi. '+result+' Semak dan tekan Simpan Booking sendiri.';
  document.getElementById('booking-customer-section').scrollIntoView({block:'start',behavior:'smooth'});
}
open.onclick=()=>{panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)raw.focus();};
edit.onclick=()=>{sourceOpen(source.hidden);if(!source.hidden)raw.focus();};
root.querySelector('[data-paste-parse]').onclick=()=>{if(!raw.value.trim()){note.textContent='Tampal mesej WhatsApp dahulu.';raw.focus();return;}showReview();};
root.querySelector('[data-paste-clear]').onclick=reset;
raw.addEventListener('input',()=>{review.hidden=true;parsed=null;selected=null;note.textContent='Mesej diubah. Tekan Auto Isi untuk semak semula.';});
document.addEventListener('booking-paste-reset',reset);
document.addEventListener('booking-paste-mode',()=>{root.hidden=!window.CSKBookingPasteAdapter.canUse();if(root.hidden)reset();});
