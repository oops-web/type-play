// Temporary exhibit inputs. No pointer samples are stored in a draft.
function bindExhibit(s,activate,reduced){
  const el=s.art;
  let state=null,touch=null,active=false,pending=null;
  const marker=document.createElement('i');
  marker.className='contact';marker.ariaHidden='true';el.append(marker);
  const wake=()=>{active=true;activate()};
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  function point(e,tap){
    if(s.failed)return;
    if(!el.classList.contains('ready')){
      if(!tap)pending={clientX:e.clientX,clientY:e.clientY};
      return;
    }
    const rect=s.canvas.getBoundingClientRect();
    const x=1080*(e.clientX-rect.left)/rect.width;
    const y=1080*(e.clientY-rect.top)/rect.height;
    const now=performance.now();
    if(!state||state.mode!==s.mode||state.leave&&now-state.leave>340){
      state={x,y,ox:x,oy:y,tx:x,ty:y,vx:0,vy:0,speed:0,mode:s.mode,amount:0,
        begin:now,last:now-16,moved:now,history:[]};
    }
    const a=state;
    a.tx=x;a.ty=y;a.leave=tap?now+165:0;a.moved=now;
    if(tap){a.speed=.86;a.vy=-.35}
    if(!tap){
      marker.style.left=x/10.8+'%';marker.style.top=y/10.8+'%';
      el.classList.add('tracking');
    }
    wake();
  }
  function leave(){
    pending=null;
    el.classList.remove('tracking');
    if(state&&!state.leave){state.leave=performance.now();wake()}
  }
  function clear(){
    el.classList.remove('tracking');
    if(state)s.dirty=true;
    state=touch=pending=null;active=false;
  }
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&e.isPrimary)touch={x:e.clientX,y:e.clientY,at:performance.now()};
    else if(e.isPrimary&&e.button===0)point(e,reduced.matches);
  });
  el.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'){
      if(touch&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>9)touch=null;
    }else if(!reduced.matches&&e.isPrimary)point(e,false);
  },{passive:true});
  el.addEventListener('pointerup',e=>{
    if(e.pointerType==='touch'&&touch&&performance.now()-touch.at<400)point(e,true);
    touch=null;
  });
  el.addEventListener('pointerleave',leave);
  el.addEventListener('pointercancel',()=>{touch=null;leave()});
  window.addEventListener('blur',leave);
  window.addEventListener('scroll',()=>{touch=null;leave()},{passive:true});
  window.addEventListener('resize',leave);
  function sample(now){
    const a=state;
    if(!a)return null;
    const dt=clamp(now-a.last,4,64);
    a.last=now;
    const release=a.leave?Math.max(0,now-a.leave):0;
    const gravity=s.mode==='gravity',echo=s.mode==='echo';
    const limit=gravity?1350:echo?1000:850;
    if(release>=limit){clear();return null}
    const follow=1-Math.exp(-dt/(gravity?24:52)),blend=1-Math.exp(-dt/55);
    a.ox=a.x;a.oy=a.y;
    a.x+=(a.tx-a.x)*follow;a.y+=(a.ty-a.y)*follow;
    const vx=(a.x-a.ox)/dt,vy=(a.y-a.oy)/dt;
    const mag=Math.max(1,Math.hypot(vx,vy)*.65);
    a.vx+=(vx/mag-a.vx)*blend;a.vy+=(vy/mag-a.vy)*blend;
    a.speed+=(Math.min(1,Math.hypot(vx,vy)*.8)-a.speed)*(1-Math.exp(-dt/(mag>1?40:150)));
    const target=release?0:1;
    a.amount+=(target-a.amount)*(1-Math.exp(-dt/(release?(gravity?55:145):66)));
    let pressure=a.amount;
    if(!gravity&&release)pressure*=Math.cos(release*.011)*Math.min(1,(limit-release)/180);
    const force={x:a.x,y:a.y,ox:a.ox,oy:a.oy,vx:a.vx,vy:a.vy,speed:a.speed,
      pressure,dt,owner:s.node.id,release};
    if(echo){
      // Sample pointer history by wall time, not by the number of frames rendered.
      const history=a.history;
      history.unshift({now,x:a.x,y:a.y,speed:a.speed,pressure});
      while(history.length>2&&history.at(-2).now<now-270)history.pop();
      const waves=force.waves=new Float32Array(20);
      for(let i=0;i<5;i++){
        const t=now-i*48;
        let j=0;
        while(j<history.length-1&&history[j+1].now>t)j++;
        const b=history[j],c=history[j+1]||b;
        const mix=clamp((b.now-t)/Math.max(1,b.now-c.now),0,1);
        waves.set(['x','y','speed','pressure'].map(k=>t<a.begin&&k==='pressure'?0:b[k]+(c[k]-b[k])*mix),4*i);
      }
    }
    // A still pointer may rest over a paused frame without running a loop.
    active=!!a.leave||now-a.moved<(gravity?920:760);
    return force;
  }
  function resume(){
    const saved=pending;pending=null;
    if(saved&&!reduced.matches&&el.matches(':hover'))point(saved,false);
  }
  return {sample,clear,leave,resume,get active(){return active}};
}
