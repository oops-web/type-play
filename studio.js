(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const engines={};
  const gravityKeys=['radius','density','direction','reach','gather'];
  const numbers = [...workbench.fields,'size','tracking','speed','wave','pairs','gap',...gravityKeys,'roundness','flow','reflection','rim','beads','drift'];
  const colors = ['main','silver','paper','endColor','highlight'];
  const sections = [...document.querySelectorAll('details')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const workspace = document.querySelector('.preview');

  const studioKey='typeplay.05b-v033.';
  function read(key,fallback){
    // Read an accessible 05-B draft once, then save only to the new namespace.
    try{return JSON.parse(localStorage.getItem(studioKey+key)??localStorage.getItem('typeplay.05b-v032.'+key)??localStorage.getItem(storageKey+key)??localStorage.getItem('typeplay.05b-v03.'+key)??localStorage.getItem('typeplay.05b-v02.'+key)??localStorage.getItem('typeplay.05b.'+key))??fallback}
    catch{return fallback}
  }
  function saveLocal(key,value){
    try{localStorage.setItem(studioKey+key,JSON.stringify(value));return true}
    catch{tell('浏览器未允许本地存储，本次改动仅保留在当前页面。');return false}
  }
  const library=read('library',{echo:[],liquid:[],gravity:[]});
  function renderLibrary(){
    const list=$('presetList');
    list.replaceChildren();
    $('presetStatus').textContent='仅保存在此浏览器，适用于'+labels[mode]+'。';
    for(const item of library[mode]){
      const row=document.createElement('div'),label=document.createElement('span');
      row.className='preset';label.textContent=item.title;label.title=item.title;
      const use=document.createElement('button'),remove=document.createElement('button');
      use.textContent='应用';remove.textContent='删除';
      use.onclick=()=>{
        finish();change('preset',{...item.params,name:p.name});finish();
        goStart();tell('已应用预设 · '+item.title);
      };
      remove.onclick=()=>{
        if(remove.textContent!=='确认删除'){
          remove.textContent='确认删除';setTimeout(()=>remove.textContent='删除',3500);return;
        }
        const next={...library,[mode]:library[mode].filter(entry=>entry!==item)};
        if(saveLocal('library',next)){library[mode]=next[mode];renderLibrary()}
      };
      row.append(label,use,remove);list.append(row);
    }
  }
  $('savePreset').onclick=()=>{
    const title=$('presetName').value.trim();
    const status=$('presetStatus');
    if(!title){status.textContent='请先填写预设名称。';$('presetName').focus();return}
    if(library[mode].some(i=>i.title===title)){status.textContent='名称已存在，请输入其他名称。';$('presetName').focus();return}
    const next={...library,[mode]:[...library[mode],{title,params:{...p}}]};
    if(saveLocal('library',next)){
      library[mode]=next[mode];$('presetName').value='';renderLibrary();tell('预设已保存');
    }
  };
  $('presetName').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('savePreset').click()}};

  const drafts={};
  for(const key of Object.keys(presets)){
    drafts[key]={values:{...presets[key],...read('drafts',{})[key]},undo:[],redo:[],time:0};
  }
  let mode='liquid',art,p=drafts.liquid.values,undo=[],redo=[],pending=0;
  // One cycle lasts 2–24 seconds. Keep the original seek and export precision.
  const secondsLabel=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
  const runningLabel=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
  function updateClock(){
    const duration=6/p.speed;
    const now=(playing ? runningLabel : secondsLabel).format(fraction*duration);
    const end=secondsLabel.format(duration);
    if($('at').textContent===now && $('end').textContent===end)return;
    $('at').textContent=now;
    $('end').textContent=end;
    $('seek').setAttribute('aria-valuetext',now+' 秒，共 '+end+' 秒');
  }
  let fraction = 0,playing = !reduce.matches,looping = true,lastTime,frame;
  let focused=false,zoom=2,settled,errorTimer,noticeTimer,activeKey='',resume=false;
  const zoomLevels=[.5,.75,1,1.25,1.5,2];
  function tell(message){
    $('notice').textContent=message;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>{$('notice').textContent=''},2600);
  }
  // Keep the text off the URL. History state restores this tab after a reload.
  function remember(){
    const closed=sections.filter(s=>!s.open).map(s=>s.id);
    const anchor='#'+mode;
    const templates={echo:drafts.echo.values,gravity:drafts.gravity.values,liquid:drafts.liquid.values};
    $('saveState').textContent=saveLocal('drafts',templates)?'已保存到本机':'仅当前页面';
    saveLocal('last',mode);
    try {history.replaceState({mode,closed},'',anchor)}
    catch {/* Some local file viewers disallow state replacement. */}
  }
  function finish(){
    activeKey='';
    clearTimeout(settled);
    remember();
  }
  function change(key,patch){
    if(Object.entries(patch).every(([name,value])=>p[name]===value)) return;
    if(activeKey!==key){
      undo.push({...p});
      if(undo.length>80)undo.shift();
    }
    redo.length=0;
    Object.assign(p,patch);
    $('saveState').textContent='编辑中';
    activeKey=key;
    clearTimeout(settled);
    settled=setTimeout(finish,550);
    refresh(key);
  }
  function step(from,to) {
    if(!from.length)return;
    to.push({...p});
    Object.assign(p,from.pop());
    finish();refresh();
  }
  function reset(){
    finish();
    change('reset',{...presets[mode],name:p.name});
    finish();
    fraction=0;lastTime=undefined;paint();
    tell('已重置 '+mode.toUpperCase()+'，可撤销');
  }
  function error(message=''){
    clearTimeout(errorTimer);
    $('textError').textContent=message;
    if(message && p.copy.trim()) errorTimer=setTimeout(()=>{$('textError').textContent=''},3000);
  }
  // Only mark interior positions. The thumb and the time readout identify the ends.
  const ruler=$('ruler');
  function markTime(speed){
    if(ruler.dataset.speed===String(speed))return;
    ruler.dataset.speed=speed;
    const duration=6/speed;
    const major=duration<=8 ? 1 : duration<=16 ? 2 : 4;
    const marks=[];
    for(let i=1;i*major/2<duration-.01;i++){
      const tick=document.createElement('span');
      tick.className=i%2 ? 'minor' : 'major';
      tick.style.left=(i*major/2)/duration*100+'%';
      marks.push(tick);
    }
    ruler.replaceChildren(...marks);
  }
  function refresh(editing){
    markTime(p.speed);
    for(const key of ['name','copy','font',...colors]) {
      if($(key).value!==p[key]) $(key).value=p[key];
    }
    for(const key of colors){
      $(key).parentElement.style.setProperty('--swatch',p[key]);
      $(key).title=p[key].toUpperCase();
      const hex=$(key+'Hex');
      if(hex && editing!==hex.id)hex.value=$(key).title;
      if(hex)hex.parentElement.hidden=key==='paper' && p.background==='clear';
    }
    for(const k of ['align','ratio','background','waveSign'])if(k in p)$(k).value=p[k];
    const clear=p.background==='clear',gradient=p.background==='gradient';
    $('backdropFields').hidden=!gradient;
    $('paper').parentElement.hidden=clear;
    $('bgHint').textContent=clear?'棋盘格用于预览透明区域。':gradient?'渐变从「颜色」中的背景色开始。':'在「颜色」中修改背景色。';
    const surface=document.querySelector('.surface');
    surface.dataset.ratio=p.ratio;
    surface.classList.toggle('clear',clear);
    const [w,h]=dimensions(p.ratio,1080);
    surface.style.setProperty('--ratio',w/h);
    document.querySelector('.dimension').textContent=w+' × '+h;
    for(const key of ['opacity','falloff']){
      $(key).disabled=$(key+'Value').disabled=p.pairs===0;
      $(key).parentElement.classList.toggle('inactive',p.pairs===0);
    }
    $('drift').disabled=$('driftValue').disabled=p.beads===0;
    $('drift').parentElement.classList.toggle('inactive',p.beads===0);
    for(const key of numbers){
      if(!(key in p))continue;
      const slider=$(key);
      const field=$(key+'Value');
      slider.value=p[key];
      slider.style.setProperty('--pos',100*(p[key]-slider.min)/(slider.max-slider.min)+'%');
      slider.setAttribute('aria-valuetext',p[key]+field.nextElementSibling.textContent);
      if(editing!==field.id)field.value=p[key];
    }
    $('gap').disabled=$('gapValue').disabled=p.pairs===0;
    $('gap').parentElement.classList.toggle('inactive',p.pairs===0);
    $('undo').disabled=!undo.length;
    $('redo').disabled=!redo.length;
    const empty=!p.copy.trim();
    $('empty').textContent=art.error || '输入文字以预览海报';
    $('empty').hidden=!empty && !art.error;
    $('export').disabled=empty || !!art.error;
    $('copy').setAttribute('aria-invalid',String(empty));
    $('count').textContent=createEcho.symbols(p.copy).length+' / 24';
    $('poster').setAttribute('aria-label',(p.copy.trim() || '空白')+'，'+labels[mode]+'动态海报');
    if(!editing || editing==='copy' || editing==='reset') error(empty?'输入文字后即可预览并导出。':'');
    if(editing && editing!=='reset'){
      if(!pending)pending=requestAnimationFrame(()=>{pending=0;art.set(p);if(!playing)paint()});
    }else{
      flush();
      paint();
    }
  }
  function flush(){
    cancelAnimationFrame(pending);
    pending=0;art.set(p);
  }
  function selectTemplate(next,initial=false){
    if(!initial && mode===next)return;
    const hasGravity=next==='gravity';
    if(!initial){
      finish();
      drafts[mode].time=fraction;
      // Each template owns its text, controls, document name and undo history.
      $('poster').id=mode+'Poster';
      $(mode+'Poster').hidden=true;
      $(next+'Poster').id='poster';
      $('poster').hidden=false;
    }
    mode=next;
    $('currentTitle').textContent=labels[next];
    document.body.dataset.template=mode;
    for(const type of Object.keys(presets)){
      const button=$('pick-'+type);
      button.setAttribute('aria-pressed',String(type===mode));
      if(type===mode)button.parentElement.setAttribute('aria-current','true');
      else button.parentElement.removeAttribute('aria-current');
    }
    $('font').querySelector('[value=custom]').hidden=!hasGravity;
    $('font').querySelector('[value=metal]').hidden=mode!=='liquid';
    $('inkLabel').textContent=hasGravity?'粒子':mode==='liquid'?'金属':'主字';
    $('silverLabel').textContent=mode==='liquid'?'边光':'残影';
    $('mainHex').setAttribute('aria-label',$('inkLabel').textContent+'十六进制色值');
    $('silverHex').setAttribute('aria-label',$('silverLabel').textContent+'十六进制色值');
    if(!engines[mode]){
      const factory={echo:createEcho,gravity:createGravity,liquid:createLiquid};
      try{engines[mode]=makeComposition($('poster'),mode,factory[mode])}
      catch(e){
        if(mode!=='liquid')throw e;
        console.warn(e);
        engines[mode]={error:'液态金属需要 WebGL 2 和浮点渲染支持，请启用硬件加速后刷新。',set(){},draw(){}};
      }
    }
    art=engines[mode];
    $('presetName').value='';renderLibrary();
    ({values:p,undo,redo,time:fraction}=drafts[mode]);
    lastTime=undefined;
    refresh();
    if(!initial)remember();
  }
  $('pick-echo').onclick=()=>selectTemplate('echo');
  $('pick-liquid').onclick=()=>selectTemplate('liquid');
  $('pick-gravity').onclick=()=>selectTemplate('gravity');
  function paint(){
    if(pending)flush();
    $('seek').value=Math.round(fraction*10000);
    $('seek').style.setProperty('--pos',fraction*100+'%');
    updateClock();
    if(p.copy.trim())art.draw(fraction);
  }
  function tick(ts){
    if(!playing || document.hidden)return;
    if(lastTime!==undefined)fraction+=Math.max(0,ts-lastTime)*p.speed/6000;
    lastTime=ts;
    if(fraction>=1){
      if(looping)fraction%=1;
      else {fraction=1;setPlaying(false);paint();return}
    }
    paint();
    frame=requestAnimationFrame(tick);
  }
  function iconButton(id,icon,label){
    $(id).querySelector('use').setAttribute('href','#i-'+icon);
    $(id).title=label;
    $(id).setAttribute('aria-label',label);
  }
  function setPlaying(on) {
    cancelAnimationFrame(frame);
    lastTime=undefined;
    playing=on;
    updateClock();
    if(on && fraction>=1)fraction=0;
    workspace.classList.toggle('is-paused',!playing);
    $('live').textContent=playing?'实时预览':'已暂停';
    iconButton('play',playing?'pause':'play',playing?'暂停':'播放');
    if(playing && !document.hidden)frame=requestAnimationFrame(tick);
  }
  function goStart(){fraction=0;lastTime=undefined;paint()}
  function handleText(){
    const chars=createEcho.symbols($('copy').value);
    const next=chars.slice(0,24).join('');
    if(chars.length>24)$('copy').value=next;
    change('copy',{copy:next});
    if(chars.length>24)error('单行最多 24 个字符，已保留前 24 个。');
  }
  for(const key of ['main','silver','paper']){
    const hex=$(key+'Hex');
    hex.addEventListener('focus',()=>hex.select());
    hex.addEventListener('input',()=>{
      const value=hex.value.trim().replace(/^#/,'');
      if(/^[0-9a-f]{6}$/i.test(value))change(hex.id,{[key]:'#'+value.toLowerCase()});
    });
    hex.addEventListener('blur',()=>{
      if(!/^#?[0-9a-f]{6}$/i.test(hex.value.trim()))tell('请输入六位色值，例如 #B5FF26。已恢复上次有效颜色。');
      hex.value=p[key].toUpperCase();
      finish();
    });
  }
  for(const id of ['ratio','align','background','waveSign']){
    $(id).onchange=()=>{
      change(id,{[id]:id==='waveSign'?+$(id).value:$(id).value});
      finish();if(id==='ratio')scale(2);
    };
  }
  $('copy').addEventListener('input',e=>{if(!e.isComposing)handleText()});
  $('copy').addEventListener('compositionend',handleText);
  $('name').addEventListener('input',e=>{if(!e.isComposing)change('name',{name:e.target.value})});
  $('name').addEventListener('blur',()=>{change('name',{name:$('name').value.trim()||defaults.name});finish()});
  for(const key of ['font',...colors]){
    $(key).addEventListener('input',()=>change(key,{[key]:$(key).value}));
    $(key).addEventListener('change',()=>{change(key,{[key]:$(key).value});finish()});
  }
  for(const key of numbers) {
    const slider=$(key), field=$(key+'Value');
    const min=+slider.min,max=+slider.max,increment=+slider.step;
    function normal(n) {
      return +Math.min(max,Math.max(min,Math.round(n/increment)*increment)).toFixed(2);
    }
    slider.addEventListener('input',()=>change(key,{[key]:+slider.value}));
    slider.addEventListener('change',finish);
    for(const input of [slider,field]){
      if(!input.name){input.name=input.id;input.autocomplete='off'}
    }
    field.addEventListener('focus',()=>field.select());
    field.addEventListener('input',()=>{
      if(field.value!=='' && +field.value>=min && +field.value<=max)
        change(field.id,{[key]:normal(+field.value)});
    });
    field.addEventListener('blur',()=>{
      if(field.value!=='')change(field.id,{[key]:normal(+field.value)});
      finish();refresh();
    });
  }
  const closed=history.state?.closed??[];
  for(const section of sections){
    if(closed.includes(section.id))section.open=false;
    section.addEventListener('toggle',remember);
  }
  $('undo').onclick=()=>step(undo,redo);
  $('redo').onclick=()=>step(redo,undo);
  $('reset').onclick=reset;
  $('play').onclick=()=>setPlaying(!playing);
  $('start').onclick=goStart;
  $('loop').onclick=()=>{
    looping=!looping;
    $('loop').setAttribute('aria-pressed',String(looping));
    tell(looping?'循环播放':'播放至末帧后暂停');
  };
  $('seek').addEventListener('pointerdown',()=>{resume=playing;setPlaying(false)});
  $('seek').addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey)return;
    e.preventDefault();
    setPlaying(false);
    const seconds=e.shiftKey ? 0.5 : 1/30;
    const delta=(e.key==='ArrowLeft'?-1:1)*seconds*p.speed/6;
    fraction=e.key==='Home'?0:e.key==='End'?1:Math.min(1,Math.max(0,fraction+delta));
    paint();
  });
  $('seek').addEventListener('input',()=>{
    fraction=+$('seek').value/10000;
    lastTime=undefined;paint();
  });
  function releaseSeek(){if(resume){resume=false;setPlaying(true)}}
  window.addEventListener('pointerup',releaseSeek);
  window.addEventListener('pointercancel',releaseSeek);
  document.addEventListener('visibilitychange',()=>setPlaying(playing));
  reduce.addEventListener('change',e=>{if(e.matches)setPlaying(false)});
  function scale(i){
    zoom=Math.max(0,Math.min(i,zoomLevels.length-1));
    $('stage').style.setProperty('--zoom',zoomLevels[zoom]);
    $('fit').textContent=zoom===2?'适应':Math.round(zoomLevels[zoom]*100)+'%';
    $('zoomIn').disabled=zoom===zoomLevels.length-1;
    $('zoomOut').disabled=zoom===0;
    requestAnimationFrame(()=>{
      const el=$('stage');
      const left=(el.scrollWidth-el.clientWidth)/2,top=(el.scrollHeight-el.clientHeight)/2;
      el.scrollTo(left,top);
    });
  }
  $('fit').onclick=()=>scale(2);
  $('zoomIn').onclick=()=>scale(zoom+1);
  $('zoomOut').onclick=()=>scale(zoom-1);
  function focusMode(){
    focused=!focused;
    document.body.classList.toggle('focus-view',focused);
    iconButton('expand',focused?'shrink':'expand',focused?'退出专注预览':'专注预览');
    $('expand').setAttribute('aria-pressed',String(focused));
    scale(2);
    $('expand').focus({preventScroll:true});
  }
  $('expand').onclick=focusMode;
  $('keys').onclick=()=>$('shortcuts').showModal();
  $('dismiss').onclick=()=>$('shortcuts').close();
  const modal=$('output');
  let job=null,wasPlaying=false;
  function dimensions(ratio,short){
    const long=Math.round(short*16/9);
    return ratio==='wide'?[long,short]:ratio==='tall'?[short,long]:[short,short];
  }
  const caps=Promise.all(['webm','mp4'].map(async format=>{
    const ok=await posterVideo.supported(format,1080,1080,30);
    const opt=$('format').querySelector('[value='+format+']');
    opt.hidden=opt.disabled=!ok;
    return ok;
  }));
  function describe(){
    const movie=$('format').value!=='png';
    $('movieOptions').hidden=!movie;
    const seconds=+$('duration').value,fps=+$('fps').value;
    const n=Math.round(seconds*fps);
    const hint=p.background==='clear'?'透明区域将铺 #080808 黑底。':'';
    $('description').textContent=movie?
      '完整播放一轮 · '+n+' 帧 · '+secondsLabel.format(n/fps)+' 秒。'+hint:
      '保存当前帧'+(p.background==='clear'?'，保留透明通道。':'。');
    $('saveFile').textContent='导出 '+({webm:'WebM',mp4:'MP4',png:'PNG'})[$('format').value];
    $('exportState').textContent='';
    $('progress').hidden=true;
  }
  for(const id of ['format','fps','duration','resolution'])$(id).onchange=describe;
  function feedback(message,bad=false){
    $('exportState').dataset.error=String(bad);
    $('exportState').textContent=message;
  }
  function download(){
    if(modal.open||art.error||!p.copy.trim())return;
    wasPlaying=playing;setPlaying(false);
    if(pending)flush();
    paint();
    $('format').value='png';
    $('resolution').replaceChildren(...[1080,720,540].map(s=>new Option(dimensions(p.ratio,s).join(' × '),s)));
    const seconds=6/p.speed;
    $('duration').replaceChildren(new Option('跟随速度 · '+secondsLabel.format(seconds)+' 秒',seconds),
      ...[2,3,4,6,8,10,12,18,24].filter(t=>t!==seconds).map(s=>new Option(s+' 秒',s)));
    describe();modal.showModal();
    caps.then(ok=>{if(!ok.some(Boolean))feedback('此浏览器没有可用的视频编码器，仍可导出 PNG。',true)});
  }
  function cancelOutput(){
    if(job){job.abort();feedback('正在取消…')}
    else modal.close();
  }
  $('cancelExport').onclick=$('closeOutput').onclick=cancelOutput;
  modal.oncancel=e=>{e.preventDefault();cancelOutput()};
  modal.onclose=()=>{setPlaying(wasPlaying&&!reduce.matches)};
  function busy(active){
    $('options').disabled=$('saveFile').disabled=active;
    $('cancelExport').textContent=active?'取消导出':'关闭';
    $('progress').hidden=!active;
    $('progress').value=0;
  }
  $('saveFile').onclick=async()=>{
    if(job)return;
    job=new AbortController();
    const signal=job.signal,format=$('format').value,video=format!=='png';
    const [w,h]=dimensions(p.ratio,+$('resolution').value);
    const fps=+$('fps').value,frames=Math.round(fps*+$('duration').value);
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const out=canvas.getContext('2d');
    out.imageSmoothingQuality='high';
    busy(true);
    let complete=false;
    try{
      feedback('正在准备画面…');
      const render=async time=>{
        signal.throwIfAborted();
        await art.render(time);
        signal.throwIfAborted();
        if(video && p.background==='clear'){out.fillStyle='#080808';out.fillRect(0,0,w,h)}
        else out.clearRect(0,0,w,h);
        out.drawImage($('poster'),0,0,w,h);
      };
      const progress=(i,n)=>{
        const pct=Math.floor(i*99/n);
        $('progress').value=pct;
        feedback(i===n?'正在封装视频…':'正在编码  '+pct+'%  ·  '+i+' / '+n+' 帧');
      };
      let blob;
      if(video){
        const particles=mode==='gravity';
        if(!await posterVideo.supported(format,w,h,fps,particles))throw Error('此尺寸与帧率组合不可用，请降低帧率或更换格式。');
        blob=await posterVideo.encode({format,canvas,fps,frames,render,progress,signal,particles});
      }else{
        await render(fraction);
        $('progress').value=65;
        blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      }
      signal.throwIfAborted();
      if(!blob?.size)throw Error('没有生成文件，请更换尺寸后重试。');
      const clean=p.name.trim().replace(/[\\/:*?"<>|]/g,'_').replace(/[. ]+$/,'')||defaults.name;
      const a=document.createElement('a');
      a.download=clean+'-'+mode.toUpperCase()+'.'+format;
      a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      $('progress').value=100;complete=true;
    }catch(e){
      feedback(signal.aborted?'已取消，未保存文件。':'导出失败 · '+e.message,!signal.aborted);
    }finally{
      paint();job=null;busy(false);
      if(complete){modal.close();tell('已导出 '+w+' × '+h+' · '+format.toUpperCase())}
    }
  };
  $('export').onclick=download;
  document.addEventListener('keydown',e=>{
    if($('conflict').open || e.isComposing || modal.open || $('shortcuts').open || e.altKey)return;
    const key=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey) && key==='s'){e.preventDefault();download();return}
    const textField=e.target.matches('input:not([type=range]),select,textarea');
    if(textField) {
      if(key==='enter' && !e.target.matches('select,input[type=color]'))e.target.blur();
      return;
    }
    if(e.ctrlKey||e.metaKey){
      if(key==='z'||key==='y'){
        e.preventDefault();
        if(e.shiftKey || key==='y')step(redo,undo);else step(undo,redo);
      }
      return;
    }
    if(e.repeat)return;
    if(key==='f' || (focused && key==='escape'))focusMode();
    if(key==='?')$('shortcuts').showModal();
    if(key==='home' && !e.target.matches('input')){e.preventDefault();goStart()}
    if(key===' ' && !e.target.closest('button,summary,input,select,a')){
      e.preventDefault();setPlaying(!playing);
    }
  });
  window.addEventListener('pagehide',()=>{if(activeKey)finish()});
  const target=location.hash.slice(1);
  const requested=target==='trial'?recall('incoming',null):null;
  const restored=requested?.mode||target||read('last','liquid');
  const initialMode=Object.hasOwn(presets,restored)?restored:'liquid';
  // The template rail replaces the wide preset shelf on narrow devices.
  const narrow=matchMedia('(max-width:960px)');
  function movePreset(){
    if(narrow.matches)$('editor').append($('saved'));
    else $('keys').before($('saved'));
  }
  movePreset();narrow.addEventListener('change',movePreset);
  const compact=matchMedia('(max-width:730px)');
  const docInfo=document.querySelector('.document');
  function placeName(){
    if(compact.matches)$('editor').append(docInfo);
    else document.querySelector('.actions').before(docInfo);
  }
  placeName();compact.addEventListener('change',placeName);
  if(recall('position',null))$('home').href='index.html#resume';
  if(initialMode!=='liquid'){
    $('poster').hidden=true;$('poster').id='liquidPoster';
    $(initialMode+'Poster').id='poster';$('poster').hidden=false;
  }
  selectTemplate(initialMode,true);
  if(requested && requested.mode===mode && !art.error){
    const incoming={...presets[mode],...requested.patch};
    const changed=Object.keys(presets[mode]).some(k=>p[k]!==presets[mode][k]);
    const differs=Object.keys(incoming).some(k=>p[k]!==incoming[k]);
    const useTrial=()=>{change('trial',incoming);finish();goStart();tell('已带入首页试写')};
    if(changed && differs){
      const dialog=$('conflict');
      $('originalText').textContent='当前「'+(p.copy||'空文案')+'」　／　试写「'+incoming.copy+'」';
      $('keep').onclick=()=>dialog.close();
      $('useTrial').onclick=()=>{
        const title='草稿 · '+(p.copy||'空文案').slice(0,10)+' · '+new Date().toLocaleTimeString('zh-CN');
        const next={...library,[mode]:[...library[mode],{title,params:{...p}}]};
        if(!saveLocal('library',next)){
          $('originalText').textContent='本机存储不可用，无法备份。请继续原稿。';return;
        }
        library[mode]=next[mode];renderLibrary();dialog.close();useTrial();
      };
      dialog.showModal();
    }else if(differs)useTrial();
  }
  if(requested)stash('incoming',null);
  remember();
  setPlaying(playing);
  // Restore the newest drafts when returning to an older history entry.
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
