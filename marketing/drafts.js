import {matchingPostUrl} from './hybrid-sharing.js';
export const draftPlatforms=['facebook','instagram','threads'];
// Conservative Facebook editorial cap; these are draft limits, not publication approval.
export const draftLimits={facebook:5000,instagram:2200,threads:500};
export function validateDraft(content){
 const errors=[];if(!content.platforms.length)errors.push('Select at least one platform.');
 for(const p of content.platforms){const count=Array.from(content.overrides[p]??content.caption).length;if(count>draftLimits[p])errors.push(p+': '+count+'/'+draftLimits[p]+' characters.');}
 return errors;
}
export function plannedUtc(local){
 if(!local)return null;if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local))throw Error('Enter a valid Malaysia date and time.');
 const d=new Date(local+':00+08:00');if(!Number.isFinite(+d)||plannedLocal(d.toISOString())!==local||Number(local.slice(0,4))<2000||Number(local.slice(0,4))>2100)throw Error('Enter a valid date between 2000 and 2100.');return d.toISOString();
}
export function plannedLocal(utc){return utc?new Date(Date.parse(utc)+8*3600000).toISOString().slice(0,16):'';}
export function calendarRecords(published,drafts,publications=[]){
 const seen=new Set(),records=[];
 for(const p of published){const key=p.platform+':'+p.id;if(!seen.has(key)){seen.add(key);records.push({...p,key,status:'published',at:p.publishedAt,platforms:[p.platform]});}}
 const manual=publications.filter(p=>p.status==='published'),done=new Set(manual.map(p=>p.draftId+':'+p.platform)),known=new Set(published.map(p=>p.platform+':'+matchingPostUrl(p.url)).filter(k=>!k.endsWith(':null')));
 for(const p of manual)if(!p.postUrl||!known.has(p.platform+':'+matchingPostUrl(p.postUrl)))records.push({key:'manual:'+p.draftId+':'+p.platform,id:p.draftId+':'+p.platform,draftId:p.draftId,platform:p.platform,platforms:[p.platform],status:'published',at:p.publishedAt,publishedAt:p.publishedAt,text:p.caption,url:p.postUrl,manual:true});
 for(const original of drafts){const remaining=original.content.platforms.filter(p=>!done.has(original.id+':'+p));if(!remaining.length)continue;const d={...original,content:{...original.content,platforms:remaining}};records.push({key:'draft:'+d.id,id:d.id,status:d.content.plannedAt?'planned':'draft',at:d.content.plannedAt||d.updatedAt,text:d.content.caption||Object.values(d.content.overrides)[0]||'',platforms:d.content.platforms,draft:d});}
 return records.sort((a,b)=>(a.at||'').localeCompare(b.at||''));
}
export function createDraftApi(auth,base){
 return async(method,id='',body,query='')=>{
  const user=auth.currentUser;if(!user)throw Error('Owner sign-in required.');
  const send=async refresh=>fetch(base.replace(/\/$/,'')+'/api/marketing/drafts'+(id?'/'+encodeURIComponent(id):'')+query,{method,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+await user.getIdToken(refresh),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  let r=await send(false);if(r.status===401)r=await send(true);const data=await r.json().catch(()=>({}));
  if(!r.ok){const e=Error(data.error||'Draft service unavailable. Your unsaved text remains in this editor.');e.status=r.status;throw e;}return data;
 };
}
export function createDraftManager({api,getContent,onOpen,onChange,uid=()=>null,uuid=()=>crypto.randomUUID(),debounce=900}){
 let id=uuid(),version=0,baseline='',dirty=false,saving=false,error='',conflict=false,timer,epoch=0,pending=null,list=[],loading=false,listError='',listEpoch=0,lastSavedAt=null,saveSequence=0,loaded=false,listAt=0;
 const signal=()=>onChange?.();
 const state=()=>({id,version,dirty,saving,error,conflict,list,loading,listError,loaded,listAt,lastSavedAt,saveSequence,status:saving?'Saving':error?'Failed':dirty?'Unsaved':version?'Saved':'Unsaved'});
 function change(){dirty=true;error='';clearTimeout(timer);if(!conflict)timer=setTimeout(()=>save(),debounce);signal();}
 async function save(){
  clearTimeout(timer);if(saving||conflict||!dirty&&version)return false;
  let content;try{content=getContent();}catch(e){error=e.message;signal();return false;}const errors=validateDraft(content);if(errors.length){error=errors.join(' ');signal();return false;}
  const owner=uid();if(!owner){error='Owner sign-in required.';signal();return false;}
  const encoded=JSON.stringify(content),run=epoch;
  if(!pending||pending.encoded!==encoded)pending={encoded,mutationId:uuid(),version};
  saving=true;error='';signal();
  try{
   const {draft}=await api('PUT',id,{version:pending.version,mutationId:pending.mutationId,content});
   if(run!==epoch||uid()!==owner)return false;
   version=draft.version;lastSavedAt=draft.updatedAt;saveSequence++;baseline=encoded;pending=null;listEpoch++;loading=false;list=[draft,...list.filter(d=>d.id!==id)];dirty=JSON.stringify(getContent())!==baseline;
   return true;
  }catch(e){if(run===epoch){error=e.message;conflict=e.status===409;}return false;}
  finally{if(run===epoch){saving=false;signal();if(dirty&&!error&&!conflict){clearTimeout(timer);timer=setTimeout(()=>save(),debounce);}}}
 }
 async function refresh(force=false){if(loading||!force&&loaded&&Date.now()-listAt<120000)return;const run=epoch,request=++listEpoch,owner=uid();if(!owner)return;loading=true;listError='';signal();try{const rows=[];let cursor='';do{const data=await api('GET','',undefined,cursor?'?cursor='+encodeURIComponent(cursor):'');rows.push(...data.drafts);if(data.nextCursor===cursor)throw Error('Draft pagination unavailable.');cursor=data.nextCursor||'';}while(cursor);if(run===epoch&&request===listEpoch&&owner===uid()){list=rows;loaded=true;listAt=Date.now();}}catch(e){if(run===epoch&&request===listEpoch)listError=e.message;}finally{if(run===epoch&&request===listEpoch){loading=false;signal();}}}
 function open(draft){clearTimeout(timer);epoch++;listEpoch++;loading=false;pending=null;id=draft?.id||uuid();version=draft?.version||0;lastSavedAt=draft?.updatedAt||null;dirty=false;saving=false;error='';conflict=false;onOpen(draft?.content||{caption:'',overrides:{},platforms:[...draftPlatforms],plannedAt:null});baseline=JSON.stringify(getContent());signal();}
 async function reload(){if(!version)return;const run=epoch,current=id,owner=uid();try{const {draft}=await api('GET',id);if(run===epoch&&current===id&&owner===uid())open(draft);}catch(e){if(run===epoch){error=e.message;signal();}}}
 async function duplicate(draft){open();onOpen({...draft.content,overrides:{...draft.content.overrides},platforms:[...draft.content.platforms]});change();return save();}
 async function copyCurrent(){const content=getContent();open();onOpen(content);change();return save();}
 async function remove(draft){const run=epoch,owner=uid();try{await api('DELETE',draft.id,{version:draft.version});if(run!==epoch||owner!==uid())return false;listEpoch++;loading=false;list=list.filter(d=>d.id!==draft.id);if(id===draft.id)open();signal();return true;}catch(e){if(run===epoch){error=e.message;listError=e.message;signal();}return false;}}
 function reset(){clearTimeout(timer);epoch++;listEpoch++;list=[];loaded=false;listAt=0;loading=false;listError='';open();}
 return {state,change,save,refresh,open,reload,duplicate,copyCurrent,remove,reset};
}
