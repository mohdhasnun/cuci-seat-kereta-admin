const group=document.querySelector('.booking-more-filters');
const trigger=group.querySelector('.booking-more-trigger');
const menu=group.querySelector('.booking-more-options');
const mobile=matchMedia('(max-width:600px)');

function closeMenu(restoreFocus=false){
 menu.hidden=true;
 trigger.setAttribute('aria-expanded','false');
 menu.style.removeProperty('left');
 menu.style.removeProperty('top');
 menu.style.removeProperty('width');
 menu.style.removeProperty('max-height');
 if(restoreFocus)trigger.focus({preventScroll:true});
}

function openMenu(){
 menu.hidden=false;
 trigger.setAttribute('aria-expanded','true');
 if(!mobile.matches)return;
 const viewport=window.visualViewport;
 const left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0;
 const right=left+(viewport?.width||innerWidth);
 const navigation=document.querySelector('.bottom-nav');
 const navRect=navigation?.getBoundingClientRect();
 const bottom=navRect&&navRect.width>innerWidth/2&&navRect.height
  ?Math.min(top+(viewport?.height||innerHeight),navRect.top)
  :top+(viewport?.height||innerHeight);
 const anchor=trigger.getBoundingClientRect();
 const gap=6,margin=10,width=Math.min(272,right-left-margin*2);
 const below=Math.max(0,bottom-anchor.bottom-gap-margin);
 const above=Math.max(0,anchor.top-top-gap-margin);
 const useAbove=below<Math.min(menu.scrollHeight,176)&&above>below;
 const height=Math.min(352,useAbove?above:below);
 menu.style.width=width+'px';
 menu.style.maxHeight=height+'px';
 menu.style.left=Math.max(left+margin,Math.min(anchor.right-width,right-width-margin))+'px';
 menu.style.top=(useAbove?anchor.top-gap-Math.min(menu.scrollHeight,height):anchor.bottom+gap)+'px';
}

trigger.addEventListener('click',()=>menu.hidden?openMenu():closeMenu());
group.addEventListener('click',event=>{
 if(event.target.closest('.booking-more-options button[data-view]'))closeMenu();
});
document.addEventListener('pointerdown',event=>{
 if(!menu.hidden&&!group.contains(event.target))closeMenu();
});
document.addEventListener('focusin',event=>{
 if(!menu.hidden&&!group.contains(event.target))closeMenu();
});
document.addEventListener('keydown',event=>{
 if(!menu.hidden&&event.key==='Escape'){event.preventDefault();closeMenu(true);}
});
document.addEventListener('scroll',event=>{
 if(!menu.hidden&&mobile.matches&&!menu.contains(event.target))closeMenu();
},true);
window.addEventListener('resize',()=>closeMenu());
window.visualViewport?.addEventListener('resize',()=>closeMenu());
mobile.addEventListener('change',()=>closeMenu());
