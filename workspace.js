// Inspector schema keeps range, numerical entry and reset values together.
const workbench=(()=>{
  const groups={
    layout:[
      ['x','水平位置',-50,50,0,'%'],['y','垂直位置',-50,50,0,'%'],
      ['rotation','旋转',-180,180,0,'°'],['scaleX','横向缩放',20,200,100,'%'],['scaleY','纵向缩放',20,200,100,'%']
    ],
    backdrop:[['gradAngle','渐变角度',-180,180,45,'°']],
    liquid:[
      ['flowAngle','流动方向',-180,180,0,'°'],['viscosity','黏稠感',0,100,50,'%'],
      ['stretch','拉伸幅度',0,100,50,'%'],['reflectAngle','反射角度',-180,180,0,'°']
    ],
    gravity:[
      ['attraction','粒子引力',0,100,50,'%'],['depth','侵蚀深度',0,150,100,'%'],
      ['fan','扩散角度',0,68,25,'°'],['noise','运动随机性',0,100,50,'%'],
      ['returnRate','回聚速度',25,250,100,'%']
    ],
    echo:[
      ['wavelength','波长',200,2000,960,'px'],['opacity','残影透明度',0,100,100,'%'],
      ['falloff','衰减程度',0,250,78,'%'],['phaseOffset','相位偏移',-180,180,0,'°']
    ]
  };
  const base={ratio:'square',align:'center',background:'solid',endColor:'#343c54'};
  const initial={liquid:{highlight:'#ffffff'},gravity:{},echo:{waveSign:1}};
  const fields=[];
  for(const [group,rows] of Object.entries(groups)){
    for(const [key,label,min,max,value,suffix] of rows){
      fields.push(key);
      (initial[group]||base)[key]=value;
      if(!document.getElementById(group+'Fields'))continue;
      const node=document.createElement('div');
      node.className='adjust ext';
      const props=' min="'+min+'" max="'+max+'" step="1" autocomplete="off"';
      node.innerHTML='<label for="'+key+'">'+label+'</label><input id="'+key+'" type="range"'+props+'>'+
        '<label class="number"><input type="number" id="'+key+'Value" aria-label="'+label+'数值"'+props+'><span>'+suffix+'</span></label>';
      document.getElementById(group+'Fields').append(node);
    }
  }
  return {fields,base,initial};
})();

