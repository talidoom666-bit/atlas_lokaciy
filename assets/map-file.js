'use strict';
const MAP_FILE_MAX=2*1024*1024;
const MAP_FILE_KIND='atlas-locations';
const MAP_FILE_VERSION=1;
function limitNumber(x,lo,hi){
  if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi)throw new Error('schema');
  return x;
}
function boundedText(x,max,optional=false){
  if(optional&&x===undefined)return '';
  if(typeof x!=='string'||x.length>max)throw new Error('schema');
  return x;
}
function parseMapFile(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>MAP_FILE_MAX)throw new Error('too-large');
  const data=JSON.parse(text.replace(/^\uFEFF/,''));
  if(!data||data.format!==MAP_FILE_KIND)throw new Error('schema');
  if(data.version!==MAP_FILE_VERSION)throw new Error('version');
  const doc=data.map;
  if(!doc||typeof doc.grid!=='boolean'||!Array.isArray(doc.items)||doc.items.length>3000)throw new Error('schema');
  const name=boundedText(doc.name,70).trim();
  if(!name)throw new Error('schema');
  const m=newMap(name);m.grid=doc.grid;
  for(const item of doc.items){
    if(!item||typeof item.k!=='string'||!Object.prototype.hasOwnProperty.call(ART,item.k))throw new Error('schema');
    const k=item.k;
    if(brush(item)){
      if(!Array.isArray(item.pts)||item.pts.length<2||item.pts.length>2400)throw new Error('schema');
      const pts=item.pts.map(pt=>{
        if(!Array.isArray(pt)||pt.length!==2)throw new Error('schema');
        return [limitNumber(pt[0],0,W),limitNumber(pt[1],0,H)];
      });
      m.items.push(newObject(k,0,0,{width:limitNumber(item.width,5,100),pts}));
      continue;
    }
    const o=newObject(k,limitNumber(item.x,-400,W+400),limitNumber(item.y,-400,H+400),{s:limitNumber(item.s,.1,9)});
    if(k==='lake'&&item.sy!==undefined)o.sy=limitNumber(item.sy,.1,9);
    if(k==='text'||CATS.marks.includes(k))o.label=boundedText(item.label,k==='text'?90:42,k!=='text');
    if(CATS.marks.includes(k))o.note=boundedText(item.note,160,true);
    m.items.push(o);
  }
  return m;
}
function serializeMapFile(m){
  const encode=map=>JSON.stringify({
    format:MAP_FILE_KIND,version:MAP_FILE_VERSION,
    map:{name:map.name,grid:map.grid!==false,items:map.items.map(({id,...item})=>item)}
  });
  // Normalize optional fields and never offer a file our importer cannot reopen.
  const text=encode(parseMapFile(encode(m)));
  if(new TextEncoder().encode(text).length>MAP_FILE_MAX)throw new Error('too-large');
  return text;
}
function saveEditableMap(m){
  try{
    const text=serializeMapFile(m);
    const name=(m.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim()||'Карта')+'.atlas.json';
    const file=new Blob([text],{type:'application/json'});
    if(window.AtlasAndroid){
      const r=new FileReader();
      r.onload=()=>AtlasAndroid.saveMap(name,String(r.result).split(',')[1]);
      r.onerror=()=>toast('Не удалось подготовить файл карты');
      r.readAsDataURL(file);
    }else{
      const url=URL.createObjectURL(file), a=document.createElement('a');
      a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
  }catch(e){toast(e.message==='too-large'?'Карта слишком большая для одного файла':'Не удалось подготовить файл карты');}
}
function importMapText(text){
  try{
    const m=parseMapFile(text);
    docs.push(m);
    if(!persist(false)){docs.pop();toast('Не удалось сохранить: на устройстве мало места.');return;}
    openMap(m);
    toast('Карта открыта как копия');
  }catch(e){
    toast(e.message==='version'?'Версия файла карты не поддерживается':e.message==='too-large'?'Файл карты больше 2 МБ':'Не удалось открыть: это не файл карты «Атлас локаций»');
  }
}
window.atlasImportBase64=b64=>{
  try{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));importMapText(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch(e){toast('Не удалось прочитать файл карты');}
};
document.querySelector('#openFile').onclick=()=>{
  if(window.AtlasAndroid)AtlasAndroid.openMap();
  else document.querySelector('#mapFileInput').click();
};
document.querySelector('#mapFileInput').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(file.size>MAP_FILE_MAX){toast('Файл карты больше 2 МБ');return;}
  try{importMapText(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));}
  catch(err){toast('Не удалось прочитать файл карты');}
};
