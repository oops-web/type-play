(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  try{
    if(JSON.parse(sessionStorage.getItem('typeplay.05b-v031.position'))?.states)$('#backHome').href='index.html#resume';
  }catch { /* The main link works without browser storage. */ }

  const links=all('nav a');
  const anchors=links.map(link=>$(link.hash));
  let pending=false, current;
  function position(){
    pending=false;
    const threshold=innerHeight*.38;
    const index=scrollY+innerHeight>=document.documentElement.scrollHeight-8 ? anchors.length-1 :
      anchors.reduce((n,item,i)=>item.getBoundingClientRect().top<=threshold ? i : n,-1);
    if(current===index)return;
    current=index;
    links.forEach((a,i)=>{if(index===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  }
  function schedule(){
    if(!pending){pending=true;requestAnimationFrame(position)}
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  document.addEventListener('toggle',schedule,true);
  position();

  // Only a deliberate play action requests a full movie.
  const films=all('.film button');
  function stopFilms(except){
    for(const film of films)if(except!==film)film.querySelector('video').pause();
  }
  const observer='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    for(const e of entries)if(!e.isIntersecting)e.target.querySelector('video').pause();
  }) : null;
  for(const button of films){
    const video=button.querySelector('video');
    function state(){
      const on=!video.paused;
      button.classList.toggle('playing',on);
      button.setAttribute('aria-label',(on?'暂停':'播放')+button.dataset.name+'循环');
    }
    video.addEventListener('play',state);
    video.addEventListener('pause',state);
    video.addEventListener('playing',()=>video.hidden=false);
    button.addEventListener('click',async()=>{
      if(!video.paused){video.pause();return}
      stopFilms(button);
      if(!video.hasAttribute('src'))video.src='case-media/'+button.dataset.source;
      try{await video.play()}
      catch(e){
        if(e.name==='AbortError')return;
        video.hidden=true;
        state();
        $('#status').textContent='当前浏览器无法播放此视频，可进入工作台查看字效。';
        setTimeout(()=>$('#status').textContent='',4800);
      }
    });
    observer?.observe(button);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopFilms()});
  window.addEventListener('pagehide',()=>stopFilms());

  // The paired frames are viewports into the original 2720 × 1568 review sheet.
  const notes=[
    $('#l-story').textContent,
    '中文的内孔更窄，按拉丁字母的幅度膨胀容易糊在一起。我把辨识度放在前面，修订版减轻了描粗，留出字腔。',
    '我希望保留 FLOW 窄长的运动感。修订版收紧笔画之间的距离，调整 F 的横笔和 L 的收尾，让银滴从尖端延伸出去。',
    '最初收紧间距时，上排的 T 和下排的 P 粘在了一起。修订版保留两排的紧凑关系，分别调整行距、T 的横笔和 Y 的尾锋。'
  ];
  $('#l-story').setAttribute('aria-live','polite');
  const samples=all('[data-sample]');
  for(const control of samples)control.addEventListener('click',()=>{
    const index=+control.dataset.sample;
    samples.forEach(s=>s.setAttribute('aria-pressed',String(s===control)));
    $('#l-story').textContent=notes[index];
    all('#liquidPair img').forEach((im,i)=>{
      const x=(index%2===0?1368:56)+i*656;
      const y=index<2?872:216;
      im.style.left=(-x/640*100)+'%';
      im.style.top=(-y/640*100)+'%';
      im.alt=control.textContent+(i?' 修订版':' 初版');
    });
  });

  const steps=all('[data-step]');
  const target=$('.step-image');
  for(const button of steps)button.addEventListener('click',()=>{
    const title=button.querySelector('strong').textContent;
    steps.forEach(s=>s.setAttribute('aria-pressed',String(s===button)));
    target.href='case-media/'+button.dataset.step+'.png';
    target.dataset.title=title;
    target.setAttribute('aria-label','放大查看'+title);
    target.querySelector('img').src=target.href;
    target.querySelector('img').alt='失重现场 · '+title;
    $('#step-caption').textContent=button.querySelector('span').textContent;
  });

  const dialog=$('#viewer'),full=$('#full'),pan=$('.pan'),scale=$('#scale');
  let trigger;
  function zoomTo(large){
    pan.classList.toggle('large',large);
    scale.setAttribute('aria-pressed',String(large));
    scale.textContent=large?'适应窗口':'原始尺寸';
    if(large){
      pan.scrollLeft=(pan.scrollWidth-pan.clientWidth)/2;
      pan.scrollTop=(pan.scrollHeight-pan.clientHeight)/2;
      pan.focus({preventScroll:true});
    }
  }
  if(dialog.showModal)for(const link of all('a[data-title]')){
    link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      trigger=link;
      stopFilms();
      $('#image-title').textContent=full.alt=link.dataset.title;
      full.src=link.href;
      zoomTo(false);
      dialog.showModal();
      $('#close').focus({preventScroll:true});
    });
  }
  scale.onclick=full.onclick=()=>zoomTo(!pan.classList.contains('large'));
  $('#close').onclick=()=>dialog.close();
  pan.addEventListener('click',e=>{if(e.target===pan)dialog.close()});
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    full.removeAttribute('src');
    if(document.activeElement===document.body)trigger?.focus({preventScroll:true});
  });
})();
// Original artwork and its detail crop share one immutable source file.
for(const plate of document.querySelectorAll('.plate')){
  const master=plate.querySelector('.master');
  for(const option of plate.querySelectorAll('[data-layer]')){
    option.onclick=()=>{
      const label=option.textContent;
      for(const item of plate.querySelectorAll('[data-layer]'))item.setAttribute('aria-pressed',String(item===option));
      master.dataset.title=label;
      master.href='case-media/'+option.dataset.layer;
      master.querySelector('img').alt=label+'，查看原图';
      const offset={'E-UP-01.png':'41%','E-DOWN-01.png':'59%'};
      plate.querySelector('.macro').style.setProperty('--focus-y',offset[option.dataset.layer]||'var(--fy)');
      for(const image of plate.querySelectorAll('img'))image.src=master.getAttribute('href');
    };
  }
}
// Same renderer as Studio. An isolated, fixed phase avoids running a second timeline.
(()=>{
  const form=document.getElementById('sample-form');
  const canvas=document.getElementById('demo');
  const rows=Array.from(form.querySelectorAll('.param'),row=>Array.from(row.querySelectorAll('input')));
  const values={copy:'ECHO',font:'black',size:260,tracking:7,main:'#b5ff26',silver:'#dce1e7',paper:'#080808',
    wavelength:960,opacity:100,falloff:78,phaseOffset:0,waveSign:1};
  let engine,frame;
  function redraw(){
    frame=0;
    for(const [r,n] of rows){
      values[r.dataset.prop]=+r.value;
      r.style.setProperty('--pct',100*(r.value-r.min)/(r.max-r.min)+'%');
      if(document.activeElement!==n)n.value=r.value;
    }
    try{
      engine??=createEcho(canvas);
      engine.set(values);
      engine.draw(.25);
    }catch{
      form.hidden=true;
      const demo=document.getElementById('demo');
      demo.hidden=true;
      demo.nextElementSibling.hidden=false;
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(redraw)}
  for(const [r,n] of rows){
    r.oninput=()=>{n.value=r.value;schedule()};
    n.oninput=()=>{if(n.value!==''){r.value=n.value;schedule()}};
    n.onchange=n.onblur=()=>{n.value=r.value};
  }
  form.onreset=schedule;
  form.onsubmit=e=>{e.preventDefault();document.activeElement.blur()};
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){observer.disconnect();schedule()}
    },{rootMargin:'400px'});
    observer.observe(form);
  }else schedule();
})();
