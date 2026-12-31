/* ECHO. Layout in the 1080 px composition, with a single editable type source.
   Artwork in the template rail is never sampled by the renderer. */
const createEcho = (() => {
  'use strict';
  const fonts = {
    black:'900 260px "Arial Black","Arial","Noto Sans SC","Microsoft YaHei",sans-serif',
    impact:'400 260px Impact,Haettenschweiler,"Microsoft YaHei",sans-serif',
    georgia:'700 260px Georgia,"Times New Roman","Noto Serif SC",serif',
    mono:'700 260px Consolas,"Courier New","Microsoft YaHei",monospace',
    sans:'900 260px "Noto Sans SC","Source Han Sans SC","Microsoft YaHei",sans-serif',
    serif:'900 260px "Noto Serif SC","Source Han Serif SC",SimSun,serif',
    yahei:'700 260px "Microsoft YaHei","PingFang SC",sans-serif'
  };
  const tau = 2*Math.PI;
  const heights = [48,46,43,39,33,26,18,7];
  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('zh',{granularity:'grapheme'});
  const symbols = text => segmenter ? Array.from(segmenter.segment(text), part=>part.segment) : Array.from(text);
  function buffer(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    return canvas.getContext('2d');
  }
  // Multiple samples per edge keep the small outer slices readable.
  function buildStack(ctx, glyph, p) {
    ctx.clearRect(0,0,1080,1080);
    if(!p.layer){ctx.fillStyle=p.paper;ctx.fillRect(0,0,1080,1080)}
    if (!p.copy.trim()) return;
    const text=p.copy.trim();
    glyph.font=fonts[p.font];
    glyph.textBaseline='alphabetic';
    // For display capitals and Han text, measure the gap between visible outlines.
    // Other runs keep the browser's shaping, including joined scripts.
    const optical=/^[A-Z0-9\p{Script=Han}]+$/u.test(text);
    const nativeTracking=!optical && 'letterSpacing' in glyph;
    const run=symbols(text);
    const spacing=p.tracking;
    if ('letterSpacing' in glyph) glyph.letterSpacing=nativeTracking ? spacing+'px' : '0px';
    const parts=nativeTracking ? [text] : run;
    const boxes=parts.map(s=>glyph.measureText(s));
    let left=Infinity, right=-Infinity, top=0, bottom=-Infinity, x=0;
    const xs=boxes.map(b=>{
      const pos=optical ? x+b.actualBoundingBoxLeft : x;
      left=Math.min(left,pos-b.actualBoundingBoxLeft);
      right=Math.max(right,pos+b.actualBoundingBoxRight);
      top=Math.max(top,b.actualBoundingBoxAscent);
      bottom=Math.max(bottom,b.actualBoundingBoxDescent);
      x=optical ? pos+b.actualBoundingBoxRight+spacing : x+b.width+spacing;
      return pos;
    });
    const w=Math.max(1,right-left), h=Math.max(1,top+bottom);
    const scale=p.size/260;
    const targetW=Math.min(1020, Math.min(1008,w*1.76)*scale);
    const targetH=174*scale*.922;
    const x0=(1080-targetW)/2;
    glyph.clearRect(0,0,2016,348);
    glyph.save();
    glyph.scale(2016/w,348/h);
    glyph.fillStyle=p.silver;
    parts.forEach((word,i)=>glyph.fillText(word,xs[i]-left,top));
    glyph.restore();

    // Default profile uses the same eight slice heights and falloff as the AE master.
    const bands=Array.from({length:p.pairs},(_,i)=>{
      const k=p.pairs<=8 ? i : i*7/(p.pairs-1);
      const n=Math.floor(k);
      return heights[n]+((heights[n+1]??7)-heights[n])*(k-n);
    });
    const available=506-targetH/2-p.wave;
    const span=bands.reduce((a,b)=>a+b+p.gap,0)*scale*.922;
    const fit=Math.min(1,available/Math.max(1,span));
    const spread=scale*.922*fit;
    let y=targetH/2;
    ctx.save();
    ctx.imageSmoothingQuality='high';
    bands.forEach((height,i)=>{
      y+=p.gap*spread;
      ctx.globalAlpha=p.opacity/100*Math.pow(1-(i+1)/Math.max(9,p.pairs+1),p.falloff/100);
      const band=height*spread;
      ctx.drawImage(glyph.canvas,0,0,2016,172,x0,540-y-band,targetW,band);
      ctx.drawImage(glyph.canvas,0,176,2016,172,x0,540+y,targetW,band);
      y+=band;
    });
    ctx.restore();
    glyph.save();
    glyph.globalCompositeOperation='source-in';
    glyph.fillStyle=p.main;
    glyph.fillRect(0,0,glyph.canvas.width,glyph.canvas.height);
    glyph.restore();
    ctx.drawImage(glyph.canvas,x0,540-targetH/2,targetW,targetH);
  }

  function gpu(gl,interactive) {
    const program=gl.createProgram();
    function addShader(kind,source) {
      const s=gl.createShader(kind);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    addShader(gl.VERTEX_SHADER,`attribute vec2 position;
      void main(){gl_Position=vec4(position,0.,1.);}`);
    addShader(gl.FRAGMENT_SHADER,`precision highp float;
      uniform sampler2D scene;
      uniform float phase, amplitude, frequency, layer;
      ${interactive?'#define TOUCH_WAVE':''}
      #ifdef TOUCH_WAVE
      uniform vec4 waveTrail[5];
      uniform float rippleAge;
      vec4 delayed(float d){
        vec4 h=mix(waveTrail[0],waveTrail[1],clamp(d,0.,1.));
        h=mix(h,waveTrail[2],clamp(d-1.,0.,1.));
        h=mix(h,waveTrail[3],clamp(d-2.,0.,1.));
        return mix(h,waveTrail[4],clamp(d-3.,0.,1.));
      }
      #endif
      uniform vec3 ink;
      void main(){
        vec2 pt=vec2(gl_FragCoord.x,1080.-gl_FragCoord.y);
        vec2 uv=pt;
        uv.y -= amplitude * sin(pt.x*frequency + 2.86 - phase);
        float side = sign(uv.y - 540.);
        float dist = max(0.,(abs(uv.y-540.)-80.)/340.);
        uv.y -= 6.5 * dist * side * sin(phase - 3.7*dist + .7*side);
        #ifdef TOUCH_WAVE
        if(rippleAge>=0.){
          vec4 h=delayed(dist*4.);
          float dx=pt.x-h.x;
          float range=265.+85.*h.z;
          float envelope=1.-smoothstep(0.,range,abs(dx));
          float wave=cos(abs(dx)*.022-dist*2.8-rippleAge*.012);
          float lift=clamp((h.y-540.)*.18,-32.,32.);
          float spread=side*dist*(17.+h.z*18.);
          uv.y-=envelope*h.w*(lift+spread+(21.+29.*h.z)*wave)*(1.-.25*dist);
        }
        #endif
        vec4 sampleColor=texture2D(scene,uv/1080.);
        if(layer>.5){gl_FragColor=sampleColor;return;}
        vec3 color=sampleColor.rgb;
        vec2 d=abs(abs(pt-540.)-496.);
        if(min(d.x,d.y)<1.1 && max(d.x,d.y)<11.) color=ink;
        gl_FragColor=vec4(color,1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const v=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,v);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(program,'position');
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
    for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
    const time=gl.getUniformLocation(program,'phase');
    const amp=gl.getUniformLocation(program,'amplitude');
    const trail=gl.getUniformLocation(program,'waveTrail[0]'),age=gl.getUniformLocation(program,'rippleAge');
    const ink=gl.getUniformLocation(program,'ink');
    return {
      update(layer,p){
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!p.layer);
        gl.uniform1f(gl.getUniformLocation(program,'layer'),p.layer?1:0);
        gl.uniform1f(gl.getUniformLocation(program,'frequency'),p.wavelength===960?.0065449847:tau/p.wavelength);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,layer);
        gl.uniform3fv(ink,p.main.slice(1).match(/../g).map(v=>parseInt(v,16)/255));
      },
      draw(angle,p,hand){
        if(interactive){
          gl.uniform1f(age,hand?hand.release:-1);
          if(hand)gl.uniform4fv(trail,hand.waves);
        }
        gl.uniform1f(time,angle);gl.uniform1f(amp,p.wave);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
    };
  }

  // Native 2D rendering for systems where WebGL is unavailable.
  function software(ctx) {
    let source;
    return {
      update(layer){source=layer},
      draw(angle,p,hand){
        ctx.clearRect(0,0,1080,1080);
        if(!p.layer){ctx.fillStyle=p.paper;ctx.fillRect(0,0,1080,1080)}
        const scale=1+.012*Math.sin(angle);
        for(let x=0;x<1080;x++){
          let dy=p.wave*Math.sin((x+.5)*tau/p.wavelength+2.86-angle);
          let stretch=scale;
          if(hand){
            const d=Math.abs(x-hand.x),w=Math.max(0,1-d/320)*hand.pressure;
            dy+=w*(Math.max(-28,Math.min(28,(hand.y-540)*.14))+(16+29*hand.speed)*Math.cos(d*.022-hand.release*.012));
            stretch+=.06*w;
          }
          ctx.drawImage(source,x,0,1,1080,x,540*(1-stretch)+dy,1,1080*stretch);
        }
        if(p.layer)return;
        ctx.fillStyle=p.main;
        for (const x of [44,1036]) for(const y of [44,1036]){
          ctx.fillRect(x-11,y-1,22,2);ctx.fillRect(x-1,y-11,2,22);
        }
      }
    };
  }
  function create(canvas,interactive=false) {
    const stack=buffer(1080,1080),glyph=buffer(2016,348);
    const gl=canvas.getContext('webgl',{alpha:true,depth:false,antialias:false,preserveDrawingBuffer:true});
    let renderer,previous='',current,t=0;
    function use2D() {
      if(gl){
        const fallback=canvas.cloneNode(false);
        canvas.replaceWith(fallback);
        canvas=fallback;
      }
      renderer=software(canvas.getContext('2d',{alpha:true}));
      if(current) {renderer.update(stack.canvas,current);renderer.draw(t,current)}
    }
    if(gl){
      try {renderer=gpu(gl,interactive)}
      catch {use2D()}
      canvas.addEventListener('webglcontextlost',use2D,{once:true});
    }else use2D();
    return {
      set(p){
        current=p;
        const key=JSON.stringify([p.copy,p.font,p.size,p.tracking,p.pairs,p.gap,p.silver,p.main,p.paper,p.wave,p.wavelength,p.opacity,p.falloff,p.layer]);
        if(previous!==key) {
          previous=key;
          buildStack(stack,glyph,p);
          renderer.update(stack.canvas,p);
          canvas.setAttribute('aria-label',p.copy.trim()?p.copy+'，波形残影海报，单侧 '+p.pairs+' 层':'空白海报');
        }
      },
      draw(fraction,hand){t=(fraction%1*current.waveSign+current.phaseOffset/360)*tau;renderer.draw(t,current,hand)}
    };
  }
  create.symbols=symbols;
  return create;
})();
