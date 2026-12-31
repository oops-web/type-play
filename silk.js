/* TYPE PLAY 05-B V0.3.1. Adapted from the supplied React Bits PatternWaves
   (silk / dot). Native WebGL2: one height sample per grid cell, then point sprites.
   No React runtime, OGL, page capture, or access to the editor render targets. */
// Give the V0.3 lettering sequence and foreground renderer the first paint.
// Even synchronously requesting a second WebGL context can stall a cold page.
(() => {
  const first=new MutationObserver(check);
  first.observe(document.querySelector('main'),{subtree:true,attributes:true,attributeFilter:['class','hidden']});
  function check(){
    if(!document.querySelector('.artwork.ready,.exhibit .fallback:not([hidden])'))return;
    first.disconnect();
    requestAnimationFrame(()=>requestAnimationFrame(mountSilk));
  }
  check();
})();

function mountSilk(){
  'use strict';
  const canvas=document.getElementById('silk');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)return; // The original black base remains usable without WebGL.
  const pass=`#version 300 es
  void main(){
    vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
    gl_Position=vec4(p,0.,1.);
  }`;
  const field=`#version 300 es
precision highp float;
precision highp int;
uniform vec2 size;
uniform float pitch,unit,t;
uniform vec4 touch;
out vec4 fieldValue;
const vec2 uHeading=vec2(.838671,.544639);

const float FOLDS = 5.5;

uvec3 scramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

vec3 lattice(vec3 corner) {
  uvec3 h = scramble(uvec3(ivec3(corner) + 4096));
  return vec3(h & 65535u) / 32767.5 - 1.0;
}

float gradientNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = dot(lattice(i), f);
  float n100 = dot(lattice(i + vec3(1.0, 0.0, 0.0)), f - vec3(1.0, 0.0, 0.0));
  float n010 = dot(lattice(i + vec3(0.0, 1.0, 0.0)), f - vec3(0.0, 1.0, 0.0));
  float n110 = dot(lattice(i + vec3(1.0, 1.0, 0.0)), f - vec3(1.0, 1.0, 0.0));
  float n001 = dot(lattice(i + vec3(0.0, 0.0, 1.0)), f - vec3(0.0, 0.0, 1.0));
  float n101 = dot(lattice(i + vec3(1.0, 0.0, 1.0)), f - vec3(1.0, 0.0, 1.0));
  float n011 = dot(lattice(i + vec3(0.0, 1.0, 1.0)), f - vec3(0.0, 1.0, 1.0));
  float n111 = dot(lattice(i + vec3(1.0, 1.0, 1.0)), f - vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float surface(vec2 p, float t) {
  vec2 side = vec2(-uHeading.y, uHeading.x);
  float u = dot(p, uHeading);
  float v = dot(p, side);
  float bend = gradientNoise(vec3(v * 0.85, u * 0.3, t * 0.05)) * 1.7 + 0.4 * sin(v * 1.6 + t * 0.2);
  float phase = u * FOLDS + bend - t * 0.45;
  float swell = 0.6 + 0.4 * gradientNoise(vec3(u * 0.55 + 3.0, v * 0.45, t * 0.04));
  float fold = sin(phase) + 0.32 * sin(2.0 * phase + 1.3);
  float ripple = 0.16 * sin(u * FOLDS * 2.5 + bend * 1.9 - t * 0.9 + 2.1);
  return (fold + ripple) * swell;
}

void main(){
  vec2 xy=(gl_FragCoord.xy-3.)*pitch;
  vec2 p=(xy-size*vec2(.52,.5))/unit;
  p.y=-p.y;
  // A loose bias cut keeps the crest lines from travelling in lockstep.
  p.x+=.17*sin(1.94*p.y-t*.13+1.3)+.07*sin(2.7*p.y+1.4*p.x+t*.07);
  p.y+=.22*sin(1.86*p.x+t*.16);
  float h=surface(p+vec2(.26,.48),t);
  float wake=0.;
  if(touch.z>0.001){
    float d=length(xy-touch.xy);
    float front=d-touch.w*115.;
    wake=touch.z*exp(-front*front/4800.)*(1.-smoothstep(55.,180.,d));
    h+=.16*wake*cos(.091*front);
  }
  // Store subpixel height in two channels, including on devices without float targets.
  float v=clamp(h*.24+.5,0.,1.)*255.;
  fieldValue=vec4(floor(v)/255.,fract(v),wake,1.);
}`;

  const dots=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D heights;
