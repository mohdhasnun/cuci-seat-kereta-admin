const platforms=new Set(['facebook','instagram','threads']);
const resources=new Set(['connection','posts','insights','comments']);
export function createMarketingApi(auth,base){
 return async(platform,resource,signal)=>{
  const supported=platform==='google'?['connection','insights','keywords','reviews'].includes(resource):platforms.has(platform)&&resources.has(resource);
  if(!supported)throw new Error('Unsupported read-only request.');
  const user=auth.currentUser;if(!user)throw new Error('Log masuk sebagai pemilik untuk melihat data pemasaran.');
  const send=async(refresh=false)=>{const token=await user.getIdToken(refresh);return fetch(base.replace(/\/$/,'')+'/api/marketing/'+platform+'/'+resource,{method:'GET',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal});};
  let response=await send();if(response.status===401)response=await send(true);
  if(platform==='google'&&!response.ok){
   const result=await response.json().catch(()=>null);
   if(result?.code==='development_backend_unavailable')throw new Error('Local GBP Worker unavailable. Restart the private UAT preview.');
   if(result?.code==='not_configured')throw new Error('Google OAuth and location setup required.');
   if(result?.code==='oauth_failed')throw new Error('Google authorization failed. Reconnect through the secure credential setup.');
   if(result?.upstreamStatus===403)throw new Error('Google denied this capability. Check the enabled API and location access.');
   if(result?.upstreamStatus===404)throw new Error('Google could not find this location or resource.');
   if(result?.code==='google_request_failed')throw new Error('The local Worker could not read Google data'+(Number.isInteger(result.upstreamStatus)?' (Google HTTP '+result.upstreamStatus+')':'. Check local network access.') );
  }
  if(!response.ok){const messages={401:'Akses pemilik diperlukan. Sila log masuk semula.',403:'Akses tidak dibenarkan untuk akaun ini.',404:'Endpoint data belum tersedia pada backend ini. Menunggu kelulusan backend Phase 1.',429:'Had API dicapai. Tunggu sebelum cuba semula.',503:'Sambungan platform belum dikonfigurasi.'};throw new Error(messages[response.status]||'Data platform tidak tersedia buat masa ini. Cuba semula kemudian.');}
  const data=await response.json();if(data.platform!==platform)throw new Error('Respons platform tidak sepadan. Data tidak dipaparkan.');return data;
 };
}
