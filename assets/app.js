'use strict';
const $=s=>document.querySelector(s), mapEl=$('#map'), editor=$('#editor'), tray=$('#tray'), props=$('#props');
const STORE='atlas.locations.v1';
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const fmt=x=>Math.round(x*10)/10;
const safe=(str,max)=>String(str).trim().slice(0,max);
let docs=[], current=null, tab=null, selection=null, tool=null, width=22, past=[],future=[], vp={x:0,y:0,w:W,h:H}, gesture=null,draft=null;
let suppress=false, exporting=false, modalAction=null, toastTimer;
const pointers=new Map();
const tabs=[['objects','♧','Объекты'],['groups','▧','Группы'],['marks','⌖','Значки'],['text','Т','Текст'],['brush','∿','Кисть']];
const pick=id=>current?.items.find(o=>o.id===id);
const newObject=(k,x,y,extra={})=>({id:uid(),k,x,y,s:1,...extra});
const newMap=name=>({id:uid(),name,items:[],grid:true,updated:Date.now()});
function demo(){
 const m=newMap('Тихая поляна');
 for(const [k,x,y,s,extra] of [
 ['lake',812,255,3.55,{sy:4.15}],['forest',115,110,1.35],['forest',263,94,1.22],['forest',429,87,1.38],
 ['forest',634,116,1.42],['forest',1094,97,1.53],['forest',116,285,1.58],['forest',118,542,1.43],['forest',215,687,1.52],
 ['forest',1131,640,1.53],['forest',1011,715,1.38],['forest',557,713,1.38],['forest',373,709,1.31],
 ['tree',310,182,1.03],['tree',506,169,1.2],['tree',1057,294,1.17],['tree',774,623,1.13],
 ['thicket',225,443,1.03],['thicket',578,289,1.12],['thicket',680,577,1.2],['bush',353,305,1.05],
 ['bush',433,558,.92],['bush',776,399,1.1],['hut',457,392,1.32],['cave',1051,464,1.28],
 ['rock',1016,413,1.2],['stones',1113,416,1.09],['bridge',863,508,.92],['start',365,714,1.15],
 ['fire',489,512,1.15],['friendly',639,401,1.15,{label:'Заяц'}],['hostile',1099,505,1.15],
 ['quest',578,469,1.15,{label:'Найти черепаху'}],['npc',445,443,1.15],['exit',746,119,1.1],
 ['resource',717,626,1.13],['text',733,207,1,{label:'Тихий пруд'}],['text',1020,553,1,{label:'Пещера'}]
 ])m.items.push(newObject(k,x,y,{s,...extra}));
 m.items.push(
  newObject('road',0,0,{width:22,pts:[[357,780],[361,722],[368,646],[402,582],[446,524],[524,479],[597,429],[630,365],[655,273],[710,164],[758,112]]}),
  newObject('road',0,0,{width:18,pts:[[401,582],[498,621],[622,574],[755,539],[860,507],[932,512],[1002,504],[1058,483]]}),
  newObject('river',0,0,{width:34,pts:[[978,0],[946,109],[912,179],[947,283],[915,368],[866,463],[862,534],[894,613],[880,700],[825,780]]}));
 return m;
}
function persist(showError=true){
 try {localStorage.setItem(STORE,JSON.stringify(docs));return true;}catch(e){if(showError)toast('Не удалось сохранить: на устройстве мало места.');return false;}
}
function loadMaps(){
 try{const raw=localStorage.getItem(STORE);if(raw){const result=JSON.parse(raw);if(Array.isArray(result)){docs=result;return;}}}catch(e){toast('Не удалось прочитать сохранённые карты');}
 docs=[demo()];persist();
}
function home(){
 current=null;editor.classList.add('hidden');$('#home').classList.remove('hidden');
 const list=$('#mapList');
 list.innerHTML=docs.length?'':'<div class="empty">Карт пока нет. Создай первую схему.</div>';
 for(const d of docs.slice().sort((a,b)=>b.updated-a.updated)){
   const card=document.createElement('article');card.className='card';
   card.innerHTML='<button class="cover" data-open="'+d.id+'" aria-label="Открыть '+esc(d.name)+'"><svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid slice">'+sceneSvg(d.items,{grid:false,prefix:'c'+d.id})+'</svg></button><section><button class="open" data-open="'+d.id+'">'+esc(d.name)+'<small>'+d.items.length+' на карте</small></button><button data-copy="'+d.id+'" aria-label="Копировать карту">⧉</button><button data-remove="'+d.id+'" class="danger" aria-label="Удалить карту">×</button></section>';
   list.append(card);
 }
}
function dialog(title,fields,go,ok='Готово'){
 $('#modalTitle').textContent=title;$('#ok').textContent=ok;
 $('#modalBody').innerHTML=fields.map(f=>f.type==='message'?'<p>'+esc(f.label)+'</p>':'<label>'+esc(f.label)+(f.type==='area'?'<textarea name="'+f.name+'" maxlength="'+f.max+'" rows="3">'+esc(f.value||'')+'</textarea>':'<input name="'+f.name+'" value="'+esc(f.value||'')+'" maxlength="'+f.max+'">')+'</label>').join('');
 modalAction=go;$('#modal').showModal();
}
$('#form').addEventListener('submit',e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));if(modalAction?.(p)!==false)$('#modal').close();});
$('#cancel').onclick=()=>$('#modal').close();
$('#new').onclick=()=>dialog('Новая карта',[{name:'name',label:'Название',max:70,value:''}],p=>{const m=newMap(safe(p.name,70)||'Новая карта');docs.push(m);persist();openMap(m);},'Создать');
$('#mapList').onclick=e=>{
 const b=e.target.closest('button');
 if(!b)return;
 const d=docs.find(doc=>Object.values(b.dataset).includes(doc.id));
 if(!d)return;
 if(b.dataset.open)openMap(d);
 if(b.dataset.copy){const c=clone(d);c.id=uid();c.name=safe(d.name+' (копия)',70);c.updated=Date.now();docs.push(c);persist();home();}
 if(b.dataset.remove)dialog('Удалить карту?',[{type:'message',label:'«'+d.name+'» будет удалена с телефона.'}],()=>{docs=docs.filter(x=>x!==d);persist();home();},'Удалить');
};
function openMap(d){
 current=d;tab=null;selection=null;tool=null;past=[];future=[];gesture=null;draft=null;pointers.clear();suppress=false;
 $('#home').classList.add('hidden');editor.classList.remove('hidden');controls();fit();
}
function snapshot(){return clone({items:current.items,name:current.name,grid:current.grid});}
function applyState(state){
 current.items=state.items;current.name=state.name;current.grid=state.grid;
 selection=pick(selection)?selection:null; save();controls();paint();
}
function commit(before){
 if(JSON.stringify(before)===JSON.stringify(snapshot()))return;
 past.push(before);if(past.length>60)past.shift();future=[];save();controls();paint();
}
function save(){current.updated=Date.now();persist();}
function undo(){if(past.length){future.push(snapshot());applyState(past.pop());}}
function redo(){if(future.length){past.push(snapshot());applyState(future.pop());}}
function view(){mapEl.setAttribute('viewBox',[vp.x,vp.y,vp.w,vp.h].join(' '));}
function fit(){
 const r=mapEl.getBoundingClientRect();if(!r.width||!r.height)return;
 const k=Math.max((W+56)/r.width,(H+56)/r.height);
 vp={x:(W-r.width*k)/2,y:(H-r.height*k)/2,w:r.width*k,h:r.height*k};paint();
}
function zoom(f,cx=vp.x+vp.w/2,cy=vp.y+vp.h/2){
 const r=mapEl.getBoundingClientRect();if(!r.width||!r.height)return;
 const initial=Math.max((W+56)/r.width,(H+56)/r.height)*r.width;
 const w=clamp(vp.w*f,initial*.11,initial*1.65), k=w/vp.w;
 vp={x:cx-(cx-vp.x)*k,y:cy-(cy-vp.y)*k,w,h:vp.h*k};constrain();view();
}
function constrain(){
 vp.x=clamp(vp.x,-vp.w*.8,W-vp.w*.2);
 vp.y=clamp(vp.y,-vp.h*.8,H-vp.h*.2);
}
window.addEventListener('resize',()=>{if(current&&!gesture&&!$('#modal').open)fit();});
function paint(){
 if(!current)return;view();mapEl.innerHTML=sceneSvg(current.items,{interactive:true,selected:selection,grid:current.grid!==false,draft});
}
function controls(){
 if(!current)return;
 $('#title').textContent=current.name;
 $('[data-act=undo]').disabled=!past.length;
 $('[data-act=redo]').disabled=!future.length;
 $('#nav').innerHTML=tabs.map(([key,icon,label])=>'<button data-tab="'+key+'" class="'+(key===tab?'active':'')+'" aria-pressed="'+(key===tab)+'"><b>'+icon+'</b>'+label+'</button>').join('');
 tray.classList.toggle('hidden',!tab);
 if(tab==='text')tray.innerHTML='<button data-act="addText" class="accent">＋ Добавить подпись</button>';
 else if(tab){
   tray.innerHTML='<div class="choices">'+CATS[tab].map(k=>'<button class="tile '+(tool===k?'active':'')+'" data-add="'+k+'">'+artIcon(k)+esc(ART[k].name)+'</button>').join('')+'</div>';
   if(tab==='brush'){
     const knob=document.createElement('label');
     knob.innerHTML='Толщина <input aria-label="Толщина кисти" type="range" min="5" max="60" value="'+width+'" id="width"> <span>'+width+'</span>';
     tray.append(knob);
     $('#width').oninput=e=>{width=Number(e.target.value);e.target.nextElementSibling.textContent=width;};
   }
 }
 const o=pick(selection);
 props.classList.toggle('hidden',!o);
 if(o){
   const b=(a,n)=>'<button data-act="'+a+'">'+n+'</button>';
   props.innerHTML='<strong>'+esc(ART[o.k].name)+'</strong>'+b('smaller','− Размер')+b('bigger','＋ Размер')
     +(o.k==='lake'?b('wider','Шире')+b('narrower','У́же'):'')
     +(o.k==='text'||CATS.marks.includes(o.k)?b('edit','Подпись'):'')
     +(GROUPS[o.k]?b('split','Разгруппировать'):'')+b('duplicate','Копия')+b('del','Удалить');
 }
 $('#tip').textContent=tool?ART[tool].name+': проведи пальцем по карте':'Два пальца: масштаб и перемещение';
}
function center(){
 return [clamp(vp.x+vp.w/2,55,W-55),clamp(vp.y+vp.h/2,55,H-55)];
}
function insert(k,extra={}){
 const before=snapshot(),[x,y]=center(),o=newObject(k,x,y,extra);
 current.items.push(o);selection=o.id;tab=null;tool=null;commit(before);
}
function editLabel(o){
 const mark=o&&CATS.marks.includes(o.k);
 dialog(mark?'Подпись к метке':o?'Изменить подпись':'Добавить подпись',
   [{name:'label',label:mark?'Название (необязательно)':'Текст',max:mark?42:90,value:o?.label},
   ...(mark?[{name:'note',label:'Пояснение (необязательно)',type:'area',max:160,value:o.note}]:[])],
   p=>{
      const label=safe(p.label,mark?42:90);
      if(!mark&&!label)return false;
      if(!o){insert('text',{label});return;}
      const before=snapshot();o.label=label;if(mark)o.note=safe(p.note,160);commit(before);
   });
}
function applyAction(key){
 if(!current)return;
 switch(key){
  case 'home':home();return;
  case 'rename':dialog('Название карты',[{name:'name',label:'Название',max:70,value:current.name}],p=>{if(!safe(p.name,70))return false;const before=snapshot();current.name=safe(p.name,70);commit(before);});return;
  case 'undo':undo();return;
  case 'redo':redo();return;
  case 'fit':fit();return;
  case 'zin':zoom(.78);return;
  case 'zout':zoom(1.28);return;
  case 'grid':{const before=snapshot();current.grid=current.grid===false;commit(before);return;}
  case 'export':doExport();return;
  case 'file':saveEditableMap(current);return;
  case 'addText':editLabel(null);return;
 }
 const o=pick(selection);if(!o)return;
 if(key==='edit'){editLabel(o);return;}
 const before=snapshot();
 if(key==='del'){current.items=current.items.filter(x=>x!==o);selection=null;}
 if(key==='duplicate'){
    const c=clone(o);c.id=uid();
    if(brush(c))c.pts=c.pts.map(([x,y])=>[clamp(x+26,0,W),clamp(y+26,0,H)]);
    else {c.x=clamp(c.x+26,0,W);c.y=clamp(c.y+26,0,H);}
    current.items.push(c);selection=c.id;
 }
 if(key==='split'&&GROUPS[o.k]){
    current.items=current.items.filter(x=>x!==o);
    current.items.push(...GROUPS[o.k].map(([k,x,y,s])=>newObject(k,o.x+x*o.s,o.y+y*o.s,{s:s*o.s})));selection=null;
 }
 if(key==='smaller'||key==='bigger'){
    const f=key==='smaller'?1/1.18:1.18;
    if(brush(o))o.width=clamp(Math.round(o.width*f),5,100);
    else {o.s=fmt(clamp(o.s*f,.35,5));if(o.sy)o.sy=fmt(clamp(o.sy*f,.35,5));}
 }
 if(key==='wider'||key==='narrower'){
   if(!o.sy)o.sy=o.s;o.s=fmt(clamp(o.s*(key==='wider'?1.2:1/1.2),.35,5));
 }
 commit(before);controls();paint();
}
async function doExport(){
 if(exporting)return;exporting=true;
 const b=$('[data-act=export]');b.disabled=true;const m=clone(current);
 try{
  toast('Готовлю два листа PDF…');
  const file=await pdfOf(m);
  const title=m.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim()||'Карта';
  downloadPdf(file,title+'.pdf');
 }catch(e){console.error(e);toast('Не удалось создать PDF');}
 finally{b.disabled=false;exporting=false;}
}
editor.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.act)applyAction(b.dataset.act);
 if(b.dataset.tab){
   tab=tab===b.dataset.tab?null:b.dataset.tab;
   if(tab!=='brush')tool=null;else if(!tool)tool='road';
   selection=null;controls();paint();
 }
 if(b.dataset.add){
   if(tab==='brush'){tool=b.dataset.add;selection=null;controls();paint();}
   else insert(b.dataset.add);
 }
});
function toast(t){
 const b=$('#toast');b.textContent=t;b.classList.remove('hidden');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>b.classList.add('hidden'),2400);
}
function coords(clientX,clientY,cam=vp){
 const r=mapEl.getBoundingClientRect();
 return {x:cam.x+(clientX-r.left)*cam.w/r.width,y:cam.y+(clientY-r.top)*cam.h/r.height};
}
function clipped(p){return [fmt(clamp(p.x,0,W)),fmt(clamp(p.y,0,H))];}
function inMap(p){return p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H;}
function pairs(){
 const [a,b]=Array.from(pointers.values());
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1};
}
mapEl.addEventListener('pointerdown',e=>{
 if(e.button!==0||!current)return;
 const p={x:e.clientX,y:e.clientY}, at=coords(p.x,p.y);pointers.set(e.pointerId,p);
 mapEl.setPointerCapture(e.pointerId);
 if(pointers.size===2){
   if(gesture?.before){
     current.items=gesture.before.items;draft=null;paint();
   }
   const mid=pairs();gesture={mode:'pinch',vp:{...vp},mid,world:coords(mid.x,mid.y)};suppress=true;return;
 }
 if(pointers.size>1||suppress)return;
 const hit=e.target.closest('[data-id]')?.dataset.id, o=pick(hit);
 if(tool&&inMap(at)){
   gesture={mode:'draw',before:snapshot()};
   draft=newObject(tool,0,0,{pts:[clipped(at)],width});paint();
 }else if(o){
   const mode=e.target.hasAttribute('data-handle')?'scale':brush(o)?'line':'move';
   gesture={mode,before:snapshot(),start:at,orig:clone(o)};
   selection=o.id;controls();paint();
 }else{
   gesture={mode:'pan',vp:{...vp},start:p};selection=null;controls();paint();
 }
});
mapEl.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)||!gesture)return;
 const p={x:e.clientX,y:e.clientY};
 pointers.set(e.pointerId,p);
 if(gesture.mode==='pinch'){
   if(pointers.size<2)return;
   const mid=pairs(),old=gesture.vp,r=mapEl.getBoundingClientRect();
   const fitW=Math.max((W+56)/r.width,(H+56)/r.height)*r.width;
   const w=clamp(old.w*gesture.mid.d/mid.d,fitW*.11,fitW*1.65),h=old.h*w/old.w;
   vp={w,h,x:gesture.world.x-(mid.x-r.left)*w/r.width,y:gesture.world.y-(mid.y-r.top)*h/r.height};
   constrain();view();return;
 }
 if(suppress)return;
 if(gesture.mode==='pan'){
   const old=gesture.vp,r=mapEl.getBoundingClientRect();
   vp.x=old.x-(p.x-gesture.start.x)*old.w/r.width;vp.y=old.y-(p.y-gesture.start.y)*old.h/r.height;constrain();view();return;
 }
 const at=coords(p.x,p.y),o=pick(selection), d=gesture;
 if(d.mode==='draw'){
    const next=clipped(at),last=draft.pts[draft.pts.length-1];
    if(Math.hypot(next[0]-last[0],next[1]-last[1])>=2&&draft.pts.length<2400)draft.pts.push(next);
 }else if(o){
    const dx=at.x-d.start.x,dy=at.y-d.start.y;
    if(d.mode==='move'){o.x=fmt(clamp(d.orig.x+dx,0,W));o.y=fmt(clamp(d.orig.y+dy,0,H));}
    if(d.mode==='line'){
      const ox=d.orig.pts.map(p=>p[0]),oy=d.orig.pts.map(p=>p[1]);
      const cx=clamp(dx,-Math.min(...ox),W-Math.max(...ox)),cy=clamp(dy,-Math.min(...oy),H-Math.max(...oy));
      o.pts=d.orig.pts.map(([x,y])=>[fmt(x+cx),fmt(y+cy)]);
    }
    if(d.mode==='scale'){
      const dist=(x,y)=>Math.hypot(x-d.orig.x,y-d.orig.y);
      const f=dist(at.x,at.y)/Math.max(1,dist(d.start.x,d.start.y));
      o.s=fmt(clamp(d.orig.s*f,.35,5));if(d.orig.sy)o.sy=fmt(clamp(d.orig.sy*f,.35,5));
    }
 }
 paint();
});
function endPointer(e){
 if(!pointers.delete(e.pointerId))return;
 if(pointers.size)return;
 if(suppress){gesture=null;suppress=false;draft=null;paint();return;}
 if(!gesture)return;
 const d=gesture;gesture=null;
 if(e.type==='pointercancel'){
   if(d.before)current.items=d.before.items;draft=null;paint();return;
 }
 if(d.mode==='draw'&&draft){if(draft.pts.length>1)current.items.push(draft);draft=null;}
 if(d.before)commit(d.before);
 paint();
}
mapEl.addEventListener('pointerup',endPointer);
mapEl.addEventListener('pointercancel',endPointer);
mapEl.addEventListener('wheel',e=>{e.preventDefault();const p=coords(e.clientX,e.clientY);zoom(e.deltaY>0?1.13:.88,p.x,p.y);},{passive:false});
window.atlasBack=()=>{
 if($('#modal').open){$('#modal').close();return;}
 if(current&&(tab||selection)){tab=null;tool=null;selection=null;controls();paint();return;}
 if(current){home();return;}
 window.AtlasAndroid?.finishApp();
};
loadMaps();home();