uniform vec2 size;
uniform vec4 layoutY;
uniform vec2 stage;
uniform float pitch,unit,dpr,small,focus;
uniform int columns;
out vec4 ink;
out float radius;

float unpackH(vec2 rg){return (rg.x+rg.y/255.-.5)/.24;}
float heightAt(ivec2 cell){return unpackH(texelFetch(heights,cell,0).rg);}

void main(){
  ivec2 c=ivec2(gl_VertexID%columns,gl_VertexID/columns)+1;
  vec2 xy=(vec2(c)-2.5)*pitch;
  vec4 value=texelFetch(heights,c,0);
  float h=unpackH(value.rg);
  vec2 slope=vec2(heightAt(c+ivec2(1,0))-heightAt(c-ivec2(1,0)),
                  heightAt(c+ivec2(0,1))-heightAt(c-ivec2(0,1)))*(.165*unit/pitch);
  vec3 n=normalize(vec3(-slope,1.));
  vec3 lamp=normalize(vec3(-.695,.354,.62));
  float diffuse=max(0.,dot(n,lamp));
  float shine=pow(max(0.,dot(n,normalize(lamp+vec3(0.,0.,1.)))),72.);
  float hollow=.7+.3*clamp(h*.5+.5,0.,1.);
  float tone=clamp((diffuse*hollow*.8+shine*.72-.42)*1.18+.42,0.,1.);
  // A gentle projected lift lets the rows bend through each fold.
  xy+=vec2(3.1,-12.)*h*mix(1.,.64,small);
  float x=xy.x/size.x, y=xy.y;
  float heroY=(y-layoutY.x)/(layoutY.y-layoutY.x);
  float side=smoothstep(.20,.72,x);
  float lower=smoothstep(.63,.89,heroY);
  float sweep=smoothstep(.05,.72,.64*x+.68*heroY-.17);
  float hero=(.045+.95*max(side,lower*.88))*(.48+.52*sweep);
  hero*=smoothstep(-.04,.23,heroY)*(1.-.86*smoothstep(.82,.93,heroY));
  hero*=.94-.23*exp(-dot((vec2(x,heroY)-vec2(.70,.46))*vec2(4.,3.),
                          (vec2(x,heroY)-vec2(.70,.46))*vec2(4.,3.)));
  if(small>.5){
    hero=(.034+.64*smoothstep(.26,.44,heroY))*(1.-.94*smoothstep(.60,.78,heroY));
  }
  // Layout uniforms are pixel boundaries in the viewport. One continuous surface
  // spans the folds and changes exposure gradually across the page.
  float gap=clamp(size.y*.14,56.,164.);
  float gravity=mix(.26,.10,1.-smoothstep(.07,.34,abs(x-stage.x)));
  float strength=mix(hero,gravity,smoothstep(layoutY.y-gap,layoutY.y+gap,y));
  strength*=1.-smoothstep(layoutY.z-gap*1.9,layoutY.z-gap*.75,y);
  float echoY=(y-layoutY.z)/(layoutY.w-layoutY.z);
  float echo=smoothstep(-.02,.19,echoY)*(1.-smoothstep(.81,1.02,echoY));
  strength+=echo*(.18+.54*smoothstep(.19,.41,abs(x-.5)))*mix(1.,.58,small);
  strength*=1.-smoothstep(layoutY.w,layoutY.w+1.,y);
  strength*=mix(1.,.29,focus);
  strength=max(strength,value.b*.65);
  strength*=1.-smoothstep(stage.y-75.,stage.y,y);
  float level=pow(tone,1.86);
  float alpha=(.14+.86*level)*strength*.69;
  ink=vec4(mix(vec3(.58,.64,.71),vec3(.90,.94,.99),min(1.,tone*.78+shine*.35)),alpha);
  radius=.5*pitch*dpr*mix(.15,.80,sqrt(level))*mix(1.,.8,small);
  gl_PointSize=ceil(2.*radius+1.);
  gl_Position=vec4((xy/size*2.-1.)*vec2(1.,-1.),0.,1.);
  if(alpha<.009)gl_Position.x=3.;
}`;

  const mark=`#version 300 es
