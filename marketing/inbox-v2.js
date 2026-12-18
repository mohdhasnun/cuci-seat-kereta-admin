const social=['facebook','instagram','threads'];
const hosts={facebook:['facebook.com'],instagram:['instagram.com'],threads:['threads.net','threads.com']};
const replyStates={
 APPROVED:{label:'Balasan diluluskan',tone:'good'},
 PENDING:{label:'Balasan dalam semakan',tone:'pending'},
 REJECTED:{label:'Balasan ditolak',tone:'pending',attention:true}
};

function postLink(platform,value){
 try {
  const url=new URL(value);
  if(url.protocol==='https:'&&!url.username&&!url.password&&hosts[platform]?.some(host=>url.hostname===host||url.hostname.endsWith('.'+host)))return url.href;
 }catch{}
 return '';
}

export function inboxItems(platforms,item){
 return platforms.flatMap(platform=>{
  const response=item(platform,platform==='google'?'reviews':'comments');
  if(response.state!=='ready'||!Array.isArray(response.data?.items))return [];
  return response.data.items.filter(row=>row&&typeof row==='object').map(row=>{
   if(platform!=='google')return {platform,author:row.author,text:row.text,at:row.publishedAt,url:postLink(platform,row.postUrl)};
   const reply=row.reviewReply;
   const replyStatus=Object.hasOwn(replyStates,reply?.reviewReplyState)?replyStates[reply.reviewReplyState]:
    {label:reply?.comment?'Balasan direkodkan · status tidak tersedia':'Tiada balasan dalam data',tone:'neutral'};
   const rating=Number.isInteger(row.starRating)&&row.starRating>=1&&row.starRating<=5?row.starRating:null;
   return {platform,author:row.reviewer?.displayName,text:row.comment,at:row.createTime,rating,replyStatus};
  });
 }).sort((a,b)=>Number(!!b.replyStatus?.attention)-Number(!!a.replyStatus?.attention)||
  (Date.parse(b.at)||0)-(Date.parse(a.at)||0));
}

export function renderInbox({filter,gbpEnabled,signedIn,item,names,logo,icon,date,escape}){
 const platforms=[...social,...(gbpEnabled?['google']:[])];
 const active=filter==='all'?platforms:[filter];
 const result=inboxItems(active,item);
 const profile=item('google','connection');
 const profileName=profile.state==='ready'?profile.data?.profile?.name:'';
 const maps=active.includes('google')&&profileName?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(profileName):'';
 const sourceLink=(url,label)=>'<a class="mh-btn mh-inbox-source" href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+escape(label)+icon('external-link')+'</a>';
 const needs=result.filter(row=>row.replyStatus?.attention).length;
 const card=row=>{
  const review=row.platform==='google';
  const reply=row.replyStatus;
  return '<article class="mh-inbox-card'+(reply?.attention?' mh-inbox-attention':'')+'"><header>'+logo(row.platform)
   +'<div><strong>'+escape(row.author||(review?'Pengulas Google':'Pengguna '+names[row.platform]))+'</strong><small>'+escape(names[row.platform])+(row.at?' · '+escape(date(row.at)):'')+'</small></div>'
   +(row.rating!==null&&review?'<span class="mh-inbox-rating">'+icon('star')+row.rating+' / 5</span>':'')
   +'</header><p>'+escape(row.text||(review?'Ulasan tanpa teks.':'Tiada teks komen.'))+'</p>'
   +'<footer>'+(reply?'<span class="mh-pill '+reply.tone+'">'+escape(reply.label)+'</span>':'<small>Status balasan tidak tersedia</small>')
   +(row.url?sourceLink(row.url,'Buka siaran'):'')+'</footer></article>';
 };
 const notes=signedIn?active.map(p=>{
  const resource=p==='google'?'reviews':'comments',entry=item(p,resource);
  if(entry.state==='ready')return '';
  return '<li>'+escape(names[p])+' · '+(entry.state==='error'?'Tidak tersedia <button class="mh-text-btn" type="button" data-retry="'+p+'/'+resource+'">Cuba semula</button>':entry.state==='loading'?'Memuat…':'Belum dimuat')+'</li>';
 }).filter(Boolean):[];
 const fullyLoaded=active.every(p=>item(p,p==='google'?'reviews':'comments').state==='ready');
 return '<div class="mh-inbox-v2"><header class="mh-inbox-heading"><div><h3>Inbox Pemasaran</h3><p>Komen dan ulasan terkini · baca sahaja.</p></div>'
  +(maps?sourceLink(maps,'Cari profil di Maps'):'')+'</header>'
  +'<div class="mh-inbox-filters" role="group" aria-label="Tapis platform Inbox">'+['all',...platforms].map(p=>'<button type="button" class="mh-btn" data-inbox="'+p+'" aria-pressed="'+(p===filter)+'">'+(p==='all'?'Semua':logo(p)+escape(p==='google'?'Ulasan Google':names[p]))+'</button>').join('')+'</div>'
  +(needs?'<p class="mh-inbox-priority">'+icon('flag')+needs+' balasan ditolak · semak dahulu</p>':'')
  +(notes.length?'<ul class="mh-inbox-notices" aria-live="polite">'+notes.join('')+'</ul>':'')
  +(!signedIn?'<p class="mh-inbox-empty">Log masuk untuk melihat Inbox.</p>':result.length?'<div class="mh-inbox-list">'+result.map(card).join('')+'</div>':fullyLoaded?'<p class="mh-inbox-empty">Tiada komen atau ulasan dalam sampel ini.</p>':'')
  +(result.length?'<p class="mh-hint">Sampel terkini daripada platform dipilih.</p>':'')+'</div>';
}
