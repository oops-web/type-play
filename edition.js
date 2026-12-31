// Native scrolling also supports touch, trackpads and keyboard focus.
(()=>{
 const rail=document.querySelector('#ed-strip');
 const items=Array.from(rail.children);
 const prev=document.querySelector('#ed-prev'),next=document.querySelector('#ed-next');
 const count=document.querySelector('#ed-count');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let stops=[],pending=false,index=0;
 function measure(){
   const first=items[0].offsetLeft;
   stops=items.map(item=>item.offsetLeft-first);
   update();
 }
 function update(){
   pending=false;
   const x=rail.scrollLeft;
   index=stops.reduce((a,v,i)=>Math.abs(x-v)<Math.abs(x-stops[a])?i:a,0);
   if(x>=rail.scrollWidth-rail.clientWidth-2)index=items.length-1;
   prev.disabled=index===0;
   next.disabled=index===items.length-1;
   count.textContent=String(index+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
 }
 function move(i){
   index=Math.min(items.length-1,Math.max(0,i));
   rail.scrollTo({left:stops[index],behavior:reduce.matches?'instant':'smooth'});
 }
 prev.onclick=()=>move(index-1);
 next.onclick=()=>move(index+1);
 rail.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey)return;
   const to={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:items.length-1}[e.key];
   if(to===undefined)return;
   e.preventDefault();
   move(to);
   if(e.target!==rail)items[index].querySelector('a').focus({preventScroll:true});
 });
 rail.addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(update)}},{passive:true});
 prev.parentNode.hidden=false;
 measure();
 window.addEventListener('resize',measure);
})();
