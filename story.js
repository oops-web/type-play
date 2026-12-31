// One pass per reading session. Never modify the renderer or the editable text.
(()=>{
'use strict';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
if(reduce.matches||!window.IntersectionObserver||!Element.prototype.animate)return;
const studio=!!document.querySelector('#editor'), home=!!document.querySelector('#home.exhibit');
const queue=new Map(),running=new Map(),lastBeat=new WeakMap();
const compact=()=>innerWidth<700;
function add(selector,kind,beat=0,series=false){
  for(const el of document.querySelectorAll(selector)){
    if(queue.has(el)||el.closest('dialog'))continue;
    const index=series?[...el.parentElement.children].filter(child=>child.matches(selector)).indexOf(el):0;
    queue.set(el,{kind,beat:beat+index});
  }
}
if(studio){
  add('header','ui');
  add('#templates,.viewbar','ui',1);
  add('#stage','stage',2);
  add('.timeline,.editor-title','ui',3);
  add('#editor>details','ui',3,true);
}else if(home){
  if(!document.documentElement.matches('.returning,.entered'))add('.hero .primary','art',1);
  add('.meta,.typehead>span,.useText .kind','mark');
  add('.sheet h2,.typehead h2,.useText h2','title',1);
  add('.sheet p,.typehead p,.typehead img','copy',2);
  add('.wall .artwork,.strip .artwork,.sample','art',3);
  add('.under,.phases,.sheet>.go,#trial,.useText>.go','ui',4);
  add('.formats button','card',3,true);
  add('footer>*','ui',0,true);
}else{
  add('.word','title');
  add('.project h2,.chapter h2,.chapter h3','title',1);
  add('.spread p,.project p,.identity p,.quote,.aside,.liquid-copy p,.refine p,.component p,.ending,.structure>p,.summary-table p','copy',2);
  add('.flow,.marks,.construction,.insignia,.variants,.master,.macro,.structure .map-head,.step-image,.component figure,.stage,.hand','art',3);
  add('.films figure,.drafts figure,.frames figure,.duo figure,.echo-tests figure,.ui-proof figure,.pairing figure,.palette>div,.type-samples figure,.jobs>div,.route li,.steps button,.summary-table a','card',3,true);
  add('.diagram>div','card',1,true);
  add('.refs,.switch,.layer-tools,.finish,.component form,.roles dl,.chapter summary,.roles>img','ui',4);
  add('.micro p,.type-samples p,.review>p,.notes p,.notes blockquote,.venue figcaption','copy',2);
}
// Do not animate a child twice inside a moving plate.
for(const el of queue.keys()){
  for(let p=el.parentElement;p;p=p.parentElement)if(queue.has(p)){queue.delete(el);break}
}
const ease='cubic-bezier(.19,.8,.23,1)';
function frames(el,kind,box){
  const small=compact(), y=small?12:22;
  if(kind==='title'||kind==='copy'){
    // Build independent moving windows at the actual typeset line height.
    // No text splitting, duplicate text, or changes to kerning and wrapping.
    const lh=parseFloat(getComputedStyle(el).lineHeight)||box.height;
    const n=Math.min(12,Math.max(1,Math.round(el.offsetHeight/lh)));
    const title=kind==='title';
    if(n===1&&title)return [
      {clipPath:'inset(0 -12% 100% -12%)',translate:'0 .72em'},
      {clipPath:'inset(-12% -12% -12% -12%)',translate:'0 0'}];
    const maskImage=Array(n).fill('linear-gradient(black,black)').join(',');
    const maskPosition=Array.from({length:n},(_,i)=>'0 '+(lh*i)+'px').join(',');
    const distance=title?'.58em':y*.72+'px';
    return Array.from({length:13},(_,step)=>{
      const t=step/12;
      const maskSize=Array.from({length:n},(_,i)=>{
        const lag=n===1?0:i/(n-1)*.44;
        const f=1-(1-Math.max(0,(t-lag)/(1-lag)))**3;
        return '100% '+(f*(lh+1))+'px';
      }).join(',');
      return {maskImage,maskSize,maskPosition,maskRepeat:'no-repeat',opacity:Math.min(1,t*3),
        translate:'0 calc('+distance+' * '+(1-t)**3+')'};
    });
  }
  if(kind==='card')return [
    {opacity:0,translate:'0 '+y+'px',scale:'.967',easing:ease},
    {opacity:1,translate:'0 -1px',scale:'1.005',offset:.74,easing:'ease-out'},
    {opacity:1,translate:'0 0',scale:'1'}];
  if(kind==='art')return [{opacity:0,scale:small?'.98':'.955',translate:'0 '+y+'px'},
    {opacity:1,scale:'1',translate:'0 0'}];
  return [{opacity:.04,translate:'0 '+(studio?7:12)+'px'},{opacity:1,translate:'0 0'}];
}
function finish(el){
  queue.delete(el);
  observer.unobserve(el);
  el.removeAttribute('data-tp-await');
  running.get(el)?.cancel();
  running.delete(el);
}
function show(entries){
  const batch=entries.filter(e=>e.isIntersecting&&e.intersectionRect.height>0&&queue.has(e.target));
  const base=new Map();
  for(const e of batch){
    const group=studio?document.body:e.target.closest('section,footer,.films')||document.body;
    const item=queue.get(e.target);
    item.group=group;
    base.set(group,Math.min(base.get(group)??Infinity,item.beat));
  }
  batch.sort((a,b)=>queue.get(a.target).beat-queue.get(b.target).beat);
  const now=performance.now();
  for(const {target:el,boundingClientRect:box} of batch){
    const {kind,beat,group}=queue.get(el);
    finish(el);
    if(reduce.matches||document.hidden||(!studio&&box.bottom<innerHeight*.24))continue;
    const rush=!studio&&box.top<innerHeight*.36;
    const gap=compact()||studio?80:96;
    const prev=lastBeat.get(group);
    const follow=prev&&beat>prev.beat?prev.start+gap-now:0;
    const delay=rush?0:Math.min(studio?560:576,Math.max(follow,(beat-base.get(group))*gap));
    lastBeat.set(group,{beat,start:now+delay});
    const duration=rush?320:studio?500:kind==='title'?780:kind==='art'?820:kind==='copy'?740:610;
    try{
      const anim=el.animate(frames(el,kind,box),{id:'tp-'+kind,fill:'backwards',delay,
        duration:duration*(compact()?.86:1),easing:kind==='card'||kind==='copy'||(kind==='title'&&animLines(el))?'linear':ease});
      running.set(el,anim);
      anim.onfinish=()=>running.delete(el);
    }catch{finish(el)}
  }
}
function animLines(el){return el.offsetHeight>1.4*parseFloat(getComputedStyle(el).lineHeight)}
const observer=new IntersectionObserver(show,{threshold:[0,.001,.01]});
const style=document.createElement('style');
style.textContent='@media screen and (prefers-reduced-motion:no-preference){[data-tp-await]:not(:focus-within){opacity:0!important}}';
document.head.append(style);
for(const el of queue.keys()){
  observer.observe(el);
  el.setAttribute('data-tp-await','');
}
function interrupt(e){
  for(let el=e.target;el;el=el.parentElement)if(queue.has(el)||running.has(el))finish(el);
}
for(const name of ['focusin','pointerdown'])document.addEventListener(name,interrupt,true);
function settle(){
  for(const el of [...queue.keys(),...running.keys()])finish(el);
  observer.disconnect();
}
reduce.addEventListener('change',settle);
window.addEventListener('beforeprint',settle);
window.addEventListener('pageshow',e=>{if(e.persisted)settle()});
})();
