import * as THREE from './vendor/three.module.js';
import {downloadRooms} from './room-csv.js';
import {placeLabels} from './room-labels.js';

// Screen annotations share the exact model transform, including parcel yaw and layer separation.
export function createRoomOverlay(camera,renderer){
  const $=id=>document.getElementById(id), canvas=$('roomCanvas'), ctx=canvas.getContext('2d');
  const check=$('roomDimensionsChk'), units=$('roomUnits'), pick=$('roomPick'),
    layer=$('modelLayer'), other=$('dimensionChk'), dock=$('roomDock'), rows=$('roomRows');
  let model=null, list=[], selected='', previous=null, stamp='', boxes=[], down=null;
  const number=n=>units.value==='mm'?String(n):(n/1000).toFixed(3);
  const size=r=>number(r.width_mm)+' × '+number(r.depth_mm);
  const changed=el=>el.dispatchEvent(new Event('change',{bubbles:true}));
  $('roomCsv').addEventListener('click', () => {
    if (model && check.checked && !dock.hidden) downloadRooms(list, layer.value);
  });
  function clear(){
    model=null;list=[];boxes=[];stamp='';rows.replaceChildren();ctx.clearRect(0,0,canvas.width,canvas.height);
    dock.hidden=canvas.hidden=pick.hidden=units.hidden=check.disabled=true;
    $('roomWait').hidden=false;
    document.body.classList.remove('measuring');
  }
  function reset(){
    clear();previous=null;selected='';check.checked=false;
  }
  function bind(parsed,parent,gap){
    if(!parsed.page_binding || !parsed.measured.exact || !parsed.room_schedule?.some(a=>a.length)){
      reset(); $('roomWait').textContent='缺少可核对的房间数据';return;
    }
    model={parsed,parent,gap};
    $('roomWait').hidden=true;check.disabled=false;
    check.parentNode.title='单层查看净尺寸，分层展开时可同时对照多层';
    pick.replaceChildren(...parsed.room_schedule.map((_,i)=>new Option((i+1)+' 层',String(i))));
    if(layer.value==='all' && gap>0)pick.add(new Option('分层展开','all'));
    if(layer.value==='-1'||(layer.value==='all'&&!gap)){check.checked=false;previous=null;selected='';}
    display();
  }
  function selectRoom(id,scroll){
    selected=selected===id?'':id;
    stamp='';
    for(const el of rows.children){
      const on=el.dataset.id===selected;
      el.setAttribute('aria-pressed',String(on));
      if(on&&scroll)el.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    const r=list.find(r=>r.id===selected);
    $('roomKey').textContent=r ? r.id+' · '+r.plan+(r.sheet?' / '+r.sheet:' · 附属区')+
      (r.kind==='chord'?' · 过标点的两条局部截线，面积按轮廓计算。':r.kind==='pending'?' · 原始轮廓或尺寸缺失，待复核。':' · 建筑局部坐标，蓝线为宽，橙线为进深。')
      :'点击标注或清单核对位置。编号对应楼层和房号，带 F 的为附属区。';
    draw();
  }
  function display(){
    const on=check.checked&&!check.disabled&&model;
    document.body.classList.toggle('measuring',!!on);
    dock.hidden=canvas.hidden=pick.hidden=units.hidden=!on;
    stamp='';boxes=[];rows.replaceChildren();
    if(!on){list=[];return;}
    pick.value=layer.value;
    const schedule=model.parsed.room_schedule;
    list=layer.value==='all'?schedule.flat():(schedule[Number(layer.value)]||[]);
    $('roomCsv').disabled = !list.length;
    $('roomTitle').textContent=(layer.value==='all'?'全楼':(Number(layer.value)+1)+' 层')+' · '+list.length+' 个空间';
    for(const r of list){
      const btn=document.createElement('button'), detail=document.createElement('span');
      btn.type='button';btn.dataset.id=r.id;
      btn.textContent=r.id+'　'+r.name+(r.kind==='chord'?' · 局部截线':'');
      detail.textContent=r.kind==='pending'?'数据待复核':size(r)+'　'+r.area_m2+' m²';
      btn.append(detail);btn.addEventListener('click',()=>selectRoom(r.id,false));rows.append(btn);
    }
    const keep=list.some(r=>r.id===selected)?selected:'';
    selected='';selectRoom(keep,true);
  }
  check.addEventListener('change',()=>{
    if(!model)return;
    if(check.checked){
      previous={layer:layer.value,dim:other.checked};
      other.checked=false;
      if(layer.value==='-1'||(layer.value==='all'&&model.gap<=0))layer.value='0';
      if(layer.value!==previous.layer||previous.dim)changed(layer);else display();
    }else{
      const old=previous;previous=null;selected='';display();
      if(old&&(old.dim||layer.value!==old.layer)){layer.value=old.layer;other.checked=old.dim;changed(layer);}
    }
  });
  other.addEventListener('change',()=>{if(other.checked){check.checked=false;previous=null;selected='';display();}});
  pick.addEventListener('change',()=>{layer.value=pick.value;changed(layer);});
  units.addEventListener('change',display);
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!down||canvas.hidden||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    const b=boxes.find(b=>Math.abs(b.x-e.clientX)<=b.w/2&&Math.abs(b.y-e.clientY)<=b.h/2);
    if(b)selectRoom(b.p.id,true);
    down=null;
  });
  function draw(){
    if(!model||canvas.hidden)return;
    const {parent,parsed,gap}=model,[ox,oy]=parsed.measured.origin;
    const W=innerWidth,H=innerHeight,dpr=Math.min(devicePixelRatio||1,2);
    parent.updateWorldMatrix(true,false);
    const key=[W,H,dpr,document.body.className,...camera.matrixWorld.elements,...camera.projectionMatrix.elements,...parent.matrixWorld.elements].join();
    if(stamp===key)return;
    stamp=key;
    if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){
      canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
      canvas.style.width=W+'px';canvas.style.height=H+'px';
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    const side=$('sidebar').getBoundingClientRect(),right=dock.getBoundingClientRect();
    const frame={left:side.right+7,right:right.width&&W>810?right.left-8:W-7,
      top:$('roomMeasureBar').getBoundingClientRect().bottom+8,
      bottom:right.width&&W<=810?right.top-6:H-($('statusBar').offsetHeight?52:8)};
    const project=(r,[x,y])=>{
      const z=Number(parsed.levels[r.floor].elevation)+gap*r.floor+.045;
      const v=new THREE.Vector3(x-ox,z,oy-y).applyMatrix4(parent.matrixWorld).project(camera);
      return {x:(1+v.x)*W/2,y:(1-v.y)*H/2,z:v.z};
    };
    const valid=list.filter(r=>r.kind!=='pending');
    const points=valid.map(r=>({...project(r,r.anchor),r,id:r.id,active:r.id===selected,w:116,h:52}))
      .filter(p=>p.z>=-1&&p.z<=1);
    boxes=placeLabels(points,frame);
    const compact=boxes.filter(b=>b.compact).length;
    const summary='净宽 × 净进深（'+units.value+'）· 面积 m²'+
      (compact?' · '+compact+' 个简标':'')+(valid.length>boxes.length?' · '+(valid.length-boxes.length)+' 个视区外':'')+
      (valid.length<list.length?' · '+(list.length-valid.length)+' 个待核':'');
    if($('roomNote').textContent!==summary)$('roomNote').textContent=summary;
    ctx.save();ctx.beginPath();ctx.rect(frame.left,frame.top,Math.max(0,frame.right-frame.left),Math.max(0,frame.bottom-frame.top));ctx.clip();
    const line=(a,b,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()};
    const active=valid.find(r=>r.id===selected);
    if(active){
      const poly=active.ring.map(p=>project(active,p));
      if(poly.every(p=>p.z>=-1&&p.z<=1)){
        ctx.beginPath();poly.forEach(p=>ctx.lineTo(p.x,p.y));ctx.closePath();
        ctx.fillStyle='#1ba88644';ctx.fill();ctx.strokeStyle='#086652';ctx.lineWidth=2;ctx.stroke();
        active.axes.forEach((axis,i)=>{
          const [a,b]=axis.map(p=>project(active,p)),c=i?'#d35c10':'#1665b3';
          line(a,b,'#fff',5);line(a,b,c,3);
          const angle=Math.atan2(b.y-a.y,b.x-a.x)+Math.PI/2,dx=6*Math.cos(angle),dy=6*Math.sin(angle);
          for(const p of [a,b])line({x:p.x-dx,y:p.y-dy},{x:p.x+dx,y:p.y+dy},c,3);
        });
      }
    }
    for(const {p,x,y,d} of boxes)if(d>10){
      line(p,{x,y},'#fff',3);line(p,{x,y},'#14594e',1.3);ctx.fillStyle='#0f6758';
      ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const {p,x,y,w,h,compact} of boxes){
      const {r,active}=p;
      ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,6);
      ctx.fillStyle=active?'#243642':'rgba(255,255,255,.97)';ctx.fill();
      ctx.strokeStyle=active?'#90fae1':'#8c9da7';ctx.lineWidth=active?2:1;ctx.stroke();
      ctx.fillStyle=active?'white':'#20323d';ctx.font='bold 12px "Microsoft YaHei",sans-serif';
      if(compact){ctx.fillText(r.id,x,y,w-6);continue}
      ctx.fillText(r.id+'  '+r.name,x,y-15,w-8);
      ctx.font='12px Arial,sans-serif';ctx.fillText(size(r)+' '+units.value,x,y+1,w-7);
      ctx.fillStyle=active?'#b4fff1':'#305b54';
      ctx.fillText((r.kind==='chord'?'截线 · ':'')+r.area_m2+' m²',x,y+16,w-8);
    }
    ctx.restore();
  }
  function snapshot(base){
    if(canvas.hidden)return base.toDataURL('image/png');
    draw();
    const image=document.createElement('canvas'),scale=base.width/innerWidth;
    const W=base.width/scale,H=base.height/scale;
    const count=Math.max(12,Math.floor((H-128)/42)),cols=Math.max(1,Math.ceil(list.length/count));
    const width=W+cols*276,height=Math.max(H,128+42*Math.min(count,list.length));
    // Browser limits large raster canvases. Keep every row, scaling down only for oversized views.
    const ratio=Math.min(scale,15000/width,15000/height,Math.sqrt(35000000/(width*height)));
    image.width=Math.ceil(width*ratio);image.height=Math.ceil(height*ratio);
    const c=image.getContext('2d');c.scale(ratio,ratio);
    c.fillStyle='#f5f7f8';c.fillRect(0,0,width,height);c.drawImage(base,0,0,W,H);c.drawImage(canvas,0,0,W,H);
    c.fillStyle='#263745';c.fillRect(W,0,width-W,71);c.fillStyle='white';
    c.font='bold 17px Microsoft YaHei';c.fillText('房间尺寸表    /    '+$('roomTitle').textContent,W+14,28);
    c.font='13px Microsoft YaHei';c.fillText('净宽 × 净进深（'+units.value+'）   ·   净面积 m²',W+14,53);
    list.forEach((r,i)=>{
      const x=W+14+276*Math.floor(i/count),y=94+42*(i%count);
      if(r.id===selected){c.fillStyle='#d4ede7';c.fillRect(x-8,y-17,264,41)}
      c.font='bold 13px Microsoft YaHei';c.fillStyle='#263745';
      c.fillText(r.id+'  '+r.name,x,y,136);
      c.font='12px Arial';c.fillText(r.plan+(r.sheet?' / '+r.sheet:''),x+151,y,100);
      c.fillStyle='#34574e';c.font='13px Microsoft YaHei';
      c.fillText(r.kind==='pending'?'待复核':(r.kind==='chord'?'局部截线  ':'')+size(r)+'   ·   '+r.area_m2+' m²',x,y+17,248);
    });
    c.font='12px Microsoft YaHei';c.fillStyle='#45615d';
    c.fillText('方案核对用    /    异形区域按轮廓计面积',W+14,height-18);
    return image.toDataURL('image/png');
  }
  clear();
  return {bind,clear,reset,draw,snapshot,get boxes(){return boxes}};
}
