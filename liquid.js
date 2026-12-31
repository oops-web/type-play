/* TYPE PLAY · Phase 04-C V0.2. All textures originate in the current editable glyphs.
   Phase 02 L-Outlines.svg (local T/Y seam and P/A contour corrections), live negative-space sampling for silver drops. */
function createLiquid(canvas,interactive){
  'use strict';
  const titlePaths=[
  "M6 514C105 406 192 387 332 354C421 333 497 311 516 331C478 353 437 409 405 452Q400 461 374 473Q367 475 367 484C356 557 371 649 392 706C358 682 287 696 186 713Q170 715 176 692L237 528Q246 503 234 509L158 537Q139 545 141 524C146 441 68 452 15 503Z",
  "M424 453C471 406 471 369 516 338Q526 326 529 382Q536 425 544 452L593 338Q598 326 620 322C652 317 722 299 712 321L597 531Q590 544 595 643Q597 675 574 686L505 728L513 675Q515 669 503 673L415 694Q435 641 461 552C464 538 442 498 424 461Z",
  "M610 673C652 558 685 376 712 318Q715 310 731 308L847 290C945 274 961 346 941 420C913 523 853 523 774 543Q769 544 768 560L757 622Q755 635 747 636Q681 649 610 673ZM773 454Q825 451 840 427Q853 409 848 390Q846 383 835 386L791 395Q784 397 782 407Z",
  "M862 626Q888 561 922 490C963 397 938 327 940 293Q941 276 956 272L1146 231Q1205 218 1197 263L1186 318Q1183 333 1172 335L1064 354Q1054 356 1052 370L1046 392L1158 367Q1176 362 1172 382L1155 441Q1152 454 1144 456L1045 467Q1036 468 1035 476L1027 505Q1025 516 1036 513L1184 470Q1216 460 1208 498L1197 563Q1193 583 1180 584Q938 606 862 626Z",
  "M47 1015Q68 834 115 745Q121 730 139 724L274 701C357 689 390 733 370 820C339 950 264 941 202 956Q193 955 193 971L188 1025Q188 1041 173 1044L83 1061Q41 1067 47 1015ZM194 858Q265 851 269 806Q272 787 252 792L213 801Q204 802 202 814Z",
  "M315 1003Q372 806 388 738Q392 718 410 713L502 688L469 869Q467 881 484 874L566 849Q595 837 587 873L563 970Q558 991 534 994L342 1028Q307 1037 315 1003Z",
  "M565 976Q608 778 671 682Q677 667 692 663L839 629Q848 721 918 915Q925 926 894 935L802 955Q791 958 790 948L784 909Q783 901 776 904L713 914Q705 915 703 927L690 962Q687 974 676 974L572 993Q560 994 565 976ZM725 830L771 820L755 736Z",
  "M675 1088C826 1032 919 944 938 870Q954 822 939 802L855 684Q835 651 885 636L982 611Q989 678 1006 711L1052 622Q1057 611 1070 609L1195 591Q1218 590 1201 615C1149 695 1115 808 1065 883Q1041 923 1009 937C929 979 855 1037 675 1088Z"
].map(d=>new Path2D(d));
  // Droplets are laid out from the current silhouette below.
  // Alternates for the tall, condensed liquid alphabet, in a 200 x 350 em.
  const alternates={
    F:'M-7 345 C14 264 1 151 16 64 C24 7 125 29 206 -11 C197 67 170 49 106 79 C76 95 72 151 89 146 C113 139 140 138 165 117 C156 206 94 175 76 222 C56 269 82 324 21 356 Q-12 372 -7 345Z',
    L:'M6 307 C21 225 4 133 24 47 C32 4 94 -14 91 21 C86 88 56 184 76 265 C86 300 150 236 168 283 C184 338 80 307 0 387 Q-6 366 6 307Z',
    O:'M91 1 C182 -23 211 42 194 169 C180 298 138 351 72 355 C3 360 -6 300 2 192 C8 102 30 18 91 1Z M105 66 C64 66 47 289 87 288 C127 287 159 64 105 66Z',
    W:'M-4 35 C-2 -6 48 -12 50 22 L44 203 Q45 232 56 208 C78 165 88 52 109 46 C155 32 123 214 136 213 C154 210 153 19 185 6 C232 -16 199 138 188 194 C170 283 154 329 130 351 C89 385 104 214 97 200 C88 182 59 358 24 354 C-11 349 0 195 -4 35Z'
  };
  // Keep the mark's letters available individually when a title is edited.
  const initials={
    T:[0,15,325,501,389,311],Y:[1,415,308,297,420,214],
    P:[2,610,287,339,386,240],E:[3,862,227,348,399,235],
    A:[6,565,629,353,364,281]
  };
  const faces={
    metal:'900 240px "Arial Black","Noto Sans SC","Microsoft YaHei",sans-serif',
    black:'900 240px "Arial Black","Microsoft YaHei",sans-serif',
    impact:'400 240px Impact,"Microsoft YaHei",sans-serif',
    georgia:'bold 240px Georgia,"Noto Serif SC",serif',
    mono:'bold 240px Consolas,"Courier New","Microsoft YaHei",monospace',
    sans:'900 240px "Noto Sans SC","Microsoft YaHei",sans-serif',
    serif:'900 240px "Noto Serif SC",SimSun,serif',
    yahei:'bold 240px "Microsoft YaHei",sans-serif'
  };
  const S=1080, mask=document.createElement('canvas');
  mask.width=mask.height=S;
  const pen=mask.getContext('2d',{alpha:true});
  let signature=false,hanText=false,tall=false;
  const sizeScale=s=>s<=260?s/260:1+(s-260)/60*.068;
  let p,shapeKey='',reliefKey='',scale=1,detail=1;
  function drawMark(){
    const track=p.tracking;
    // Reserve room for the horizontal wave at full size and negative tracking.
    scale=sizeScale(p.size)*.842*1180/(1180+3*track);
    pen.translate(533,540);pen.scale(scale,scale);pen.translate(-616,-633);
    const centers=[[320,508],[549,505],[803,474],[1060,435],[210,881],[446,867],[737,822],[997,799]];
    titlePaths.forEach((path,i)=>{
      const [x,y]=centers[i];
      pen.save();pen.translate(x+(i%4-1.5)*track+[-1,-2,0,0,-6,0,0,1][i],y+(i===0?-2:i<4?2:i===4?3:0));
      pen.scale(i===2||i===3?.948:i===6?.951:.961,i===0||i===4?.959:.97);pen.translate(-x,-y);
      pen.fill(path,'evenodd');pen.restore();
    });

    detail=scale/.816;
  }
  function drawText(chars){
    const han=chars.some(ch=>/\p{Script=Han}/u.test(ch)),custom=p.font==='metal';
    const words=chars.join('').split(/\s+/);
    const balance=!han && words.length===2 && words.every(w=>w.length<=6) && chars.length>6;
    const cols=han ? (chars.length===3?3:Math.ceil(Math.sqrt(chars.length))) :
      Math.ceil(chars.length/Math.ceil(chars.length/6));
    const rows=balance ? words.map(word=>createEcho.symbols(word)) :
      Array.from({length:Math.ceil(chars.length/cols)},(_,i)=>chars.slice(i*cols,(i+1)*cols));
    const gap=(han?16:tall?21:23)+p.tracking;
    const isFlow=custom && chars.join('')==='FLOW';
    const lines=[];
    pen.font=faces[p.font];
    for(const part of rows){
      while(part.length&&!part[0].trim())part.shift();
      while(part.length&&!part.at(-1).trim())part.pop();
      if(!part.length)continue;
      const glyphs=part.map(ch=>{
        if(!ch.trim())return {w:80};
        if(custom&&initials[ch]){
          const [idx,x,y,width,height,w]=initials[ch];
          const path=new Path2D();
          path.addPath(titlePaths[idx],new DOMMatrix().scale(w/width,350/height).translate(-x,-y));
          return {path,w};
        }
        if(custom&&alternates[ch])return {path:new Path2D(alternates[ch]),w:ch==='L'?158:ch==='F'?166:196};
        const m=pen.measureText(ch);
        const w=Math.max(1,m.actualBoundingBoxRight+m.actualBoundingBoxLeft);
        const h=Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
        const z=han?318/Math.max(w,h):330/Math.max(h,165);
        return {ch,x:m.actualBoundingBoxLeft,y:m.actualBoundingBoxAscent,w:han?318:Math.max(70,Math.min(355,w*z*.78)),h:h*z,inkW:w,inkH:h};
      });
      const width=glyphs.reduce((v,g)=>v+g.w,0)+gap*(glyphs.length-1);
      lines.push({glyphs,width});

    }
    const width=Math.max(...lines.map(l=>l.width)),height=lines.length*373-23;
    const shear=han?.155:tall?.235:.255,tilt=han?.122:.157;
    scale=Math.min(909/(width+shear*height),820/(height+tilt*width))*sizeScale(p.size);
    detail=Math.min(1.5,scale*(han?.52:1));
    pen.translate(540,isFlow?514:540);pen.scale(scale,scale);pen.transform(1,-tilt,-shear,1,0,0);
    pen.lineJoin='round';

    lines.forEach(({glyphs,width},j)=>{
      let x=-width/2;
      for(const g of glyphs){
        pen.save();pen.translate(x,j*373-height/2);
        if(g.path)pen.fill(g.path,'evenodd');
        else if(g.ch){
          const w=han?Math.min(g.w,g.h*g.inkW/g.inkH):g.w;
          pen.translate((g.w-w)/2,(350-g.h)/2);
          pen.scale(w/g.inkW,g.h/g.inkH);
          pen.fillText(g.ch,g.x,g.y);
          if(custom&&!han){pen.lineWidth=2;pen.strokeText(g.ch,g.x,g.y)}
        }
        pen.restore();x+=g.w+gap;
      }
    });
  }
  function typeset(){
    pen.clearRect(0,0,S,S);pen.save();
    pen.fillStyle=pen.strokeStyle='#fff';
    const text=p.copy.trim();
    tall=p.font==='metal' && text==='FLOW';
    signature=tall || (p.font==='metal' && text==='TYPE PLAY');
    hanText=/\p{Script=Han}/u.test(text);
    if(p.font==='metal' && text==='TYPE PLAY')drawMark();
    else if(text)drawText(createEcho.symbols(text));
    pen.restore();
    locate();
  }
  // Analyse the real ink once per typesetting change. Distances are in
  // poster pixels; the small grid is for clearance tests, never rendering.
  const G=270;
  const probe=document.createElement('canvas');
  probe.width=probe.height=G;
  const grid=probe.getContext('2d',{willReadFrequently:true});
  const clearance=new Float32Array(G*G);
  const pins=new Float32Array(8*4);
  let anchors=[];
  function locate(){
    anchors=[];pins.fill(0);
    grid.clearRect(0,0,G,G);
    grid.drawImage(mask,0,0,G,G);
    const samples=grid.getImageData(0,0,G,G).data;
    let l=S,r=0,t=S,b=0;
    const edge=[];
    const D=clearance;
    for(let k=0;k<D.length;k++)D[k]=samples[k*4+3]>98?0:2000;
    for(let y=1;y<G-1;y++)for(let x=1;x<G-1;x++){
      const k=y*G+x;
      if(!D[k]){
        if(D[k+1]||D[k-1]||D[k+G]||D[k-G]){
          const u=x*4+2,v=y*4+2;
          l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
          edge.push({x:u,y:v});
        }
      }else D[k]=Math.min(D[k],D[k-1]+4,D[k-G]+4,D[k-G-1]+5.657,D[k-G+1]+5.657);
    }
    if(!edge.length)return;
    for(let k=G*(G-1)-2;k>G;k--)
      D[k]=Math.min(D[k],D[k+1]+4,D[k+G]+4,D[k+G-1]+5.657,D[k+G+1]+5.657);
    function air(x,y){
      if(x<10||y<10||x>S-10||y>S-10)return 0;
      const marks=Math.hypot(Math.abs(x-540)-478,Math.abs(y-540)-482)-15;
      return Math.min(x,y,S-x,S-y,marks,D[(x>>2)+(y>>2)*G]);
    }
    const size=Math.min(1.04,Math.max(.52,Math.max(r-l,b-t)/860));
    // Pull selected exposed terminals outward, with shorter shoulders than
    // tips. Wide, crowded characters get a smaller displacement field.
    const pulls=[];
    if(!signature){
      const width=Math.min(1.22,detail);
      for(let j=0;j<8;j++){
        const side=j%2===0?1:-1;
        const x0=l+(r-l)*[.22,.82,.76,.24,.49,.46,.95,.05][j];
        const y0=side===1?t:b;
        const dx=.79*side,dy=-.613*side;
        let best,score=Infinity;
        for(const pt of edge){
          const {x,y}=pt;
          const cost=Math.abs(x-x0)*.74+Math.abs(y-y0);
          if(cost>score||air(x+dx*36*width,y+dy*36*width)<15*width)continue;
          if(pulls.some(o=>Math.hypot(o.x-x,o.y-y)<112*width))continue;
          score=cost;best=pt;
        }
        if(!best)break;
        pulls.push(best);
        const dist=width*(j<2?56:41);
        pins.set([best.x,best.y,dx*dist,dy*dist],4*j);
      }
    }
    // Each proposal is a preference within the ink's own bounds. Sweep
    // from its contour into empty space; reject blocked paths or neighbours.
    const wide=(r-l)>1.4*(b-t);
    const plans=[
      [wide?.44:.66,0,.83,-.56,20,1],
      wide?[.26,1,-.29,.957,16,1]:[.84,.93,.92,.392,18,.96],
      [0,.48,-.95,.32,13,.13],
      [wide?.34:.57,0,.44,-.90,8,.02],
      [wide?.85:.63,wide?.87:.55,-.32,.95,9,wide?.56:.05],
      [.98,.32,.96,-.28,8,.01],
      [.10,.06,-.54,-.84,10,.62], [.64,.92,.57,.82,7,.02],
      [1,.75,.87,.49,9,.36]
    ];
    for(let j=0;j<plans.length;j++){
      const [fx,fy,ax,ay,radius,stretch]=plans[j];
      let x0=l+(r-l)*fx,y0=t+(b-t)*fy;
      // A small secondary bead can sit in a breathing space between strokes.
      // Require an opposing pair of banks so that it follows the actual type.
      if(j===4&&!wide){
        let best=Infinity;
        for(let y=t+60;y<b-55;y+=12)for(let x=l+70;x<r-55;x+=12){
          const gap=air(x,y);
          if(gap<36 || gap>75)continue;
          if(Math.min(air(x+gap,y)+air(x-gap,y),air(x,y+gap)+air(x,y-gap))>23)continue;
          const d=Math.hypot(x-l-(r-l)*fx,y-t-(b-t)*fy)-.6*gap;
          if(d<best){best=d;x0=x;y0=y}
        }
      }
      let pick,score=Infinity;
      const radiusPx=radius*size;
      for(const angle of [0,-.42,.42,-.87,.87,1.32,-1.32]){
        const dx=ax*Math.cos(angle)-ay*Math.sin(angle),dy=ax*Math.sin(angle)+ay*Math.cos(angle);
        for(let k=0;k<edge.length;k+=2){
          const {x,y}=edge[k];
          const cost=Math.hypot(x-x0,y-y0)+Math.abs(angle)*92;
          if(cost>=score)continue;
          if(air(x+dx*24,y+dy*24)<10)continue;
          const near=radiusPx*(2.18+1.06*stretch)+(signature?8:16);
          const far=near+size*(48+42*stretch);
          let extent=0;
          for(let d=near;d<far+1;d+=6){
            const u=x+dx*d,v=y+dy*d;
            if(air(u,v)<radiusPx*1.33+12)break;
            if(anchors.some(o=>Math.hypot(u-o.cx,v-o.cy)<o.guard+radiusPx*1.6+16))break;
            extent=d;
          }
          if(!extent)continue;
          const value=cost+(far-extent)*(j===4?.23:1.38);
          if(value<score){
            score=value;
            const mid=(extent+near)*.5;
            pick={x,y,dx,dy,near,extent,radius:radiusPx,stretch,
              cx:x+dx*mid,cy:y+dy*mid,guard:(extent-near)*.5+radiusPx*1.6,index:j};
          }
        }
      }
      if(pick)anchors.push(pick);
    }
  }

  const beadPose=new Float32Array(36),beadShape=new Float32Array(36);
  function droplets(time,hand){
    const count=Math.min(p.beads,anchors.length);
    const amount=p.drift*.01;
    for(let i=0;i<count;i++){
      const {x,y,dx,dy,near,extent,radius,stretch,index}=anchors[i];
      const a=time+[1.43,4.3,.5,2.19,5.36,3.02,5.86,.92,3.85][index]+.28*Math.sin(x*.011+y*.009);
      const pulse=.5-.5*Math.cos(a+.27*Math.sin(a));
      const drift=near+(extent-near)*amount*pulse;
      const bend=amount*radius*(.3*Math.sin(a)+.11*Math.sin(2*a+.84));
      const pull=stretch*(1+.76*amount*Math.sin(a+.29));
      const tail=1+1.6*pull,rad=radius*(1-.144*pull);
      const rot=amount*(.22*Math.cos(a)+.09*Math.sin(2*a));
      const vx=dx*Math.cos(rot)-dy*Math.sin(rot),vy=dy*Math.cos(rot)+dx*Math.sin(rot);
      beadPose.set([x+dx*drift-dy*bend,y+dy*drift+dx*bend,vx,vy],i*4);
      beadShape.set([rad*tail,rad,Math.min(.96,pull*.9),.46*pull*Math.cos(a+.57)*amount],i*4);
    }
    if(hand){
      let first=-1,second=-1,d1=224,d2=224;
      for(let j=0;j<count*4;j+=4){
        const d=Math.hypot(hand.x-beadPose[j],hand.y-beadPose[j+1]);
        if(d<d1){second=first;d2=d1;first=j;d1=d}
        else if(d<d2){second=j;d2=d}
      }
      for(const j of [first,second]){
        if(j<0)continue;
        const pull=hand.pressure*(1-(j===first?d1:d2)/224);
        const stretch=1+pull*(.42+.34*hand.speed);
        beadPose[j]+=(hand.x-beadPose[j])*.42*pull;
        beadPose[j+1]+=(hand.y-beadPose[j+1])*.42*pull;
        beadShape[j]*=stretch;beadShape[j+1]/=Math.sqrt(stretch);
      }
    }
    gl.uniform1i(beadCount,count);
    if(count){gl.uniform4fv(poses,beadPose);gl.uniform4fv(shapes,beadShape)}
  }
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:true});
  if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')))
    throw Error('LIQUID requires WebGL2 and floating point render targets');
  const vertex=`#version 300 es
  out vec2 uv;
  void main(){
    uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(uv*2.-1.,0.,1.);
  }`;
  function shader(type,source){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(body){
    const prog=gl.createProgram();
    gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      precision highp sampler2D;
      in vec2 uv;
      uniform sampler2D src,mask;
      out vec4 frag;
      const float px=1./1080.;
      `+body));
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.uniform1i(gl.getUniformLocation(prog,'src'),0);
    gl.uniform1i(gl.getUniformLocation(prog,'mask'),1);
    return prog;
  }
  // Pre-filter the outline only when type or roundness changes.
  const blur=program(`
    uniform vec2 axis;
    void main(){
      float sum=0.,weight=0.;
      for(int i=-16;i<=16;i++){
        float k=float(i), w=exp(-k*k/58.);
        sum+=w*texture(src,uv+k*axis*px).r;weight+=w;
      }
      frag=vec4(sum/weight);
    }`);
  // Build real variable-width contours BEFORE computing the relief. Use a
  // narrow kernel at tiny strokes and a wider, organic shoulder on display type.
  const sculpt=program(`
    uniform vec4 tip[8];
    uniform float strength,unitSize;
    void main(){
      vec2 q=uv*1080.;
      vec2 v=(q-540.)/(max(.4,unitSize)*100.);
      vec2 wobble=vec2(sin(2.87*v.y+.94*v.x)+.38*cos(4.07*v.x-1.54*v.y),
                       cos(2.6*v.x-1.53*v.y)+.37*sin(5.1*v.y+v.x));
      vec2 off=unitSize*strength*10.*wobble;
      for(int i=0;i<8;i++){
        vec2 d=tip[i].zw, rel=q-tip[i].xy;
        float length2=max(1.,dot(d,d));
        float u=dot(rel,d)/length2;
        float v=dot(rel,vec2(-d.y,d.x))/length2;
        float neck=1.04-.37*smoothstep(-.2,1.15,u);
        off-=d*.79*exp(-.72*(u-.73)*(u-.73)-v*v/(neck*neck));
      }
      vec2 margin=min(uv,1.-uv);
      float ink=texture(src,uv+off*px*smoothstep(vec2(0.),vec2(.065),margin)).r;
      float swell=.078*sin(2.23*v.x+1.4*v.y)+.051*cos(3.85*v.y-1.61*v.x)-.068;
      frag=vec4(clamp(ink+strength*swell*4.*ink*(1.-ink),0.,1.));
    }`);
  // Inflate each closed contour with constant pressure. Solve -laplace(P)=2
  // from coarse to fine; the surface height is proportional to sqrt(P).
  const relax=program(`
    uniform float stepSize;
    void main(){
      vec2 d=vec2(stepSize*px,0.);
      float a=texture(mask,uv).r;
      float inside=smoothstep(.47-.038*stepSize,.47+.038*stepSize,a);
      float v=texture(src,uv-d.xy).r+texture(src,uv+d.xy).r+
              texture(src,uv-d.yx).r+texture(src,uv+d.yx).r;
      frag=vec4((v*.25+.5*stepSize*stepSize)*inside);
    }`);
  const surface=program(`
    float heightAt(vec2 v){return sqrt(max(0.,texture(src,v).r));}
    vec2 slope(vec2 v,float delta){
      vec2 d=vec2(delta*px,0.);
      return vec2(heightAt(v-d.xy)-heightAt(v+d.xy),
                  heightAt(v-d.yx)-heightAt(v+d.yx))*(.5/delta);
    }
    void main(){
      float h=heightAt(uv);
      vec2 g=mix(slope(uv,1.5),slope(uv,4.),smoothstep(4.,18.,h));
      float a=texture(mask,uv).r;
      frag=vec4(g,h,a);
    }`);
  // Specialise the original shader for exact 04-C V0.2 rounding at neutral settings.
  const buildChrome=advanced=>program((advanced?'#define ADVANCED\n':'')+`
    ${interactive?'#define TOUCH_METAL':''}
    #ifdef TOUCH_METAL
    uniform vec4 hand;
    uniform vec2 drag;
    #endif
    uniform int nDrops;
    uniform vec4 pose[9],profile[9];
    uniform float phase,fluid,rounding,metal,rim,scale;
    uniform vec3 ink,paper,accent;
    #ifdef ADVANCED
    uniform vec3 highlight;
    uniform float direction,viscosity,stretch,reflectAngle,layer;
    vec2 rotateVector(vec2 v,float a){
      float c=cos(a),s=sin(a);
      return vec2(c*v.x-s*v.y,s*v.x+c*v.y);
    }
    #endif
    float windowLight(float x,float lo,float hi,float feather){
      return smoothstep(lo-feather,lo+feather,x)*(1.-smoothstep(hi-feather,hi+feather,x));
    }
    vec2 current(vec2 pos){
      vec2 v=pos-.5;
      float t=phase;
      #ifdef ADVANCED
      t+=viscosity*.55*sin(phase+3.*v.y);
      #endif
      float a=sin(7.2*v.y+3.4*v.x+t);
      float b=cos(6.3*v.x-3.6*v.y-t);
      float f=sin(13.*v.x+9.*v.y+2.*t+.8*a);
      float h=cos(17.*v.y-5.*v.x+t+.6*b);
      vec2 flow=vec2(.018*a+.009*h-.007*f,.025*b+.016*f+.006*h);
      flow+=vec2(.006*sin(25.*v.y-2.*t+2.*b),.006*cos(24.*v.x+t+1.3*a));
      // The pressure wave eases off at the outer bleed to keep the title on canvas.
      vec2 bounds=min(pos,1.-pos);
      vec2 envelope=smoothstep(vec2(0.),vec2(.11),bounds);
      flow+=vec2(.004,-.014)*sin(32.*v.x+2.*t)*smoothstep(.15,.32,abs(v.y));
      #ifdef ADVANCED
      flow+=stretch*vec2(v.x,-v.y)*.14*sin(phase+v.y*5.);
      flow=mix(flow,vec2(.026*a,.032*b),viscosity*.75);
      if(direction!=0.)flow=rotateVector(flow,direction);
      #endif
      return flow*fluid*min(scale,1.)*envelope;
    }
    // Reflect the view vector in a moving studio with softboxes, black flags,
    // strip lights and one coloured reflector below the letterforms.
    float studio(vec3 r,vec2 position){
      float t=phase;
      float x=r.x,y=r.y,z=r.z;
      float a=y+.38*x+.12*sin(x*3.7+position.y*7.+t)-.085*cos(position.x*8.-t);
      float f=.014+min(.06,fwidth(a)*.22);
      float l=.035+.092*(y+1.)+.087*(x+1.);
      l+=.41*smoothstep(-.08,.76,a);
      l+=.54*windowLight(a,-1.26,-.25,.31);
      l+=.42*windowLight(a,-1.18,-.44,.058+f);
      l+=.40*windowLight(a,.45,.93,.22+f);
      l+=.23*windowLight(a,.46,.73,.075+f);
      l*=1.-.91*smoothstep(.68,1.04,a);
      l*=1.-.80*smoothstep(.61,.96,abs(x));
      float flag=z+.29*x-.18*y+.18*sin(6.*y+t+position.x*7.)-.13;
      l*=.42+.58*smoothstep(-.14,.32,flag);
      l*=1.-.79*windowLight(a+.21*x+.16*sin(position.x*11.+t),.02,.19,.112+f);
      l=mix(l,.035+.055*(x+1.),1.-smoothstep(-.08,.26,flag));
      l+=.61*windowLight(flag,-.34,-.21,.066+f);
      l+=.26*windowLight(flag,-.75,-.54,.12+f);
      l+=.76*windowLight(x-.17*y+.09*z,.83,.94,.035+f);
      l+=.45*windowLight(x+.15*y,-.98,-.93,.025+f);
      l+=.60*windowLight(y+.48*x+.18*z+.13*sin(x*7.+t),-.98,-.81,.055+f);
      l+=.57*windowLight(x-.44*y+.15*sin(3.*y+position.y*9.+t),-.87,-.74,.063+f);
      return l;
    }
    // An asymmetric, curved ellipsoid. Its analytic height and derivatives
    // feed exactly the same silver and edge-light model as the type.
    vec4 addDrops(vec2 point,vec4 body){
      for(int i=0;i<nDrops;i++){
        vec2 d=point-pose[i].xy;
        vec4 s=profile[i];
        if(dot(d,d)>s.x*s.x*2.3)continue;
        vec2 e=pose[i].zw,f=vec2(-e.y,e.x);
        float a=dot(e,d)/s.x;
        if(abs(a)>1.08)continue;
        float k=max(.03,1.+s.z*a);
        float b=(dot(f,d)/s.y-s.w*(1.-a*a))/k;
        float inside=1.-a*a-b*b;
        float cover=clamp(.47+inside*s.y*.16,0.,1.);
        if(cover<=body.a)continue;
        float root=sqrt(max(.002,inside));
        float longSlope=(s.y/s.x)*((k*a+b*(2.*s.w*a-s.z*b))/root-s.z*root);
        body=vec4(e*longSlope+f*(b/root),s.y*k*root,cover);
      }
      return body;
    }
    #ifdef ADVANCED
    vec4 shade(vec2 pos){
    #else
    vec3 shade(vec2 pos){
    #endif
      vec2 q=pos+current(pos);
      #ifdef TOUCH_METAL
      vec2 deltaHand=pos-hand.xy;
      float edgeGuard=smoothstep(.0,.062,min(min(pos.x,pos.y),min(1.-pos.x,1.-pos.y)));
      float influence=(1.-smoothstep(0.,.177,dot(deltaHand,deltaHand)/.177))*hand.z*edgeGuard;
      // Pinch the contour toward the tip and carry a short wake behind it.
      q+=influence*(deltaHand*(.44+.18*hand.w)-drag*.027);
      #endif
      vec4 data=addDrops(q*1080.,texture(src,q));
      float w=max(fwidth(data.a),.009);
      float alpha=smoothstep(.47-.6*w,.47+.6*w,data.a);
      vec2 delta=abs(abs(pos*1080.-vec2(540.5,539.))-vec2(477.5,481.5));
      float mark=(1.-smoothstep(1.,2.,min(delta.x,delta.y)))*(1.-smoothstep(10.,11.,max(delta.x,delta.y)));
      vec3 base=mix(paper,accent,mark);
      vec2 normal=vec2(dot(data.xy,dFdx(q)),-dot(data.xy,dFdy(q)))*1080.;
      float wave=.8*sin(12.*pos.y+6.*pos.x+phase)+.45*cos(19.*pos.x-phase*2.);
      vec2 ripple=vec2(cos(16.*pos.y+8.*pos.x+phase),sin(18.*pos.x-10.*pos.y+phase*2.));
      normal*=.43+.71*rounding+.17*wave;
      normal+=smoothstep(0.,14.,data.z)*(.13+.09*fluid)*ripple;
      #ifdef TOUCH_METAL
      normal+=influence*(deltaHand*6.3-drag*.18)*smoothstep(0.,10.,data.z);
      #endif
      vec3 n=normalize(vec3(normal,1.));
      vec3 r=reflect(vec3(0.,0.,-1.),n);
      #ifdef ADVANCED
      if(reflectAngle!=0.)r.xy=rotateVector(r.xy,reflectAngle);
      #endif
      float sheen=studio(r,pos);
      float light=mix(.36+.38*n.z-.13*n.y,sheen,metal*1.12);
      vec3 tint=ink/vec3(.863,.882,.906);
      vec3 color=light*tint+max(0.,light-.78)*.38*(1.-tint);
      #ifdef ADVANCED
      color*=mix(vec3(1.),highlight,smoothstep(.45,1.,light));
      #endif
      float edge=smoothstep(.52,.91,dot(n.xy,vec2(.36,.93))+.16*wave)
        *(1.-smoothstep(.31,.56,n.z));
      color=mix(color,accent,min(1.,edge*rim*1.94));
      #ifdef ADVANCED
      if(layer>.5)return vec4(clamp(color,0.,1.)*alpha,alpha);
      return vec4(mix(base,clamp(color,0.,1.),alpha),1.);
      #else
      return mix(base,clamp(color,0.,1.),alpha);
      #endif
    }
    void main(){
      vec2 pos=vec2(uv.x,1.-uv.y);
      vec2 u=vec2(.375,.125)*px, v=vec2(-.125,.375)*px;
      #ifdef ADVANCED
      frag=.25*(shade(pos+u)+shade(pos-u)+shade(pos+v)+shade(pos-v));
      #else
      frag=vec4(.25*(shade(pos+u)+shade(pos-u)+shade(pos+v)+shade(pos-v)),1.);
      #endif
    }`);
  function target(size,format=gl.R16F){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,size,size);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const fb=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete relief buffer');
    return {tex,fb,size};
  }
  const raw=target(S,gl.RGBA8),temp=target(S),soft=target(S),empty=target(1);
  const levels=[45,90,180,360,720,1080].map(s=>[target(s),target(s)]);
  const normals=target(S,gl.RGBA16F),contour=target(S);
  function pass(src,dst){
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst?.fb||null);
    gl.viewport(0,0,dst?.size||S,dst?.size||S);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function inflate(){
    gl.useProgram(blur);
    const smooth=signature?.95:hanText?1.79:3.63;
    const width=(.98+smooth*.00064*p.roundness*p.roundness)*detail/5.4;
    const axis=gl.getUniformLocation(blur,'axis');
    gl.uniform2f(axis,width,0);pass(raw,temp);
    gl.uniform2f(axis,0,width);pass(temp,contour);
    gl.useProgram(sculpt);
    gl.uniform4fv(gl.getUniformLocation(sculpt,'tip[0]'),pins);
    gl.uniform1f(gl.getUniformLocation(sculpt,'unitSize'),detail);
    gl.uniform1f(gl.getUniformLocation(sculpt,'strength'),signature?.18:hanText?.77:1.);
    pass(contour,soft);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,soft.tex);
    gl.useProgram(relax);
    const step=gl.getUniformLocation(relax,'stepSize');
    let prev=empty;
    for(const level of levels){
      const s=level[0].size;
      gl.uniform1f(step,S/s);
      for(let i=0;i<(s<=180?24:10);i++){
        const dst=level[i%2];pass(prev,dst);prev=dst;
      }
    }
    gl.useProgram(surface);pass(prev,normals);
  }
  function set(next){
    p={...next};
    canvas.setAttribute('aria-label',p.copy.trim()+'，液态金属海报');
    const key=JSON.stringify([p.copy,p.font,p.size,p.tracking]);
    if(key!==shapeKey){
      typeset();
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,raw.tex);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,mask);
      shapeKey=key;
    }
    if(reliefKey!==key+p.roundness){inflate();reliefKey=key+p.roundness}
    const advanced=p.layer||p.flowAngle||p.viscosity!==50||p.stretch!==50||p.reflectAngle||p.highlight!=='#ffffff';
    const chrome=advanced?(customChrome??=buildChrome(true)):originalChrome;
    gl.useProgram(chrome);
    phase=gl.getUniformLocation(chrome,'phase');
    poses=gl.getUniformLocation(chrome,'pose[0]');shapes=gl.getUniformLocation(chrome,'profile[0]');
    beadCount=gl.getUniformLocation(chrome,'nDrops');
    if(interactive){
      touch=gl.getUniformLocation(chrome,'hand');
      drag=gl.getUniformLocation(chrome,'drag');
    }
    for(const [k,v] of Object.entries({scale:detail,rounding:p.roundness/100,
        fluid:p.flow/100,metal:p.reflection/100,rim:p.rim/100,layer:p.layer?1:0,
        direction:p.flowAngle*Math.PI/180,viscosity:(p.viscosity-50)/50,
        stretch:(p.stretch-50)/50,reflectAngle:p.reflectAngle*Math.PI/180})){
      gl.uniform1f(gl.getUniformLocation(chrome,k),v);
    }
    for(const [k,c] of Object.entries({ink:p.main,paper:p.paper,accent:p.silver,highlight:p.highlight})){
      gl.uniform3fv(gl.getUniformLocation(chrome,k),c.slice(1).match(/../g).map(h=>parseInt(h,16)/255));
    }
  }
  const originalChrome=buildChrome(false);
  let customChrome,phase,poses,shapes,beadCount;
  let touch,drag;
  function draw(fraction,hand){
    const time=Math.PI*2*(fraction%1);
    gl.uniform1f(phase,time);
    if(interactive){
      if(hand){
        gl.uniform4f(touch,hand.x/S,hand.y/S,hand.pressure,hand.speed);
        gl.uniform2f(drag,hand.vx,hand.vy);
      }else gl.uniform4f(touch,0,0,0,0);
    }
    droplets(time,hand);
    pass(normals,null);
  }
  return {set,draw};
}
