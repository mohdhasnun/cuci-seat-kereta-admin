export const quickShareLabels = {facebook:'Share',instagram:'Copy & Share',threads:'Copy & Share'};

export function renderQuickPost({caption,overrides,plannedTime,escape,logo,names,limits,captionCount,optionsOpen,overridesOpen}) {
 const platforms=Object.keys(quickShareLabels);
 const [date='',time='']=plannedTime.split('T');
 return '<section class="mh-card mh-quick-post"><div class="mh-quick-title"><button class="mh-btn mh-quick-back" type="button" data-view="dashboard" aria-label="Kembali ke Overview">‹</button><h3>Quick Post</h3></div><form class="mh-form mh-quick-form">'
  +'<div id="mh-hybrid" class="mh-quick-media"></div>'
  +'<label for="mh-caption">Caption</label><textarea id="mh-caption" data-caption-editor="shared" maxlength="10000" placeholder="Tulis caption…">'+escape(caption)+'</textarea>'
  +'<small class="mh-quick-count" data-caption-count="shared">'+captionCount(caption)+' aksara</small>'
  +'<details id="mh-quick-overrides"'+(overridesOpen?' open':'')+'><summary>+ Caption berasingan</summary><div class="mh-quick-fields">'
  +platforms.map(p=>'<label for="mh-caption-'+p+'"><span>'+logo(p)+names[p]+'</span><textarea id="mh-caption-'+p+'" data-caption-editor="'+p+'" maxlength="10000" placeholder="Guna caption utama">'+escape(overrides[p]??'')+'</textarea><small data-caption-count="'+p+'">'+captionCount(overrides[p]??caption)+' / '+limits[p]+' aksara</small></label>').join('')
  +'</div></details>'
  +'<div id="mh-quick-consent"></div>'
  +'<div class="mh-quick-share" aria-label="Kongsi ke platform">'+platforms.map(p=>'<button type="button" class="mh-quick-share-btn '+p+'" data-hybrid-share="'+p+'">'+logo(p)+'<strong>'+names[p]+'</strong><span>'+quickShareLabels[p]+'</span></button>').join('')+'</div>'
  +'<p id="mh-hybrid-message" class="mh-quick-feedback" role="status" aria-live="polite"></p>'
  +'<div id="mh-quick-fallback" hidden></div><div id="mh-quick-confirm" hidden></div>'
  +'<button type="button" class="mh-btn mh-quick-save" data-action="save-draft">Simpan Draf</button>'
  +'<div class="mh-quick-save-feedback"><span id="mh-save-compact" role="status"></span><span id="mh-save-detail" aria-live="polite"></span><button type="button" class="mh-btn" data-action="retry-save" hidden>Cuba lagi</button></div>'
  +'<div id="mh-draft-alert" class="mh-note" hidden></div>'
  +'<details id="mh-quick-options"'+(optionsOpen?' open':'')+'><summary>Pilihan lanjut</summary><div class="mh-quick-fields">'
  +'<div id="mh-quick-media-options"></div>'
  +'<p class="mh-hint">Tarikh perancangan hanya untuk Planner.</p>'
  +'<div class="mh-plan-fields"><label for="mh-plan-date">Tarikh (MYT)<input id="mh-plan-date" type="date" lang="en-MY" min="2000-01-01" max="2100-12-31" value="'+escape(date)+'"></label>'
  +'<label for="mh-plan-time">Masa (MYT)<input id="mh-plan-time" type="time" value="'+escape(time)+'"></label></div>'
  +'<button type="button" class="mh-btn" data-view="media">Pustaka media</button>'
  +'<details><summary>Rekod penerbitan</summary><div id="mh-hybrid-status"></div></details>'
  +'</div></details></form></section>';
}
