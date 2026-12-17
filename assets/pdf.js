'use strict';
const PW=1400,PH=990;
const cut=(s,n)=>Array.from(s||'').length>n?Array.from(s).slice(0,n-1).join('')+'…':s||'';
function details(o){return o.label||o.note;}
function exportPages(map){
 const a=map.items,byKey=[...new Set(a.filter(o=>o.k!=='text').map(o=>o.k))];
 const frame=(n,name,subtitle)=>rect(0,0,PW,PH,0,'#f8f4e9')+txt(48,50,'АТЛАС ЛОКАЦИЙ',16,'#516550')+txt(48,108,name,42)+txt(49,145,subtitle,19,'#586b60',400)+txt(PW-48,50,n+' / 2',16,'#516550',700,'end');
 let p1=frame(1,cut(map.name,47),'Вид сверху • схема локации');
 const s=.98;
 p1+=g((PW-W*s)/2,166,s,sceneSvg(a,{grid:map.grid!==false,prefix:'p'}));
 p1+=txt(52,967,'КАРТА ЛОКАЦИИ',14,'#536955')+txt(PW-50,967,'Условные обозначения на листе 2',14,'#536955',400,'end');
 let p2=frame(2,'Условные обозначения',cut(map.name,75)+'  /  Только использованные объекты и знаки');
 const cell=326, row=93, nrow=Math.ceil(byKey.length/4);
 byKey.forEach((k,i)=>{
   const x=48+(i%4)*cell,y=169+Math.floor(i/4)*row;
   p2+=rect(x,y,309,82,12,'#eaece0','#d3d9c9')+g(x+43,y+40,GROUPS[k] ? .54 : .66,ART[k].art)+txt(x+89,y+31,ART[k].name,16);
   p2+=txt(x+89,y+55,cut(ART[k].note||'Объект на карте',35),11,'#54695b',400);
 });
 if(!byKey.length)p2+=txt(50,204,'На карте пока нет объектов и знаков.',21,'#54695b',400);
 const rows=a.filter(o=>CATS.marks.includes(o.k)&&details(o));
 if(rows.length){
   const y0=207+Math.max(nrow,1)*row;
   const limit=Math.max(0, Math.floor((937-y0)/34)*3);
   p2+=txt(50,y0,'ПОДПИСИ К МЕТКАМ',16,'#516550',700);
   rows.slice(0,limit).forEach((o,i)=>{
      const x=52+(i%3)*434,y=y0+27+Math.floor(i/3)*34;
      p2+=g(x+9,y-4,.58,ART[o.k].art)+txt(x+27,y,cut((o.label||ART[o.k].name)+(o.note?' • '+o.note:''),48),13,'#344e42',500);
   });
   if(rows.length>limit)p2+=txt(PW-50,965,'Часть подписей видна только на карте или в редакторе',13,'#54695b',400,'end');
 }
 p2+=txt(52,967,'ЛЕГЕНДА',14,'#536955');
 return [svgOpen(PW,PH)+p1+'</svg>',svgOpen(PW,PH)+p2+'</svg>'];
}
async function rasterize(svg){
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
 try{
   const img=new Image(),ready=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;});img.src=url;await ready;
   const cv=document.createElement('canvas');cv.width=2480;cv.height=1754;
   const ctx=cv.getContext('2d',{alpha:false});ctx.drawImage(img,0,0,cv.width,cv.height);
   const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));
   if(!blob)throw new Error('JPEG');
   return {w:cv.width,h:cv.height,bytes:new Uint8Array(await blob.arrayBuffer())};
 }finally{URL.revokeObjectURL(url);}
}
function makePdf(pages){
 const encoder=new TextEncoder(), chunks=[], offsets=[0];
 let len=0,count=2+pages.length*3;
 const push=x=>{const b=typeof x==='string'?encoder.encode(x):x;chunks.push(b);len+=b.length;};
 function obj(i,parts){offsets[i]=len;push(i+' 0 obj\n');parts.forEach(push);push('\nendobj\n');}
 push('%PDF-1.4\n');push(new Uint8Array([37,226,227,207,211,10]));
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 obj(2,['<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,n)=>(3+3*n)+' 0 R').join(' ')+'] >>']);
 pages.forEach(({w,h,bytes},i)=>{
   const p=3+i*3;
   obj(p,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im '+(p+1)+' 0 R >> >> /Contents '+(p+2)+' 0 R >>']);
   obj(p+1,['<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);
   const body='q 841.89 0 0 595.28 0 0 cm /Im Do Q\n';
   obj(p+2,['<< /Length '+body.length+' >>\nstream\n'+body+'endstream']);
 });
 const xref=len;push('xref\n0 '+(count+1)+'\n0000000000 65535 f \n');
 for(let i=1;i<=count;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 push('trailer\n<< /Size '+(count+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
async function pdfOf(map){
 const frames=exportPages(map), pages=[];
 for(const f of frames)pages.push(await rasterize(f));
 return makePdf(pages);
}
function downloadPdf(blob,name){
 if(window.AtlasAndroid){
   const r=new FileReader();r.onload=()=>AtlasAndroid.savePdf(name,String(r.result).split(',')[1]);r.onerror=()=>toast('Не удалось подготовить PDF');r.readAsDataURL(blob);
 } else {
   const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
}
