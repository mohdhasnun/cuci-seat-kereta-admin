// Mobile layout only: no publishing, clipboard, authentication or storage operations.
export function dockGeometry({width,innerHeight,viewportHeight,viewportTop=0,baselineHeight,editing,nav,barHeight}){
 const mobile=width<=720,keyboard=mobile&&editing&&Math.max(innerHeight-viewportHeight-viewportTop,baselineHeight-viewportHeight)>150;
 const navInset=mobile&&nav&&nav.width>width/2&&nav.bottom>=innerHeight-2?Math.max(0,innerHeight-nav.top):0;
 return {mobile,keyboard,navInset,reserved:mobile&&!keyboard?Math.ceil(barHeight+navInset+12):0};
}
export function mountMobileDock(root){
 let frame=0,baselineHeight=window.visualViewport?.height||window.innerHeight,lastWidth=window.innerWidth,observed;
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
 const navigation=document.querySelector('.bottom-nav');if(navigation)observer?.observe(navigation);
 function update(){frame=0;const viewport=window.visualViewport,height=viewport?.height||window.innerHeight,width=window.innerWidth,focused=root.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
  if(width!==lastWidth){baselineHeight=height;lastWidth=width;}else if(!focused)baselineHeight=Math.max(baselineHeight,height);
  const bar=root.querySelector(root.dataset.marketingView==='create'?'.mh-compose-actions':root.dataset.marketingView==='dashboard'?'.mh-overview-quick-dock':root.dataset.marketingListing==='true'?'.mh-mobile-create':'.mh-no-dock');
  if(observed!==bar){if(observed)observer?.unobserve(observed);if(bar)observer?.observe(bar);observed=bar;}
  const nav=navigation?.getBoundingClientRect(),geometry=dockGeometry({width,innerHeight:window.innerHeight,viewportHeight:height,viewportTop:viewport?.offsetTop||0,baselineHeight,editing:!!focused,nav,barHeight:0});
  root.dataset.keyboardOpen=String(geometry.keyboard);root.style.setProperty('--mh-nav-inset',geometry.navInset+'px');
  const measured=bar?.getBoundingClientRect().height||0;root.style.setProperty('--mh-dock-space',geometry.mobile&&!geometry.keyboard&&bar?Math.ceil(measured+geometry.navInset+12)+'px':'0px');
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);root.addEventListener('focusin',schedule);root.addEventListener('focusout',schedule);schedule();return {update:schedule};
}
