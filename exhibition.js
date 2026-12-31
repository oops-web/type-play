// Homepage only. All interface light and navigation states live outside the artwork.
(() => {
  'use strict';
  const motion=matchMedia('(prefers-reduced-motion: no-preference)');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const nav=document.querySelector('.hero nav');
  const marker=nav.querySelector('.selector');
  const root=document.documentElement;
  let hovered=null;
  function select(){
    const link=hovered || nav.querySelector('a:focus-visible');
    if(link){
      const label=link.querySelector('.roll');
      marker.style.transform='translateX('+(link.offsetLeft+label.offsetLeft)+'px) scaleX('+label.offsetWidth+')';
    }
    marker.classList.toggle('visible',!!link);
  }
  for(const link of nav.querySelectorAll('a')){
    link.addEventListener('pointerenter',e=>{
      if(e.pointerType!=='touch'){hovered=link;select()}
    });
  }
  nav.addEventListener('pointerleave',()=>{hovered=null;select()});
  nav.addEventListener('focusin',select);
  nav.addEventListener('focusout',()=>requestAnimationFrame(select));

  // Never wait for the intro before responding to a command.
  function finishIntro(){root.classList.add('entered')}
  for(const type of ['keydown','pointerdown','scroll','focusin']){
    addEventListener(type,finishIntro,{once:true,passive:true});
  }
  addEventListener('pageshow',e=>{if(e.persisted)finishIntro()});

  function layer(parent,cls){
    const el=document.createElement('i');
    el.className=cls;el.setAttribute('aria-hidden','true');
    parent.append(el);return el;
  }
  const zones=[...document.querySelectorAll('.hero,.use')];
  const lights=new Map(zones.map(zone=>[zone,layer(zone,'wake')]));
  const buttons=new Map([...document.querySelectorAll('.go')].map(btn=>[btn,layer(btn,'alloy')]));
  const excluded='header a,nav,.window,.artwork,.sample,.chooser,.links,.formats,.fallback,h1,h2,p,a,button,input';
  let target=null,frame=0,timer=0,point=null,last=null;
  function clear(){
    target?.classList.remove('lit');
    target=null;last=null;point=null;
    clearTimeout(timer);
    if(frame)cancelAnimationFrame(frame);
    frame=0;
  }
  function draw(){
    frame=0;
    const {x,y,time}=point;
    const box=target.parentElement.getBoundingClientRect();
    const u=x-box.left,v=y-box.top;
    if(target.classList.contains('alloy')){
      target.style.setProperty('--x',u+'px');
      target.style.setProperty('--y',v+'px');
    }else{
      const dt=last?Math.max(8,time-last.time):16;
      const dx=last?x-last.x:0,dy=last?y-last.y:0;
      const speed=Math.min(1,Math.hypot(dx,dy)/dt/1.65);
      target.style.transform='translate3d('+u+'px,'+v+'px,0)';
      const k=Math.min(1,40*speed/Math.max(1,Math.hypot(dx,dy)));
      target.style.setProperty('--lag-x',(-dx*k)+'px');
      target.style.setProperty('--lag-y',(-dy*k)+'px');
      target.style.setProperty('--energy',speed);
      clearTimeout(timer);
      timer=setTimeout(()=>{target?.classList.remove('lit');last=null},52);
    }
    target.classList.add('lit');
    last=point;
  }
  function move(e){
    if(!motion.matches||!fine.matches||e.pointerType==='touch'||!e.isPrimary)return;
    const el=e.target;
    const next=buttons.get(el.closest('.go:not(:disabled)')) ||
      (!el.closest(excluded)&&lights.get(el.closest('.hero,.use')));
    if(next!==target&&target)clear();
    if(!next)return;
    target=next;point={x:e.clientX,y:e.clientY,time:e.timeStamp};
    if(!frame)frame=requestAnimationFrame(draw);
  }
  document.addEventListener('pointermove',move,{passive:true});
  document.addEventListener('pointerleave',clear);
  document.addEventListener('pointercancel',clear);
  document.addEventListener('visibilitychange',clear);
  addEventListener('scroll',clear,{passive:true});
  addEventListener('blur',()=>{clear();hovered=null;select()});
  addEventListener('resize',()=>{clear();select()});
  motion.addEventListener('change',clear);
  fine.addEventListener('change',clear);
})();
