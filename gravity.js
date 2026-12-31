/* TYPE PLAY / GRAVITY · all point positions originate in glyph alpha.
   The four path sets below are from Phase-02/03-GRAVITY/G-Intact.svg.
   Inline paths keep the approved glyphs available when opened via file://. */
function gravityEngine(canvas) {
  'use strict';
  const paths={
  "字": [
    "M0 141V64L26 38H132L151 0H224L205 38L185 58L233 38H331L360 67V127H299V89H62V112L33 141Z",
    "M76 114H288V153L214 214V220H151V185L189 160H76Z",
    "M0 215H360V239L331 268H0Z",
    "M150 260H214V326L180 360H95L135 320L80 360H54L107 307H150Z"
  ],
  "有": [
    "M0 91V37H185L165 57L213 37H360V63L332 91Z",
    "M130 0H201L185 37L165 57L175 53L154 112L104 186L0 269V192L57 145L97 85Z",
    "M115 114H306L340 148V326L306 360H231L263 328L219 360H190L234 316H279V159H130V360H69V178Z",
    "M121 181H286V224H121Z",
    "M121 246H286V289H121Z"
  ],
  "引": [
    "M4 5H196L230 39V150H76L68 198L48 218L96 198H230V321L196 355H62L102 315L47 355H12L67 300H168V253H2L22 96H168V60H4Z",
    "M288 28L316 0H356V326L322 360H288Z"
  ],
  "力": [
    "M0 130V72H202L182 92L230 72H321L355 106V324L321 358H187L228 317L172 358H136L192 302H291V130Z",
    "M135 0H202V72L182 92L198 86L202 96L182 200L124 285L0 360V285L76 238L119 175L135 92Z"
  ]
};
  const faces={
    custom:'900 260px "Arial Black","Noto Sans SC","Microsoft YaHei",sans-serif',
    black:'900 260px "Arial Black","Microsoft YaHei",sans-serif',
    impact:'400 260px Impact,"Microsoft YaHei",sans-serif',
    georgia:'700 260px Georgia,"Noto Serif SC",serif',
    mono:'700 260px Consolas,"Courier New","Microsoft YaHei",monospace',
    sans:'900 260px "Noto Sans SC","Microsoft YaHei",sans-serif',
    serif:'900 260px "Noto Serif SC",SimSun,serif',
    yahei:'700 260px "Microsoft YaHei",sans-serif'
  };
  const S=1080, N=180000, TAU=Math.PI*2;
  const ctx=canvas.getContext('2d',{alpha:true});
  const image=ctx.createImageData(S,S), pixels=new Uint32Array(image.data.buffer);
  const light=new Uint8Array(S*S);
  const palette=new Uint32Array(256);
  // Low frequency field shared by all glyphs at this resolution.
  const field=new Float32Array(320*320);
  for(let i=0;i<field.length;i++){
    const x=(i%320)*4,y=(i/320|0)*4;
    field[i]=.13*Math.sin(x*.024+y*.012)+.08*Math.sin(y*.04-x*.019)+.06*Math.cos(x*.058+y*.022);
  }
  const mask=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(256,256) : document.createElement('canvas');
  mask.width=mask.height=256;
  const pen=mask.getContext('2d',{willReadFrequently:true});
  const cache=new Map();
  const sat=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>x*x*(3-2*x);
  let seed=4107;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

  // Rasterize one glyph once, cache its ink pixels (not its outline rectangle).
  function glyph(ch,font) {
    const key=font+'|'+ch;
    if(cache.has(key))return cache.get(key);
    pen.clearRect(0,0,256,256);
    pen.save();
    pen.fillStyle=pen.strokeStyle='#fff';
    if(font==='custom' && paths[ch]){
      pen.translate(3,3);pen.scale(250/360,250/360);
      pen.lineJoin='round';pen.lineWidth=3;
      for(const d of paths[ch]){const path=new Path2D(d);pen.fill(path,'evenodd');pen.stroke(path)}
    }else{
      pen.font=faces[font];
      const m=pen.measureText(ch);
      const w=m.actualBoundingBoxRight+m.actualBoundingBoxLeft;
      const h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
      const z=248/Math.max(1,w,h);
      pen.translate(128,128);pen.scale(z,z);
      pen.fillText(ch,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,
        (m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    }
    pen.restore();
    const alpha=pen.getImageData(0,0,256,256).data;
    const ink=new Uint16Array(65536);
    let n=0,x0=256,y0=256,x1=0,y1=0;
    for(let j=0;j<65536;j++)if(alpha[j*4+3]>=128){
      ink[n++]=j;
      const x=j&255,y=j>>8;
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    }
    const g={ink:ink.slice(0,n),cx:(x1+x0+1)*.5,cy:(y1+y0+1)*.5,
      w:n?x1-x0+1:120,h:n?y1-y0+1:240};
    if(cache.size>=80)cache.delete(cache.keys().next().value);
    cache.set(key,g);
    return g;
  }

  // Random properties are persistent. A slider never re-rolls the point cloud.
  const floats=()=>new Float32Array(N);
  const pick=floats(),sample=floats(),threshold=floats(),travel=floats(),lat=floats(),drift=floats(),
    radius=floats(),lum=floats(),delay=floats(),hx=floats(),hy=floats(),bias=floats();
  const normal=()=>random()+random()+random()+random()-2;
  for(let i=0;i<N;i++){
    pick[i]=random();sample[i]=random();threshold[i]=random();
    travel[i]=Math.pow(random(),2.3)*(.48+.64*random());
    lat[i]=normal();drift[i]=normal();radius[i]=.51+1.08*Math.pow(random(),1.48);
    lum[i]=.56+random()*.44;delay[i]=random()*1.7-.85;
  }

  let p,shapeKey='',colorKey='',count=0,dx=0,dy=0;
  const bounds={w:24,h:24};
  function layout(chars) {
    if(!chars.length){count=0;return}
    const han=chars.some(s=>/\p{Script=Han}/u.test(s));
    const cols=han ? (chars.length===3?3:Math.ceil(Math.sqrt(chars.length))) :
      Math.ceil(chars.length/Math.ceil(chars.length/6));
    const lines=[];
    const gap=50+p.tracking;
    for(let i=0;i<chars.length;i+=cols){
      const row=chars.slice(i,i+cols);
      while(row.length && !row.at(-1).trim())row.pop();
      while(row.length && !row[0].trim())row.shift();
      if(!row.length)continue;
      const part=row.map(c=>glyph(c,p.font));
      const widths=part.map(g=>han?358:Math.min(350,273*g.w/g.h));
      const width=widths.reduce((a,b)=>a+b,0)+gap*(part.length-1);
      lines.push({part,widths,width});
    }
    const rows=lines.length;
    const height=358*rows+(gap-4)*(rows-1);
    const width=Math.max(...lines.map(l=>l.width));
    const fit=Math.min(1,850/width,800/height,934/(width+height*.225));
    const maxScale=Math.min(1015/(width+height*.225),971/(height+width*.119));
    const scale=p.size<=260 ? p.size/260*fit : fit+(p.size-260)/60*(Math.min(maxScale,fit*1.24)-fit);
    const cells=[];
    let total=0;
    lines.forEach(({part,widths,width},row)=>{
      let x=-width/2;
      part.forEach((g,k)=>{
        const cx=(x+widths[k]/2)*scale,cy=(-height/2+179+row*(358+gap-4))*scale;
        const unit=scale*(han?358/Math.max(g.w,g.h):358/g.h);
        const ux=han?unit:scale*widths[k]/g.w;
        const area=g.ink.length*ux*unit;
        total+=area;
        if(area)cells.push({g,cx,cy,ux,uy:unit,end:total});
        x+=widths[k]+gap;
      });
    });
    count=Math.min(N,Math.round(total*.61));
    let ex=6,ey=6;
    // Interleave glyphs, so any density prefix is representative of the whole title.
    for(let i=0;i<count;i++){
      const r=pick[i]*total;
      let k=0;
      while(k<cells.length-1 && r>=cells[k].end)k++;
      const c=cells[k],g=c.g;
      const j=g.ink[Math.min(g.ink.length-1,Math.floor(sample[i]*g.ink.length))];
      const a=( (j&255)+threshold[i]-g.cx )*c.ux;
      const b=( (j>>8)+((lum[i]-.56)/.44)-g.cy )*c.uy;
      const x=c.cx+a,y=c.cy+b;
      hx[i]=583+x-.225*y;hy[i]=624+y-.119*x;
      ex=Math.max(ex,Math.abs(hx[i]-600));
      ey=Math.max(ey,Math.abs(hy[i]-600));
      bias[i]=field[(hx[i]>>2)+320*(hy[i]>>2)];
    }
    // Grain coordinates are at 1200 units per 1080px. Use resting bounds
    // so dragging the type scale never needs a second worker pass.
    bounds.w=Math.ceil(ex*1.8)+12;
    bounds.h=Math.ceil(ey*1.8)+12;
  }

  // 8x8 subpixel offsets, 1/10 pixel radii. Reuse circular coverage instead
  // of drawing a Canvas path or a square sprite for every grain, every frame.
  const offsets=new Int32Array(33*64+1),taps=[],weights=[];
  for(let r=0;r<=32;r++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    offsets[r*64+y*8+x]=taps.length;
    for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
      const coverage=sat(r*.1+.5-Math.hypot(u+.5-(x+.5)/8,v+.5-(y+.5)/8));
      if(coverage>0){taps.push(v*S+u);weights.push(coverage)}
    }
  }
  offsets[offsets.length-1]=taps.length;
  const step=new Int16Array(taps),weight=new Float32Array(weights);
  function tint(){
    const rgb=s=>s.slice(1).match(/../g).map(v=>parseInt(v,16));
    const a=rgb(p.paper),b=rgb(p.main);
    for(let i=0;i<256;i++){
      const c=a.map((v,k)=>Math.round(v+(b[k]-v)*i/255));
      palette[i]=p.layer?(i<<24)|(b[2]<<16)|(b[1]<<8)|b[0]:0xff000000|(c[2]<<16)|(c[1]<<8)|c[0];
    }
  }
  // Project the actual ink onto the wind vector. A rippled front crosses
  // that span once per cycle. All times are seconds at 1x, never frame counts.
  const rank=floats(),stream=floats(),launch=floats(),turn=floats(),land=floats(),
    flight=floats(),cross=floats(),curl=floats();
  // Wind bands sampled every half unit, across the full canvas diagonal.
  const bands=new Float32Array(4096);
  for(let i=0;i<bands.length;i++){
    const v=(i-2048)*.5;
    bands[i]=.094*Math.sin(v*.036+.35)+.042*Math.sin(v*.081+1.02)+.024*Math.cos(v*.132);
  }
  let axisKey='',motionKey='',n=0;
  function project(){
    dx=Math.cos(p.direction*TAU/360);dy=-Math.sin(p.direction*TAU/360);
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<count;i++){
      const z=(hx[i]-583)*dx+(hy[i]-624)*dy;
      rank[i]=z;
      if(z<lo)lo=z;if(z>hi)hi=z;
    }
    const span=Math.max(1,hi-lo);
    for(let i=0;i<count;i++){
      const q=(hi-rank[i])/span;
      // Neighbours share the broad undulations but break free at distinct times.
      rank[i]=Math.max(0,q+.32*bias[i]+(.119*delay[i]+.028*lat[i])*(p.noise/50));
      const v=(hy[i]-624)*dx-(hx[i]-583)*dy;
      stream[i]=bands[Math.round(v*2)+2048];
    }
  }
  const pull=floats();
  function schedule(){
    // Near full release, spend the extra energy on travel instead of
    // advancing a front that has already reached the far edge of the ink.
    const release=(100-p.gather)/34;
    const depth=Math.min(1.32,p.depth/100*.81*Math.pow(p.reach/270,.62)*Math.pow(release,release>1?.43:.76));
    const jitter=p.noise/50;
    const range=p.reach*(1+.27*Math.max(0,release-1));
    for(let i=0;i<count;i++){
      const q=rank[i]/(depth||1);
      if(!depth || q>=1){launch[i]=7;continue}
      launch[i]=.8+2.28*q;
      turn[i]=3.56+.23*delay[i]+.26*bias[i];
      land[i]=Math.min(5.995,5.84-1.53*q+.18*delay[i]+.30*bias[i]+.08*travel[i]);
      const loose=smooth(sat((1-q)*3.2));
      const d=range*loose*(.21+2.24*travel[i]+.44*threshold[i])*(1.22-.31*q+.64*bias[i]);
      flight[i]=d;
      // Attraction bends the path towards the wind axis, independently of release depth.
      const normal=(hy[i]-624)*dx-(hx[i]-583)*dy;
      cross[i]=d*((.095+.12*travel[i])*lat[i]*jitter+.28*bias[i]+stream[i]);
      pull[i]=normal*d/(d+190);
      curl[i]=d*(.079*drift[i]*jitter+.39*bias[i]+.74*stream[i]+.082);
    }
  }
  function set(next){
    p=next;
    const c=p.main+p.paper+p.layer;
    if(c!==colorKey){tint();colorKey=c}
    const key=JSON.stringify([p.copy,p.font,p.size,p.tracking]);
    if(key!==shapeKey){layout(p.chars);shapeKey=key;owner=null}
    const axis=key+'|'+p.direction+'|'+p.noise;
    if(axis!==axisKey){project();axisKey=axis}
    const motion=[axis,p.gather,p.reach,p.depth].join('|');
    if(motion!==motionKey){schedule();motionKey=motion}
    const coverage=Math.min(1,Math.pow(2.2/p.radius,1.55));
    n=Math.round(count*p.density/100*coverage);
  }

  function grain(target,u,v,r,energy){
      const edge=Math.min(u-52,1148-u,v-52,1148-v);
      if(edge<=0)return;
      const alpha=energy*smooth(sat(edge/135));
      const px=(u*7.2)|0,py=(v*7.2)|0;
      const base=(py>>3)*S+(px>>3);
      const rad=Math.max(2,Math.min(32,(r+.5)|0));
      const stamp=(rad<<6)+((py&7)<<3)+(px&7);
      const end=offsets[stamp+1];
      for(let a=offsets[stamp];a<end;a++){
        const dst=base+step[a],value=target[dst];
        target[dst]=value+(255-value)*weight[a]*alpha+.5;
      }
  }

  // Each grain has a displacement relative to its current point on the
  // six-second trajectory. No extra emitters or secondary layer.
  let displacements,owner=null;
  function draw(t,hand){
    const angle=(t%1)*TAU,time=(t%1)*6;
    const scatter=Math.tan(p.fan*Math.PI/180)/Math.tan(25*Math.PI/180);
    const strength=(p.attraction-50)/65;
    const sin=.48*Math.sin(angle),cos=.48*Math.cos(angle),dot=p.radius*5;
    light.fill(0);
    if(hand){
      displacements??=new Float32Array(N*4);
      if(owner!==hand.owner)displacements.fill(0);
      owner=hand.owner;
    }else owner=null;
    const x0=hand?hand.ox/0.9:0,y0=hand?hand.oy/0.9:0;
    const sx=hand?hand.x/0.9-x0:0,sy=hand?hand.y/0.9-y0:0;
    const inv=1/Math.max(1,sx*sx+sy*sy);
    const radius0=hand?176+hand.speed*36:0;
    const stepTime=hand?hand.dt*.001:0;
    const decay=Math.exp(-stepTime*6.5),attack=Math.exp(-stepTime*21);
    const field=displacements;
    const windX=dx,windY=dy;
    function move(i,x,y,size,energy,mobility){
      const k=i*4,rx=x-x0,ry=y-y0;
      const along=Math.min(1,Math.max(0,(rx*sx+ry*sy)*inv));
      const a=rx-along*sx,b=ry-along*sy,r2=a*a+b*b;
      let dx=field[k],dy=field[k+1],vx=field[k+2],vy=field[k+3];
      if(r2>radius0*radius0&&Math.abs(dx)+Math.abs(dy)+Math.abs(vx)+Math.abs(vy)<.02){
        grain(light,x,y,size,energy);return;
      }
      let gx=0,gy=0;
      if(r2<radius0*radius0&&hand.pressure>.002){
        const len=Math.sqrt(r2+.01);
        // Follow the brush across the strokes, then break into narrow streams
        // along the same wind axis as the original erosion. Avoid a radial rim.
        const across=b*windX-a*windY;
        const falloff=(len+.24*Math.abs(across))/radius0;
        const w=smooth(sat((1-falloff)*1.18+(.55*bias[i]+.21*delay[i])*sat((1-falloff)*4)))*hand.pressure*mobility;
        const f=w*(102+85*threshold[i]+182*travel[i]+58*hand.speed);
        const split=across/(Math.abs(across)+14);
        const lateral=.41*split+.24*lat[i]+stream[i]+.35*bias[i];
        gx=f*(windX-windY*lateral+.48*hand.vx+.10*drift[i]);
        gy=f*(windY+windX*lateral+.48*hand.vy);
      }
      // Analytic damped spring: fast release, slower curved return. Integrate
      // in seconds so Worker throughput does not control the flight distance.
      const hit=gx*gx+gy*gy>12,omega=hit?21:6.5,atten=hit?attack:decay;
      const ax=dx-gx,ay=dy-gy;
      const u=vx+omega*ax,v=vy+omega*ay;
      dx=gx+(ax+u*stepTime)*atten;dy=gy+(ay+v*stepTime)*atten;
      const bend=hit?0:stepTime*11;
      field[k]=dx;field[k+1]=dy;
      field[k+2]=(vx-omega*u*stepTime)*atten-dy*bend;
      field[k+3]=(vy-omega*v*stepTime)*atten+dx*bend;
      const d=Math.sqrt(dx*dx+dy*dy);
      const tail=1/(1+d*.0032);
      grain(light,x+dx,y+dy,size*(.4+.6*tail),energy*tail);
    }
    // Each sample is drawn exactly once. There is no backing layer.
    for(let i=0;i<n;i++){
      const x=hx[i]+sin*lat[i]-cos*drift[i],y=hy[i]+cos*lat[i]+sin*drift[i];
      if(time<=launch[i] || time>=land[i]){
        if(hand)move(i,x,y,dot*radius[i],lum[i],1);
        else grain(light,x,y,dot*radius[i],lum[i]);
        continue;
      }
      const out=time<turn[i];
      let u=out ? (time-launch[i])/(turn[i]-launch[i]) :
        (land[i]-time)/(land[i]-turn[i]);
      // The outward gust and the inward arc meet with zero radial speed.
      // Signed transverse curvature takes the grain home by a different path.
      if(!out && p.returnRate!==100)u=u/(u+(1-u)*p.returnRate/100);
      const k=u*(1-u);
      const f=smooth(out ? u+.76*k*(1-u) : u-.89*k*u);
      const d=flight[i]*f;
      // Nonzero tangential velocity through the turn, continuous on both sides.
      const side=(cross[i]*scatter-pull[i]*strength)*f+((out?1:-1)*10*k*k+1.25*(turn[i]-time)*f)*curl[i];
      const scale=1/(1+d*.00265);
      if(hand)move(i,x+dx*d-dy*side,y+dy*d+dx*side,
        dot*radius[i]*(.28+.72*scale),lum[i]*(.14+.86*scale),scale);
      else grain(light,x+dx*d-dy*side,y+dy*d+dx*side,
        dot*radius[i]*(.28+.72*scale),lum[i]*(.14+.86*scale));
    }
    for(let i=0;i<pixels.length;i++)pixels[i]=palette[light[i]];
    ctx.putImageData(image,0,0);
    if(p.layer)return;
    ctx.fillStyle='#dce1e7';
    for(const x of [58,1022])for(const y of [58,1022]){
      ctx.fillRect(x-10,y-1,20,2);ctx.fillRect(x-1,y-10,2,20);
    }
  }
  function warmFonts(){
    pen.font=faces.custom;
    pen.measureText('Aa中文');
  }
  return {set,draw,warmFonts,bounds};
}