precision highp float;
in vec4 ink;
in float radius;
out vec4 frag;
void main(){
  float dist=length(gl_PointCoord-.5)*ceil(2.*radius+1.);
  frag=vec4(ink.rgb,ink.a*clamp(radius+.5-dist,0.,1.));
}`;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(max-width:760px),(pointer:coarse)');
  const forced=matchMedia('(forced-colors:active)');
  const home=document.querySelector('#home'),wall=document.querySelector('.wall');
  const strip=document.querySelector('.strip'),art=home.querySelector('.primary');
  const sections=[home,wall,strip];
  const paused=el=>el.closest('.exhibit').classList.contains('paused');
  let surface,print,target,texture;
  let width,height,pitch,dpr,cols,rows,unit,phase=5.4;
  let dirty=true,raf=0,last=0,locationY=0,areas=[],visible=false,still=false;
  let impulse=null;
  const link=(vert,frag)=>{
    const program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return program;
  };
  function uniforms(program){
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      throw Error(gl.getProgramInfoLog(program)+' '+gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join(' '));
    }
    const u={program};
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const {name}=gl.getActiveUniform(program,i);
      u[name]=gl.getUniformLocation(program,name);
    }
    return u;
  };
  function measure(){
    locationY=scrollY;
    const rects=sections.map(s=>s.getBoundingClientRect());
    areas=rects.map((r,i)=>({top:r.top+locationY,bottom:r.bottom+locationY,width:r.width,el:sections[i]}));
    width=document.documentElement.clientWidth;height=innerHeight;
    if(!width||!height)return;
    const mobile=compact.matches;
    dpr=Math.min(devicePixelRatio||1,mobile?1.25:1.65,Math.sqrt(2800000/(width*height)));
    pitch=Math.max(mobile?7.4:5.8,Math.sqrt(width*height/62000));
    unit=mobile?290:Math.max(355,Math.min(530,width*.30));
    const w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));
    const nx=Math.ceil(width/pitch)+4,ny=Math.ceil(height/pitch)+4;
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
    if(nx!==cols||ny!==rows){
      cols=nx;rows=ny;
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,cols+2,rows+2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Surface buffer unavailable');
    }
    for(const u of [surface,print]){
      gl.useProgram(u.program);
      gl.uniform2f(u.size,width,height);
      gl.uniform1f(u.pitch,pitch);gl.uniform1f(u.unit,unit);
    }
    gl.uniform1i(print.columns,cols);gl.uniform1f(print.dpr,dpr);
    gl.uniform1f(print.small,mobile?1:0);
    refresh();
  }
  function refresh(){
    locationY=scrollY;
    let span=0;
    for(const a of areas){
      const overlap=Math.min(locationY+height,a.bottom)-Math.max(locationY,a.top);
      if(overlap>span){span=overlap;still=paused(a.el)}
    }
    visible=span>0;
    if(!visible||document.hidden||forced.matches){
      if(raf)cancelAnimationFrame(raf);
      raf=0;last=0;impulse=null;canvas.hidden=true;
    }else{
      canvas.hidden=false;dirty=true;schedule();
    }
  }
  function schedule(){
    if(!raf&&visible&&!document.hidden&&!forced.matches)raf=requestAnimationFrame(frame);
  }
  function frame(now){
    raf=0;
    if(!visible||document.hidden||gl.isContextLost())return;
    const moving=!reduce.matches&&!still;
    const elapsed=last?Math.max(0,now-last):0;
    if(last&&!dirty&&elapsed<(compact.matches?48:31)){schedule();return}
    if(moving)phase+=Math.min(90,elapsed)*.00043;
    last=now;dirty=false;
    const age=impulse?Math.max(0,now-impulse.time)/1000:2;
    if(age>1.24||reduce.matches)impulse=null;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.disable(gl.BLEND);gl.viewport(0,0,cols+2,rows+2);
    gl.useProgram(surface.program);
    gl.uniform1f(surface.t,phase);
    if(impulse){
      // A single low-pass filtered disturbance. Release the ring from its last
      // position on rest; motion over the artwork only weakly perturbs the cloth.
      const follow=1-Math.exp(-Math.min(90,elapsed||32)/66);
      impulse.x+=(impulse.tx-impulse.x)*follow;
      impulse.y+=(impulse.ty-impulse.y)*follow;
      impulse.level+=(impulse.goal-impulse.level)*follow;
      const falloff=Math.exp(-age*3.05)*(1-Math.min(1,age/1.24)**3);
      gl.uniform4f(surface.touch,impulse.x,impulse.y,impulse.level*falloff,age);
    }else gl.uniform4f(surface.touch,0,0,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(print.program);
    gl.uniform4f(print.layoutY,areas[0].top-locationY,areas[0].bottom-locationY,areas[2].top-locationY,areas[2].bottom-locationY);
    gl.uniform1f(print.focus,art.dataset.mode==='gravity'?1:0);
    gl.uniform2f(print.stage,areas[1].width/width*.5,areas[2].bottom-locationY);
    gl.drawArrays(gl.POINTS,0,cols*rows);
    canvas.classList.add('ready');
    if(moving||impulse)schedule();
    else last=0;
  }

  function pointer(e){
    if(!visible||reduce.matches||e.pointerType==='touch'||!e.isPrimary||e.buttons)return;
    const el=e.target;
    const inside=!!el.closest('.artwork,.window');
    if(el.closest('a,button,nav,input,form,h1,h2,p,.transport,.chooser,.sheet,.typehead,.sample,.use')||
       !el.closest('.hero,.wall,.strip'))return;
    const now=performance.now();
    const x=e.clientX,y=e.clientY;
    const goal=(inside ? .12:1)*(el.closest('.wall') ? .4:1);
    if(!impulse||now-impulse.time>520||Math.hypot(x-impulse.tx,y-impulse.ty)>210){
      impulse={x,y,level:0};
    }else{
      if(Math.hypot(x-impulse.tx,y-impulse.ty)<2)return;
      impulse.level*=Math.exp(-Math.max(0,now-impulse.time-60)*.003);
    }
    Object.assign(impulse,{tx:x,ty:y,time:now,goal});
    schedule();
  }
  function compile(){
    const parallel=gl.getExtension('KHR_parallel_shader_compile');
    const fieldProgram=link(pass,field),dotProgram=link(dots,mark);
    const complete=program=>gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR);
    function poll(){
      if(gl.isContextLost())return;
      if(parallel&&(!complete(fieldProgram)||!complete(dotProgram))){
        requestAnimationFrame(poll);return;
      }
      init(fieldProgram,dotProgram);
    }
    requestAnimationFrame(poll);
  }
  let connected=false;
  function init(fieldProgram,dotProgram){
    try{
      surface=uniforms(fieldProgram);print=uniforms(dotProgram);
      texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      target=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      gl.clearColor(8/255,8/255,8/255,1);
      cols=rows=0;measure();
    }catch(error){
      console.warn('TYPE PLAY silk:',error.message);
      canvas.classList.remove('ready');
      return;
    }
    if(!connected){connected=true;connect()}
  }
  function connect(){
    const resize=new ResizeObserver(measure);
    for(const el of [document.documentElement,home,wall,strip,strip.parentElement])resize.observe(el);
    const changes=new MutationObserver(refresh);
    for(const el of sections)changes.observe(el.closest('.exhibit'),{attributes:true,attributeFilter:['class']});
    changes.observe(art,{attributes:true,attributeFilter:['data-mode']});
    document.addEventListener('pointermove',pointer,{passive:true});
    document.addEventListener('visibilitychange',refresh);
    addEventListener('scroll',()=>{impulse=null;refresh()},{passive:true});
    addEventListener('resize',measure);
    addEventListener('pageshow',refresh);
    reduce.addEventListener('change',refresh);
    forced.addEventListener('change',refresh);
    compact.addEventListener('change',measure);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.classList.remove('ready')});
  canvas.addEventListener('webglcontextrestored',compile);
  compile();
}
