// Self-contained offline muxers. Mux only complete, monotonically timed
// WebCodecs samples. Durations come from the editor clock, never wall time.
const posterVideo=(()=>{
  const bytes=(...a)=>Uint8Array.of(...a);
  const be=(value,n=4)=>{
    const a=new Uint8Array(n);
    for(let i=n-1;i>=0;i--){a[i]=value&255;value=Math.floor(value/256)}
    return a;
  };
  const ascii=s=>new TextEncoder().encode(s);
  function join(...pieces){
    const out=new Uint8Array(pieces.reduce((n,x)=>n+x.length,0));
    let i=0;
    for(const a of pieces){out.set(a,i);i+=a.length}
    return out;
  }
  function webm(samples,fps,w,h){
    const uint=n=>be(n,n<256?1:n<65536?2:n<16777216?3:4);
    function elem(id,...parts){
      const len=parts.reduce((a,p)=>a+p.length,0);
      let n=1;while(len>=2**(7*n)-1)n++;
      return join(uint(id),be(2**(7*n)+len,n),...parts);
    }
    const int=(id,n)=>elem(id,uint(n)),str=(id,s)=>elem(id,ascii(s));
    const header=elem(0x1a45dfa3,int(0x4286,1),int(0x42f7,1),int(0x42f2,4),
      int(0x42f3,8),str(0x4282,'webm'),int(0x4287,4),int(0x4285,2));
    const duration=new Uint8Array(8);
    new DataView(duration.buffer).setFloat64(0,samples.length*1000/fps);
    const info=elem(0x1549a966,int(0x2ad7b1,1000000),str(0x4d80,'TYPE PLAY'),
      str(0x5741,'TYPE PLAY'),elem(0x4489,duration));
    const track=elem(0x1654ae6b,elem(0xae,int(0xd7,1),int(0x73c5,1),int(0x83,1),
      int(0x23e383,Math.round(1e9/fps)),str(0x86,'V_VP8'),elem(0xe0,int(0xb0,w),int(0xba,h))));
    const clusters=[],cues=[];
    let offset=info.length+track.length;
    for(let i=0;i<samples.length;){
      const start=Math.round(i*1000/fps),blocks=[];
      cues.push(elem(0xbb,int(0xb3,start),elem(0xb7,int(0xf7,1),int(0xf1,offset))));
      do{
        const s=samples[i],time=Math.round(i*1000/fps)-start;
        blocks.push(elem(0xa3,bytes(0x81),be(time,2),bytes(s.key?128:0),s.data));
        i++;
      }while(i<samples.length&&!samples[i].key);
      const cluster=elem(0x1f43b675,int(0xe7,start),...blocks);
      clusters.push(cluster);offset+=cluster.length;
    }
    const index=elem(0x1c53bb6b,...cues);
    return new Blob([header,be(0x18538067),be(0x40000000000+offset+index.length,6),
      info,track,...clusters,index],{type:'video/webm'});
  }

  function mp4(samples,fps,w,h,description){
    if(!description)throw Error('H.264 编码器未提供配置，请使用 WebM。');
    const box=(name,...parts)=>join(be(8+parts.reduce((n,p)=>n+p.length,0)),ascii(name),...parts);
    const full=(name,flags,...parts)=>box(name,be(flags),...parts);
    const u16=x=>be(x,2),zero=n=>new Uint8Array(n);
    const matrix=join(be(65536),zero(12),be(65536),zero(12),be(0x40000000));
    const ftyp=box('ftyp',ascii('isom'),be(512),ascii('isomiso2avc1mp41'));
    const n=samples.length,keys=[];
    samples.forEach((s,i)=>{if(s.key)keys.push(be(i+1))});
    const avc=box('avc1',zero(6),u16(1),zero(16),u16(w),u16(h),be(72<<16),be(72<<16),
      zero(4),u16(1),zero(32),u16(24),u16(65535),box('avcC',description));
    const tables=box('stbl',
      full('stsd',0,be(1),avc),
      full('stts',0,be(1),be(n),be(1)),
      full('stss',0,be(keys.length),...keys),
      full('stsc',0,be(1),be(1),be(n),be(1)),
      full('stsz',0,be(0),be(n),...samples.map(s=>be(s.data.length))),
      full('stco',0,be(1),be(ftyp.length+8)));
    const minf=box('minf',full('vmhd',1,zero(8)),box('dinf',full('dref',0,be(1),full('url ',1))),tables);
    const mdia=box('mdia',full('mdhd',0,zero(8),be(fps),be(n),u16(0x55c4),zero(2)),
      full('hdlr',0,zero(4),ascii('vide'),zero(12),ascii('TYPE PLAY'),bytes(0)),minf);
    const trak=box('trak',full('tkhd',7,zero(8),be(1),zero(4),be(n),zero(16),matrix,be(w<<16),be(h<<16)),mdia);
    const moov=box('moov',full('mvhd',0,zero(8),be(fps),be(n),be(65536),u16(256),zero(10),matrix,zero(24),be(2)),trak);
    const length=samples.reduce((a,s)=>a+s.data.length,8);
    return new Blob([ftyp,be(length),ascii('mdat'),...samples.map(s=>s.data),moov],{type:'video/mp4'});
  }

  function config(format,width,height,framerate,particles=false){
    const avc=format==='mp4';
    const base={codec:avc?'avc1.42E02A':'vp8',width,height,framerate,
      // Independently moving grains have much less temporal redundancy.
      bitrate:Math.round(Math.min(48000000,Math.max(3500000,width*height*framerate*(particles?1.14:.32)))),
      latencyMode:'quality'};
    if(avc)base.avc={format:'avc'};
    return base;
  }
  async function supported(format,w,h,fps,particles=false){
    try{return !!(await VideoEncoder.isConfigSupported(config(format,w,h,fps,particles))).supported}
    catch{return false}
  }
  async function encode({format,canvas,fps,frames,render,progress,signal,particles}){
    const {width:w,height:h}=canvas;
    const framesOut=[];
    let error,description;
    function check(){signal.throwIfAborted();if(error)throw error}
    const encoder=new VideoEncoder({
      error:e=>{error=e},
      output(chunk,meta){
        if(meta.decoderConfig?.description)description=new Uint8Array(meta.decoderConfig.description);
        const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
        framesOut.push({key:chunk.type==='key',time:chunk.timestamp,data});
      }
    });
    const close=()=>{if(encoder.state!=='closed')encoder.close()};
    signal.addEventListener('abort',close,{once:true});
    const stamp=i=>Math.round(1e6*i/fps);
    try{
      encoder.configure(config(format,w,h,fps,particles));
      for(let i=0;i<frames;i++){
        check();
        await render(i/frames);
        check();
        const frame=new VideoFrame(canvas,{timestamp:stamp(i),duration:stamp(i+1)-stamp(i),alpha:'discard'});
        try{encoder.encode(frame,{keyFrame:i%fps===0})}finally{frame.close()}
        while(encoder.encodeQueueSize>4){check();await new Promise(r=>setTimeout(r,6))}
        if(i%3===0||i===frames-1){
          progress(i+1,frames);
          await new Promise(r=>setTimeout(r,0));
        }
      }
      await encoder.flush();check();
      if(framesOut.length!==frames||!framesOut[0].key||framesOut.some((s,i)=>Math.abs(s.time-stamp(i))>1)){
        throw Error('编码器遗漏了帧或帧序异常。请降低帧率或更换格式。');
      }
      return format==='webm'?webm(framesOut,fps,w,h):mp4(framesOut,fps,w,h,description);
    }finally{signal.removeEventListener('abort',close);close()}
  }
  return {supported,encode};
})();