// This worker is built from local code so the studio works directly on file://.
// Transfer the rendered frame, never the full particle buffers.
function runGravityWorker(){
  const surface=new OffscreenCanvas(1080,1080);
  const engine=gravityEngine(surface);
  let first=true;
  self.onmessage=({data})=>{
    engine.set(data.state);
    engine.draw(data.time,data.hand);
    const bitmap=surface.transferToImageBitmap();
    self.postMessage({bitmap,bounds:engine.bounds},[bitmap]);
    if(first){
      first=false;
      setTimeout(engine.warmFonts,0);
    }
  };
}

function createGravity(canvas){
  let worker,local,ctx,state,active;
  const queue=[];
  function set(p){
    state={...p,chars:createEcho.symbols(p.copy.trim())};
    canvas.setAttribute('aria-label',p.copy.trim()+'，粒子引力海报');
  }
  function finishFrame(bounds){
    active.done(bounds);
    active=null;
    if(queue.length)start(queue.shift());
    else canvas.dataset.rendering='idle';
  }
  function start(job){
    active=job;
    canvas.dataset.rendering='busy';
    if(worker)worker.postMessage({state:job.state,time:job.time,hand:job.hand});
    else {
      local.set(job.state);
      local.draw(job.time,job.hand);
      finishFrame(local.bounds);
    }
  }
  function fallback(){
    worker?.terminate();
    worker=null;
    local=gravityEngine(canvas);
    if(active)start(active);
  }
  if(typeof OffscreenCanvas==='function' && typeof Worker==='function'){
    const source=gravityEngine.toString()+'\n('+runGravityWorker.toString()+')();';
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    try{
      worker=new Worker(url);
      ctx=canvas.getContext('2d',{alpha:true});
      worker.onmessage=({data})=>{
        // A transparent particle frame replaces every pixel of its predecessor.
        if(active.state.layer)ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(data.bitmap,0,0);
        data.bitmap.close();
        finishFrame(data.bounds);
      };
      worker.onerror=event=>{event.preventDefault();fallback()};
    }catch{fallback()}
    finally{URL.revokeObjectURL(url)}
  }else fallback();
  function draw(time,done,required=false,hand=null){
    const job={state,time,done,required,hand};
    if(!active)start(job);
    else {
      // Coalesce continuous input. Never drop a frame requested for export.
      if(queue.length && !queue[queue.length-1].required)queue.pop();
      queue.push(job);
    }
  }
  return {set,draw};
}