// One native-size effect, composed onto the selected output frame.
// The approved square/solid setting follows the original opaque rendering path.
function makeComposition(canvas,mode,factory,interactive=false){
  const source=document.createElement('canvas');
  source.width=source.height=1080;
  const engine=factory(source,interactive);
  const ctx=canvas.getContext('2d');
  let settings,stamp='',version=0,layout={w:1080,h:1080};
  const probe=document.createElement('canvas');
  probe.width=probe.height=180;
  const scan=probe.getContext('2d',{willReadFrequently:true});
  function measure(){
    scan.clearRect(0,0,180,180);
    scan.drawImage(source,0,0,180,180);
    const d=scan.getImageData(0,0,180,180).data;
    let x=0,y=0;
    for(let i=0;i<32400;i++)if(d[i*4+3]>20){
      x=Math.max(x,Math.abs(i%180-89.5));
      y=Math.max(y,Math.abs((i/180|0)-89.5));
    }
    layout={w:Math.max(24,(x+1)*12),h:Math.max(24,(y+1)*12)};
  }
  function run(time,done,required=false,gesture=null){
    if(mode==='gravity')engine.draw(time,done,required,gesture);
    else {engine.draw(time,gesture);done()}
  }
  function set(p){
    const layer=!!p.exhibit||p.ratio!=='square'||p.background!=='solid'||p.align!=='center'||p.x!==0||p.y!==0||
      p.rotation!==0||p.scaleX!==100||p.scaleY!==100;
    const id=++version;
    settings={...p,layer};
    const w=p.ratio==='wide'?1920:1080,h=p.ratio==='tall'?1920:1080;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    canvas.setAttribute('aria-label',p.copy.trim()+' · '+mode.toUpperCase()+' 海报');
    engine.set(settings);
    const key=JSON.stringify([p.copy,p.font,p.tracking,p.size,p.wave,p.pairs,p.gap,p.beads,p.ratio,p.align]);
    if(mode!=='gravity'&&p.copy.trim()&&layer&&key!==stamp&&(p.align!=='center'||p.ratio!=='square')){
      // Keep the frame anchored to the assembled title throughout a loop.
      run(0,()=>{if(version===id){measure();stamp=key}},true);
    }
  }
  function compose(p){
    const w=canvas.width,h=canvas.height;
    if(!p.layer){ctx.drawImage(source,0,0);return}
    ctx.clearRect(0,0,w,h);
    if(p.background!=='clear'){
      let fill=p.paper;
      if(p.background==='gradient'){
        const a=p.gradAngle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
        const half=(Math.abs(dx)*w+Math.abs(dy)*h)/2;
        fill=ctx.createLinearGradient(w/2-dx*half,h/2-dy*half,w/2+dx*half,h/2+dy*half);
        fill.addColorStop(0,p.paper);fill.addColorStop(1,p.endColor);
      }
      ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
    }
    const {w:bw,h:bh}=layout;
    const fit=p.ratio==='square'?1:Math.max(1,Math.min(1.62,(w-100)/bw,(h-100)/bh));
    const sx=p.scaleX*.01*fit,sy=p.scaleY*.01*fit,angle=p.rotation*Math.PI/180;
    const span=bw*sx*Math.abs(Math.cos(angle))+bh*sy*Math.abs(Math.sin(angle));
    const insetX=Math.min(w*.04,Math.max(0,(w-span)/4));
    const anchor=p.align==='left'?insetX+span/2:p.align==='right'?w-insetX-span/2:w/2;
    ctx.save();
    ctx.translate(anchor+w*p.x/100,h/2+h*p.y/100);ctx.rotate(angle);ctx.scale(sx,sy);
    ctx.drawImage(source,-540,-540);ctx.restore();
    if(p.exhibit)return;
    const inset=mode==='echo'?44:mode==='gravity'?58:61;
    ctx.fillStyle=mode==='liquid'?p.silver:mode==='echo'?p.main:'#dce1e7';
    for(const x of [inset,w-inset])for(const y of [inset,h-inset]){
      ctx.fillRect(x-11,y-1,22,2);ctx.fillRect(x-1,y-11,2,22);
    }
  }
  let serial=0;
  function draw(t,done,gesture){
    const seq=++serial,id=version,p=settings;
    canvas.dataset.rendering='busy';
    run(t,bounds=>{
      // Present completed worker frames even if the next slider event has
      // already arrived. Never paste a stale frame into another aspect ratio.
      if(bounds)layout=bounds;
      if(id===version || (bounds && settings.ratio===p.ratio))compose(p);
      if(seq===serial)canvas.dataset.rendering='idle';
      if(done)done();
    },!!done,interactive?gesture:null);
  }
  return {set,draw,render:(t,gesture)=>new Promise(resolve=>draw(t,resolve,gesture))};
}

// Both pages use the exact same display defaults.
const defaults = {
  ...workbench.base,highlight:'#ffffff',name:'未命名海报',copy:'ECHO',font:'black',size:260,tracking:7,
  main:'#b5ff26',silver:'#dce1e7',paper:'#080808',speed:1,wave:37,pairs:8,gap:8
};
const presets={
  echo:{...defaults,...workbench.initial.echo},
  liquid:{...defaults,...workbench.initial.liquid,copy:'TYPE PLAY',font:'metal',tracking:0,main:'#dce1e7',silver:'#b5ff26',
    roundness:64,flow:56,reflection:85,rim:58,beads:5,drift:62},
  gravity:{...defaults,...workbench.initial.gravity,copy:'字有引力',font:'custom',tracking:0,
    radius:2.2,density:88,direction:40,reach:270,gather:66}
};

const labels={liquid:'液态金属',gravity:'粒子引力',echo:'波形残影'};
const knobs={
  liquid:{key:'flow',name:'流体形变',max:100,unit:'%'},
  gravity:{key:'reach',name:'消散范围',max:460,unit:'px'},
  echo:{key:'wave',name:'波幅',max:80,unit:'px'}
};
const storageKey='typeplay.05b-v031.';
function recall(key,fallback){
  try{return JSON.parse(sessionStorage.getItem(storageKey+key))??fallback}catch{return fallback}
}
function stash(key,value){
  try{sessionStorage.setItem(storageKey+key,JSON.stringify(value));return true}catch{return false}
}
