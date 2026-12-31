(() => {
'use strict';
const $=selector=>document.querySelector(selector);
const modes=['liquid','gravity','echo'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const sections=[...document.querySelectorAll('.exhibit')].map(node=>({
  node,art:node.querySelector('.artwork'),btn:node.querySelector('.player'),
  canvas:node.querySelector('canvas'),mode:node.querySelector('.artwork').dataset.mode,
  clock:node.querySelector('.clock output'),time:0,paused:reduced.matches,dirty:true
}));
const [hero,gravity,trial,example]=sections;
const input=$('#words'),slider=$('#knob'),time=$('#time');
const texts={},values={};
for(const m of modes){texts[m]=presets[m].copy;values[m]=presets[m][knobs[m].key]}
let ratio='tall',current=null,raf=0,lastTime,busy=false;
// Show the existing brand still during the entrance. WebGL setup can block the first frames.
let opening=!reduced.matches&&!document.documentElement.matches('.returning,.entered');
let heroTab;
const engines={},loading={};
const activeTime=[0,80,220,360];
const phases=[...document.querySelectorAll('.phases button')];
const selectButtons=[...document.querySelectorAll('[data-show]')];
function paintBar(el){
  el.style.setProperty('--amount',el.value/el.max*100+'%');
}
function clock(s){
  const n=s.time*600;
  if(s.clock)s.clock.textContent=(n/100).toFixed(1).padStart(4,'0');
  if(s===hero)heroTab?.style.setProperty('--progress',s.time);
  if(s===gravity){
    time.value=Math.floor(n);paintBar(time);
    const idx=activeTime.findLastIndex(t=>n>=t);
    if(idx!==s.idx){
      phases.forEach((b,i)=>b.classList.toggle('active',idx===i));s.idx=idx;
    }
  }
}
function pause(s,on){
  s.paused=on;s.node.classList.toggle('paused',on);
  s.btn.title=on?'播放动画':'暂停动画';
  s.btn.setAttribute('aria-label',s.btn.title);
  start();
}
function cue(s,t){
  s.gesture?.clear();
  pause(s,true);s.time=t/600;s.dirty=true;clock(s);start();
}
phases.forEach(b=>b.onclick=()=>cue(gravity,+b.dataset.at));
time.oninput=()=>cue(gravity,+time.value);
function adjustTrial(){
  const mode=trial.mode,k=knobs[mode];
  $('#effect').textContent=mode.toUpperCase();
  $('#caption').textContent=labels[mode];
  input.value=texts[mode];
  const length=createEcho.symbols(input.value).length;
  $('#meter').textContent=length+' / 24';
  $('#keyName').textContent=k.name;
  slider.max=k.max;slider.value=values[mode];paintBar(slider);
  $('#value').textContent=values[mode]+' '+k.unit;
  $('#send').disabled=!input.value.trim()||!!trial.failed;
  $('#formHint').textContent=input.value.trim()?'':'请先输入文字。';
  trial.art.classList.toggle('fitted',input.value.trim()!==presets[mode].copy);
}
function edit(){
  const chars=createEcho.symbols(input.value);
  texts[trial.mode]=chars.slice(0,24).join('');
  adjustTrial();
  if(chars.length>24)$('#formHint').textContent='最多 24 个字符，已保留前 24 个。';
  trial.dirty=true;start();
}
input.oninput=e=>{if(!e.isComposing)edit()};
input.oncompositionend=edit;
slider.oninput=()=>{
  values[trial.mode]=+slider.value;
  // A held, intact particle frame cannot show a change in travel distance.
  // Scrub to a legible erosion frame without overriding reduced motion.
  if(trial.mode==='gravity' && trial.paused && (trial.time<.24||trial.time>.78)){
    trial.time=.43;
  }
  adjustTrial();trial.dirty=true;start();
};
$('#restore').onclick=()=>{
  const m=trial.mode;
  texts[m]=presets[m].copy;values[m]=presets[m][knobs[m].key];
  trial.time=0;trial.dirty=true;adjustTrial();start();
};
function fallback(s,failed){
  const hint=s.node.querySelector('.fallback');
  s.failed=failed;s.btn.disabled=failed;hint.hidden=!failed;
  if(failed){
    s.art.classList.remove('ready');
    hint.textContent='当前浏览器无法实时渲染，正在展示原作。可切换其他字效。';
  }
  if(s===trial){
    input.disabled=slider.disabled=$('#restore').disabled=failed;
    adjustTrial();
  }
  if(s===gravity){time.disabled=failed;for(const b of phases)b.disabled=failed}
}
function choose(s,m,animate=true){
  s.gesture?.clear();
  s.mode=m;s.art.dataset.mode=m;s.art.setAttribute('aria-label',labels[m]+' · '+m.toUpperCase());
  s.art.classList.remove('ready','reveal');
  s.art.querySelector('img').src='assets/'+m+'.webp';
  if(animate && !reduced.matches){
    for(const animation of s.canvas.getAnimations())animation.cancel();
    s.art.classList.add('reveal');
  }
  s.dirty=true;s.time=0;
  if(s===hero){
    selectButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.show===m)));
    heroTab=selectButtons[modes.indexOf(m)];
    $('.start').href='studio.html#'+m;
    $('.more').href=m==='gravity'?'#create':'#gravity';
  }
  fallback(s,false);clock(s);start();
}
function format(v){
  ratio=v;$('.format').dataset.ratio=v;
  $('#pixels').textContent=({wide:'1920 × 1080',square:'1080 × 1080',tall:'1080 × 1920'})[v];
  document.querySelectorAll('button[data-ratio]').forEach(b=>b.setAttribute('aria-pressed',String(v===b.dataset.ratio)));
  example.dirty=true;start();
}
document.querySelectorAll('button[data-ratio]').forEach(b=>b.onclick=()=>format(b.dataset.ratio));
selectButtons.forEach(b=>b.onclick=()=>choose(hero,b.dataset.show));
for(const s of [hero,trial]){
  for(const dir of [-1,1])s.node.querySelector(dir===-1?'.prev':'.next').onclick=()=>choose(s,modes[(modes.indexOf(s.mode)+dir+3)%3]);
}
function loadEngine(m){
  if(!loading[m])loading[m]=new Promise((resolve,reject)=>{
    if(m==='echo'){resolve();return}
    const script=document.createElement('script');
    script.src=m+'.js';script.onload=resolve;script.onerror=reject;document.head.append(script);
  }).then(()=>{
    const buffer=document.createElement('canvas');
    const factory=m==='liquid'?createLiquid:m==='gravity'?createGravity:createEcho;
    return engines[m]={buffer,renderer:makeComposition(buffer,m,factory,true)};
  });
  return loading[m];
}
function params(s){
  const q={...presets[s.mode],exhibit:s!==example};
  // Background is a separate page layer. Posters, including the application example, keep their own paper.
  if(q.exhibit)q.background='clear';
  if(s===trial){q.copy=texts[s.mode];q[knobs[s.mode].key]=values[s.mode]}
  if(s===example)Object.assign(q,{copy:'失重现场',ratio});
  return q;
}
// Render only the most visible exhibit. Each engine owns one reusable source;
// an offscreen section keeps its last frame without an active animation loop.
async function tick(now){
  raf=0;
  const s=current;
  if(!s||s.failed||document.hidden||busy)return;
  if(s.paused&&!s.dirty&&!s.gesture?.active)return;
  if(!s.dirty&&lastTime!==undefined&&now-lastTime<15){start();return}
  if(!s.paused&&lastTime!==undefined)s.time=(s.time+Math.min(now-lastTime,100)/6000)%1;
  lastTime=now;clock(s);
  const m=s.mode;
  busy=true;
  try{
    const {buffer,renderer}=engines[m]||await loadEngine(m);
    if(s!==current||s.mode!==m)return;
    if(s.dirty){renderer.set(params(s));s.dirty=false}
    const blank=s===trial&&!texts[m].trim();
    const gesture=s.gesture?.sample(now);
    if(!blank)await renderer.render(s.time,gesture);
    if(s.mode!==m)return;
    const c=s.canvas,g=c.getContext('2d');
    if(c.width!==buffer.width)c.width=buffer.width;
    if(c.height!==buffer.height)c.height=buffer.height;
    g.clearRect(0,0,c.width,c.height);
    if(!blank)g.drawImage(buffer,0,0);
    if(!s.art.classList.contains('ready')){
      s.art.classList.add('ready');
      s.gesture?.resume();
    }
  }catch(e){
    if(s.mode===m)fallback(s,true);
    console.warn('TYPE PLAY '+m,e.message);
  }finally{busy=false;start()}
}
function start(){
  if(opening||raf||busy||!current||document.hidden||current.failed||current.paused&&!current.dirty&&!current.gesture?.active)return;
  raf=requestAnimationFrame(tick);
}
function visibility(){
  let next=null,max=0;
  const bounds=sections.map(s=>s.node.getBoundingClientRect());
  for(const [i,s] of sections.entries()){
    const rect=bounds[i];
    if(s===hero){
      const exit=reduced.matches?0:Math.min(1,Math.max(0,-rect.top/innerHeight));
      s.node.style.setProperty('--titleScale',1-exit*.14);
      s.node.style.setProperty('--offset',exit*8+'%');
    }
    const visible=Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top);
    if(visible>max){next=s;max=visible}
  }
  if(next!==current){
    current?.gesture?.clear();
    current=next;lastTime=undefined;
    if(next)next.dirty=true;
  }
  start();
}
let scrolling=false;
function measure(){
  if(scrolling)return;
  scrolling=true;requestAnimationFrame(()=>{scrolling=false;visibility()});
}
function fitTitle(){
  const t=$('.sheet h2');t.style.transform='scaleX('+Math.min(1,t.parentElement.clientWidth/t.offsetWidth)+')';
}
addEventListener('scroll',measure,{passive:true});
addEventListener('resize',()=>{fitTitle();measure()});
document.addEventListener('visibilitychange',()=>{lastTime=undefined;start()});
reduced.addEventListener('change',e=>{if(e.matches)sections.forEach(s=>pause(s,true));measure()});
for(const s of sections){
  const activate=()=>{
    if(current===s)return;
    current?.gesture?.clear();
    current=s;s.dirty=true;lastTime=undefined;start();
  };
  if(s!==example)s.gesture=bindExhibit(s,()=>{activate();start()},reduced);
  s.node.addEventListener('focusin',activate);
  s.node.addEventListener('pointerdown',activate);
  s.btn.onclick=()=>pause(s,!s.paused);
  pause(s,s.paused);
}
function remember(){
  const state={top:scrollY,hero:hero.mode,trial:trial.mode,texts,values,ratio,
    states:sections.map(s=>[s.paused,s.time])};
  stash('position',state);
  try{history.replaceState(state,'')}catch{}
}
function transfer(mode,patch){
  if(stash('incoming',{mode,patch})){
    remember();location.href='studio.html#trial';
  }else{
    const hint=mode===trial.mode&&current===trial?$('#formHint'):$('.sample .fallback');
    hint.hidden=false;hint.textContent='浏览器不允许传递草稿，请从工作台入口手动输入。';
  }
}
$('#trial').onsubmit=e=>{
  e.preventDefault();
  const m=trial.mode;
  if(!$('#send').disabled)transfer(m,{copy:texts[m],[knobs[m].key]:values[m]});
};
$('.apply').onclick=e=>{e.preventDefault();transfer('gravity',{copy:'失重现场',ratio})};
document.querySelectorAll('a[href^="studio"],a[href^="case"]').forEach(a=>a.addEventListener('click',remember));
window.addEventListener('pagehide',remember);
const old=location.hash==='#resume'?recall('position',null):history.state;
if(old?.states){
  Object.assign(texts,old.texts);Object.assign(values,old.values);
  choose(trial,old.trial,false);format(old.ratio);
}
choose(hero,old?.hero||'liquid',false);
adjustTrial();fitTitle();
if(old?.states){
  sections.forEach((s,i)=>{pause(s,old.states[i][0]||reduced.matches);s.time=old.states[i][1];clock(s)});
  scrollTo({top:old.top,behavior:'instant'});
}
visibility();
if(opening){
  const listeners=new AbortController();
  function play(){
    if(!opening)return;
    opening=false;
    listeners.abort();
    start();
  }
  // Interrupt immediately when the visitor chooses a template or starts scrolling.
  const options={signal:listeners.signal,passive:true};
  for(const type of ['pointerdown','keydown','scroll','focusin'])addEventListener(type,play,options);
  reduced.addEventListener('change',play,options);
  $('.chooser').addEventListener('animationend',play,options);
  // Fallback for a browser which suppresses animations without setting reduced motion.
  // The fallback should not preempt an intro still waiting on the first paint.
  function armFallback(){
    if(!opening)return;
    if(document.documentElement.classList.contains('priming'))requestAnimationFrame(armFallback);
    else setTimeout(play,900);
  }
  armFallback();
}
})();
