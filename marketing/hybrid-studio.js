import {createHandoff,nativeShareCheck} from './hybrid-sharing.js';
import {plannedLocal,plannedUtc,draftLimits} from './drafts.js';
import {readFileSlice} from './media/mp4-inspect.js';
import {optimizePhoto} from './media/media-core.js';
const names={facebook:'Facebook',instagram:'Instagram',threads:'Threads'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createHybridStudio({root,auth,getDraft,getCaption,getPlatform,getPlatforms,quick=false,enablePlatform,ensureSaved,reloadDraft,publications}){
 const slots=new Map();let optimizing=false,dialog=null,confirmationBusy=false,mediaMessage='';
 let quickPlatform='facebook',fallback=null,afterShare=null;
 const slot=()=>slots.get(getDraft().id),busy=()=>handoff.state().busy||optimizing;
 const context=(platform=quick?quickPlatform:getPlatform())=>({platform,caption:getCaption(platform),selection:slot()?.selection||'',file:slot()?.active,readable:slot()?.readable,consent:slot()?.consent});
 const handoff=createHandoff({api:navigator,onChange:()=>actions()});
 function textState(message){const el=root.querySelector('#mh-hybrid-message');if(el)el.textContent=message;}
 function actions(){if(quick){quickActions();return;}const state=handoff.state(),m=slot(),p=getPlatform(),caption=getCaption(p),compatibility=nativeShareCheck(context(),navigator),valid=compatibility.ok&&getPlatforms().includes(p)&&Array.from(caption).length<=draftLimits[p];const host=root.querySelector('#mh-hybrid-actions');if(host)host.innerHTML='<button class="mh-btn primary" data-hybrid-share '+(!valid||busy()?'disabled':'')+'>'+ (p==='facebook'?'Share media & caption':'Copy Caption & Share')+'</button>'+(state.needsGesture?'<button class="mh-btn primary" data-hybrid-fresh '+(!valid||busy()?'disabled':'')+'>Share now</button>':'');textState([mediaMessage,state.message,compatibility.reason,Array.from(caption).length>draftLimits[p]?'Caption exceeds the selected platform limit.':'',!getPlatforms().includes(p)?'Select this destination before sharing.':''].filter(Boolean).join(' '));root.querySelectorAll('[data-hybrid-file],[data-hybrid-consent],[data-hybrid-optimized],[data-hybrid-optimize]').forEach(e=>e.disabled=busy());}
 function status(){const host=root.querySelector('#mh-hybrid-status');if(!host)return;const state=publications.state();host.innerHTML=(state.error?'<p class="mh-error" role="alert">'+esc(state.error)+' <button class="mh-btn" data-hybrid-refresh>Refresh status</button></p>':'')+getPlatforms().map(p=>{const r=state.list.find(r=>r.draftId===getDraft().id&&r.platform===p),published=r?.status==='published';return '<div class="mh-hybrid-destination"><span><strong>'+names[p]+'</strong><small>'+(!state.loaded?'Status not loaded':published?'Published — owner reported · '+esc(new Intl.DateTimeFormat('en-MY',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(r.publishedAt))):'Not confirmed published')+'</small></span><button class="mh-btn" data-hybrid-confirm="'+p+'" '+(!auth.currentUser||state.saving||confirmationBusy?'disabled':'')+'>'+ (published?'Correct confirmation':'Mark as published…')+'</button></div>';}).join('');}
 function attach(){handoff.invalidate(context());if(quick){attachQuick();return;}const host=root.querySelector('#mh-hybrid');if(!host)return;const m=slot();host.innerHTML='<h3>Media selection <small>(optional)</small></h3><p class="mh-hint">Select and preview media first, or leave it empty for a text-only draft. Media stays on your device. Copy captions for text-only native publishing; sharing never confirms publication.</p><label>Original photo or video<input type="file" accept="image/*,video/*" data-hybrid-file></label><label>Marketing consent<select data-hybrid-consent><option value="">Select permission basis</option><option value="customer_permission" '+(m?.consent==='customer_permission'?'selected':'')+'>Customer permission obtained</option><option value="business_owned" '+(m?.consent==='business_owned'?'selected':'')+'>Business-owned media</option></select></label>'+(m?'<p class="mh-hint">'+esc(m.source.name)+' · '+(m.source.size/1e6).toFixed(2)+' MB · '+(m.optimized&&m.active!==m.source?'Optimized photo selected explicitly':'Original selected; no compression')+' · '+(m.readable?'Readable':'File check pending or access lost — reselect original')+'</p><div class="mh-hybrid-media">'+(m.source.type.startsWith('image/')?'<img alt="Selected media preview" src="'+esc(m.url)+'">':'<video controls playsinline preload="metadata" src="'+esc(m.url)+'"></video>')+'</div>'+(m.source.type.startsWith('image/')?'<button class="mh-btn" data-hybrid-optimize>Create optional optimized photo</button>'+(m.optimized?'<label><input type="checkbox" data-hybrid-optimized '+(m.active!==m.source?'checked':'')+'>Use optimized whole-frame photo ('+(m.optimized.size/1e6).toFixed(2)+' MB); original retained</label>':''):''):'<p class="mh-hint">Select once to reuse this original across platform handoffs in this open Studio. Reselect after a reload.</p>')+'<p id="mh-hybrid-message" role="status" aria-live="polite"></p>';const consent=host.querySelector('[data-hybrid-consent]').closest('label');host.insertBefore(consent,host.querySelector('#mh-hybrid-message'));host.querySelectorAll('button').forEach(b=>b.type='button');status();actions();}
 async function check(m){const selection=m.selection;try{if(m.active.size<=0)throw Error();await readFileSlice(m.active,0,Math.min(16,m.active.size));if(m.selection===selection)m.readable=true;}catch{m.readable=false;}if(slot()===m){attach();if(!m.readable)textState('File access unavailable. Reselect the original; your draft and confirmation history are retained.');}}
 function quickActions(){
  const m=slot(),state=handoff.state();
  for(const b of root.querySelectorAll('[data-hybrid-share]')){
   const p=b.dataset.hybridShare;
   b.disabled=busy();
   b.classList.toggle('has-caption-error',Array.from(getCaption(p)).length>draftLimits[p]);
  }
  for(const input of root.querySelectorAll('[data-hybrid-file],[data-hybrid-consent],[data-hybrid-optimized],[data-hybrid-optimize],[data-hybrid-remove]'))input.disabled=busy();
  const confirmHost=root.querySelector('#mh-quick-confirm');
  if(confirmHost){
   const p=afterShare?.id===getDraft().id?afterShare.platform:null;
   confirmHost.hidden=!p||!auth.currentUser;
   confirmHost.innerHTML=p?'<button type="button" class="mh-btn" data-hybrid-confirm="'+p+'">Rekod penerbitan '+names[p]+'…</button>':'';
  }
  const region=root.querySelector('#mh-quick-fallback');
  if(region&&state.needsGesture&&!fallback){
   region.hidden=false;
   if(!region.querySelector('[data-hybrid-fresh]'))region.innerHTML='<button type="button" class="mh-btn primary" data-hybrid-fresh="'+quickPlatform+'">Kongsi sekarang</button>';
  }else if(region&&!fallback){region.hidden=true;region.replaceChildren();}
  if(mediaMessage)textState(mediaMessage);
  else if(m&&!m.readable)textState('Fail belum dapat dibaca. Pilih semula jika perlu.');
 }
 function attachQuick(){
  const m=slot(),host=root.querySelector('#mh-hybrid'),consentHost=root.querySelector('#mh-quick-consent');
  if(!host||!consentHost)return;
  const image=m?.source.type.startsWith('image/');
  host.innerHTML=(m?'<figure class="mh-quick-original">'+(image?'<img alt="Pratonton foto pilihan" src="'+esc(m.url)+'">':'<video controls playsinline preload="metadata" src="'+esc(m.url)+'"></video>')+'<figcaption>'+esc(m.source.name)+' · '+(m.source.size/1e6).toFixed(2)+' MB</figcaption></figure>':'')
   +'<label class="mh-quick-pick'+(m?' has-media':'')+'">'+(m?'':'<span class="mh-quick-pick-icon" aria-hidden="true">+</span>')+'<strong>'+ (m?'Tukar media':'Tambah foto atau video')+'</strong>'+(m?'':'<small>Fail asal kekal pada peranti</small>')+'<input type="file" accept="image/*,video/*" data-hybrid-file aria-label="'+(m?'Tukar media':'Tambah foto atau video')+'"></label>'
   ;
  consentHost.innerHTML='<label class="mh-quick-consent"><span>Kebenaran pemasaran'+(m?' · Wajib':'')+'</span><select data-hybrid-consent '+(m?'required':'disabled')+'><option value="">Pilih kebenaran</option><option value="customer_permission" '+(m?.consent==='customer_permission'?'selected':'')+'>Pelanggan beri izin</option><option value="business_owned" '+(m?.consent==='business_owned'?'selected':'')+'>Media milik perniagaan</option></select></label>';
  const options=root.querySelector('#mh-quick-media-options');
  if(options)options.innerHTML=m?'<div class="mh-actions"><button type="button" class="mh-btn" data-hybrid-remove>Buang media</button>'+(image?'<button type="button" class="mh-btn" data-hybrid-optimize>Sediakan foto dioptimumkan</button>':'')+'</div>'+(m.optimized?'<label><input type="checkbox" data-hybrid-optimized '+(m.active!==m.source?'checked':'')+'> Guna versi dioptimumkan · fail asal disimpan pada peranti</label>':''):'';
  if(fallback?.id===getDraft().id)showQuickManual(fallback.platform);else fallback=null;
  status();quickActions();
 }
 function showQuickManual(platform){
  const region=root.querySelector('#mh-quick-fallback');
  if(!region)return;
  fallback={id:getDraft().id,platform};
  region.hidden=false;
  region.innerHTML='<p class="mh-hint">Buka '+names[platform]+', pilih fail asal pada peranti jika ada, kemudian tampal caption.</p><label for="mh-manual-caption">Caption '+names[platform]+'</label><textarea id="mh-manual-caption" readonly>'+esc(getCaption(platform))+'</textarea><button type="button" class="mh-btn" data-hybrid-copy="'+platform+'">Salin caption</button>';
 }
 async function quickClick(button){
  const p=button.dataset.hybridShare||button.dataset.hybridFresh||button.dataset.hybridCopy;
  if(button.hasAttribute('data-hybrid-remove')){
   if(!busy()){release(slot());slots.delete(getDraft().id);fallback=null;mediaMessage='Media dibuang.';attach();}
   return true;
  }
  if(!Object.hasOwn(names,p))return false;
  if(busy())return true;
  if(Array.from(getCaption(p)).length>draftLimits[p]){textState('Caption '+names[p]+' melebihi '+draftLimits[p]+' aksara.');return true;}
  const m=slot();
  if(m&&(!m.readable||!m.consent)){
   textState(!m.readable?'Fail tidak boleh dibaca. Pilih semula fail asal.':'Pilih kebenaran pemasaran sebelum berkongsi.');
   if(m.readable)root.querySelector('[data-hybrid-consent]')?.focus();
   return true;
  }
  if(button.dataset.hybridCopy){
   try{await navigator.clipboard.writeText(getCaption(p));textState('Caption disalin. Tampal dalam '+names[p]+'.');}
   catch{const field=root.querySelector('#mh-manual-caption');field?.focus();field?.select();textState('Salin caption yang dipilih secara manual.');}
   return true;
  }
  const fresh=button.hasAttribute('data-hybrid-fresh');
  if(!fresh){fallback=null;quickPlatform=p;handoff.invalidate(context());}
  mediaMessage='';
  if(!nativeShareCheck(context(p),navigator).ok){
   showQuickManual(p);enablePlatform?.(p);afterShare={id:getDraft().id,platform:p};
   textState('Kongsi secara manual melalui '+names[p]+'.');quickActions();return true;
  }
  enablePlatform?.(p);
  const handedOff=await handoff.run(context(p),fresh);
  const state=handoff.state();
  if(handedOff){
   afterShare={id:getDraft().id,platform:p};
   textState('Selesaikan perkongsian dalam '+names[p]+'. Rekod penerbitan hanya jika sudah diterbitkan.');
  }else if(state.needsGesture)textState('Caption disalin. Ketik Kongsi sekarang.');
  else if(state.message.startsWith('Share cancelled'))textState('Perkongsian dibatalkan.');
  else if(state.message.startsWith('Original file access'))textState('Akses fail terputus. Pilih semula fail asal.');
  else{showQuickManual(p);textState('Perkongsian terus tidak berjaya. Teruskan secara manual.');}
  quickActions();
  return true;
 }

 function release(m){if(m){URL.revokeObjectURL(m.url);}}
 async function select(file,input){if(busy())return;mediaMessage='';const id=getDraft().id,old=slots.get(id);release(old);const m={source:file,active:file,input,selection:crypto.randomUUID(),readable:false,consent:old?.source.name===file.name&&old?.source.size===file.size&&old?.source.lastModified===file.lastModified?old.consent:'',url:URL.createObjectURL(file),optimized:null};slots.set(id,m);await check(m);handoff.invalidate(context());}
 async function confirm(p){if(confirmationBusy||busy())return;confirmationBusy=true;status();try{if(!await ensureSaved())return;await publications.refresh();if(!publications.state().loaded){textState('Load saved publication status before confirming.');return;}const d={...getDraft()},record=publications.state().list.find(r=>r.draftId===d.id&&r.platform===p),published=record?.status==='published';dialog=document.createElement('dialog');dialog.className='mh-hybrid-dialog';dialog.innerHTML='<form><h3>'+names[p]+' · manual confirmation</h3><p>This records your report only. Sharing does not confirm publication. Check that the saved draft matches what you actually posted.</p><label>Record status<select name="status"><option value="published">Published — owner reported</option>'+(published?'<option value="unpublished">Correct to not confirmed published</option>':'')+'</select></label><label>Actual publication time (MYT)<input name="publishedAt" type="datetime-local" value="'+plannedLocal(record?.publishedAt||new Date().toISOString())+'" required></label><label>Post URL (optional)<input name="postUrl" type="url" placeholder="https://…" value="'+esc(record?.postUrl||'')+'"></label><label>Consent basis<select name="consent" required><option value="">Select basis</option><option value="customer_permission">Customer permission obtained</option><option value="business_owned">Business-owned media</option></select></label><label><input name="confirmed" type="checkbox" required>I confirm this reflects the actual '+names[p]+' publication status.</label><p class="mh-error" data-confirm-error role="alert"></p><div class="mh-actions"><button type="button" class="mh-btn" data-confirm-cancel>Cancel</button><button type="button" class="mh-btn" data-confirm-reload>Reload saved draft/status</button><button class="mh-btn primary">Save confirmation</button></div></form>';root.append(dialog);const form=dialog.querySelector('form');form.elements.consent.value=slot()?.consent||record?.consent||'';const close=()=>{dialog?.close();dialog?.remove();dialog=null;};dialog.querySelector('[data-confirm-cancel]').onclick=close;dialog.addEventListener('cancel',()=>{dialog?.remove();dialog=null;});dialog.querySelector('[data-confirm-reload]').onclick=async()=>{if(getDraft().dirty){dialog.querySelector('[data-confirm-error]').textContent='Save or discard your edited draft before reloading.';return;}await reloadDraft();await publications.refresh(true);dialog.querySelector('[data-confirm-error]').textContent='Saved draft/status reloaded. Review and confirm again.';};form.elements.status.onchange=()=>{const correcting=form.elements.status.value==='unpublished';form.elements.publishedAt.required=!correcting;form.elements.publishedAt.disabled=correcting;form.elements.postUrl.disabled=correcting;form.elements.confirmed.checked=false;};form.onsubmit=async e=>{e.preventDefault();if(publications.state().saving||getDraft().id!==d.id)return;const button=form.querySelector('button[type="submit"]')||form.querySelector('button.primary');button.disabled=true;try{const isPublished=form.elements.status.value==='published';const ok=await publications.save(getDraft(),p,{status:isPublished?'published':'unpublished',publishedAt:isPublished?plannedUtc(form.elements.publishedAt.value):null,postUrl:isPublished?form.elements.postUrl.value.trim()||null:null,consent:form.elements.consent.value});if(ok){close();status();textState('Publication status saved — owner reported, not API verified.');}else dialog.querySelector('[data-confirm-error]').textContent=publications.state().error;}catch(e){dialog.querySelector('[data-confirm-error]').textContent=e.message;}finally{button.disabled=false;}};dialog.showModal();}finally{confirmationBusy=false;status();}}
 async function click(button){if(quick&&await quickClick(button))return true;if(button.hasAttribute('data-hybrid-share')||button.hasAttribute('data-hybrid-fresh')){mediaMessage='';await handoff.run(context(),button.hasAttribute('data-hybrid-fresh'));if(slot())await check(slot());return true;}if(button.dataset.hybridConfirm){await confirm(button.dataset.hybridConfirm);return true;}if(button.hasAttribute('data-hybrid-refresh')){await publications.refresh(true);return true;}if(button.hasAttribute('data-hybrid-optimize')){const m=slot();if(!m||busy())return true;optimizing=true;actions();try{const result=await optimizePhoto(m.source,message=>{mediaMessage=message+'…';actions();});m.optimized=new File([result.blob],m.source.name.replace(/\.[^.]+$/,'')+'-optimized.jpg',{type:'image/jpeg'});attach();mediaMessage='Optimized photo prepared. Tick Use optimized photo only after reviewing; original stays selected.';}catch(e){mediaMessage=e.message;}finally{optimizing=false;actions();}return true;}return false;}
 async function change(target){if(target.hasAttribute('data-hybrid-file')){if(target.files[0])await select(target.files[0],target);return true;}const m=slot();if(target.hasAttribute('data-hybrid-consent')){if(m)m.consent=target.value;actions();return true;}if(target.hasAttribute('data-hybrid-optimized')&&m){m.active=target.checked?m.optimized:m.source;m.selection=crypto.randomUUID();release(m);m.url=URL.createObjectURL(m.active);m.readable=false;handoff.invalidate(context());await check(m);return true;}return false;}
 return {attach,status,actions,click,change,captionChanged(){handoff.invalidate(context());const field=root.querySelector('#mh-manual-caption');if(quick&&fallback&&field)field.value=getCaption(fallback.platform);actions();},check(){if(slot()&&!busy())check(slot());},reset(){for(const m of slots.values())release(m);slots.clear();fallback=null;afterShare=null;dialog?.close();dialog?.remove();dialog=null;},busy};
}
