const platforms=new Set(['facebook','instagram','threads']);
const resources=new Set(['connection','posts','insights','comments']);
export function createMarketingApi(auth,base){
 return async(platform,resource,signal)=>{
  if(!platforms.has(platform)||!resources.has(resource))throw new Error('Unsupported read-only request.');
  const user=auth.currentUser;if(!user)throw new Error('Log masuk sebagai pemilik untuk melihat data pemasaran.');
  const send=async(refresh=false)=>{const token=await user.getIdToken(refresh);return fetch(base.replace(/\/$/,'')+'/api/marketing/'+platform+'/'+resource,{method:'GET',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal});};
  let response=await send();if(response.status===401)response=await send(true);
  if(!response.ok){const messages={401:'Akses pemilik diperlukan. Sila log masuk semula.',403:'Akses tidak dibenarkan untuk akaun ini.',404:'Endpoint data belum tersedia pada backend ini. Menunggu kelulusan backend Phase 1.',429:'Had API dicapai. Tunggu sebelum cuba semula.',503:'Sambungan platform belum dikonfigurasi.'};throw new Error(messages[response.status]||'Data platform tidak tersedia buat masa ini. Cuba semula kemudian.');}
  const data=await response.json();if(data.platform!==platform)throw new Error('Respons platform tidak sepadan. Data tidak dipaparkan.');return data;
 };
}
