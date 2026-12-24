// Screen-space layout. All positions are CSS pixels; room dimensions never enter the fit.
export const settings = {gap:3,reach:2,step:0.35,pressure:64};
const overlap=(x,y,w,h,b,g=0)=>Math.abs(b.x-x)<(w+b.w)/2+g && Math.abs(b.y-y)<(h+b.h)/2+g;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function placeLabels(points,frame,tuning=settings) {
  const {left,right,top,bottom}=frame, {gap,reach,step,pressure}=tuning;
  const boxes=[], pending=[];
  const targets=points.filter(p=>p.x>=left && p.x<=right && p.y>=top && p.y<=bottom)
    .map(p=>({...p,crowd:points.filter(q=>p!==q&&overlap(p.x,p.y,p.w,p.h,q,gap)).length}))
    .sort((a,b)=>Number(!!b.active)-Number(!!a.active)||b.crowd-a.crowd);
  function place(p,compact) {
    const w=compact?44:p.w, h=compact?22:p.h;
    if(w>right-left || h>bottom-top)return false;
    let best=null,score=Infinity;
    function trial(dx,dy) {
      const x=clamp(p.x+dx,left+w/2,right-w/2),y=clamp(p.y+dy,top+h/2,bottom-h/2);
      const d=Math.hypot(x-p.x,y-p.y);
      if(d>=score || boxes.some(b=>overlap(x,y,w,h,b,gap)))return;
      let cost=d;
      for (const q of targets) {
        if(p!==q && Math.abs(x-q.x)<w/2+3 && Math.abs(y-q.y)<h/2+3)cost+=pressure;
      }
      if(cost<score){score=cost;best={p,x,y,w,h,d,compact};}
    }
    trial(0,0);
    for(let i=1;i<=reach && score>0;i++){
      const sx=(w+gap)*i*step,sy=(h+gap)*i*step;
      for(const sign of [-1,1]){
        trial(0,sign*sy);trial(sign*sx,0);
        trial(sign*sx,sy);trial(sign*sx,-sy);
      }
    }
    if(!best && compact){
      // A narrow corridor can exhaust all nearby slots. Use the nearest free number.
      for(let y=top+h/2;y<=bottom-h/2;y+=h+gap)
        for(let x=left+w/2;x<=right-w/2;x+=w+gap)trial(x-p.x,y-p.y);
    }
    if(best) boxes.push(best);
    return !!best;
  }
  for(const p of targets) if(!place(p,false))pending.push(p);
  for(const p of pending)place(p,true);
  return boxes;
}
