'use strict';
const W=1200,H=780;
const esc=s=>String(s??'').replace(/[<>&"']/g,m=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[m]));
const circle=(x,y,r,f,s='none',sw=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+sw+'"/>';
const rect=(x,y,w,h,r,f,s='none',sw=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+sw+'"/>';
const path=(d,f='none',s='none',sw=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round"/>';
const ell=(x,y,rx,ry,f)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'"/>';
const g=(x,y,scale,body,ys=scale)=>'<g transform="translate('+x+' '+y+') scale('+scale+' '+ys+')">'+body+'</g>';
const txt=(x,y,s,size=18,fill='#293e35',weight=700,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-family="sans-serif" font-weight="'+weight+'" text-anchor="'+anchor+'">'+esc(s)+'</text>';
const tree=ell(1,20,19,4,'#a4b396')+path('M-3,19 L-2,-10 L3,-11 L5,19 Z','#926648','#684b36',1.8)+path('M-2,7 L-10,-2 M3,4 L10,-4','none','#684b36',1.8)+path('M-11,6 Q-25,5 -24,-9 Q-24,-18 -16,-21 Q-13,-34 -2,-33 Q11,-34 14,-24 Q26,-22 26,-9 Q28,4 14,6 Q6,12 -2,5 Q-8,11 -11,6 Z','#5e8867','#365b4c',2)+path('M-17,-14 Q-12,-26 -2,-25 Q6,-25 9,-20','none','#99ad78',3);
const bush=ell(0,14,24,4,'#a6b492')+path('M-24,12 Q-24,0 -17,0 Q-17,-9 -7,-7 Q-2,-16 7,-10 Q14,-12 17,-4 Q25,-5 25,12 Z','#89a664','#526d48',2)+path('M-12,9 L-7,1 M-3,11 L4,-2 M10,9 L13,5','none','#c0cc8d',2);
const rock=ell(0,15,24,5,'#adb5a0')+path('M-25,13 L-17,-3 L-7,-11 L12,-13 L24,0 L27,14 Z','#a4a9a4','#68716d',2)+path('M-17,-3 L0,2 L12,-13 M0,2 L-4,14 M0,2 L24,0','none','#7a817c',1.8);
const hut=ell(0,20,25,4,'#a9b196')+path('M-20,-4 H20 V20 H-20 Z','#d5aa76','#806247',2)+path('M-27,-5 L0,-29 L27,-5 Z','#a7664c','#773e32',2)+path('M-17,-7 L0,-22 L17,-7','none','#d79669',2)+rect(-5,5,10,15,1,'#75533c')+rect(9,2,7,7,1,'#fde1a0','#86624c');
const cave=ell(0,17,28,5,'#a9b298')+path('M-29,16 L-25,-3 L-16,-20 L1,-24 L14,-19 L26,-7 L30,16 Z','#999e9c','#636d6a',2)+path('M-18,16 V6 Q-17,-10 -1,-11 Q16,-10 17,5 L19,16 Z','#394746','#68726e',3)+path('M-23,3 L-18,-10 L-8,-17 M15,-14 L23,-3','none','#c1c6be',2);
const water=path('M-34,2 C-33,-10 -10,-13 0,-12 S29,-15 33,-4 C44,12 22,19 1,16 S-36,17 -34,2 Z','#9ccecb','#568f96',2)+path('M-21,3 Q-12,0 -3,3 M5,8 Q13,5 21,8','none','#e3f0e4',2);
const bridge=rect(-27,-13,54,26,4,'#be9c72','#7b593d',2)+path('M-20,-9 V9 M-11,-9 V9 M0,-9 V9 M11,-9 V9 M20,-9 V9 M-27,-11 H27 M-27,11 H27','none','#745a41',1.5);
const line=d=>path(d,'none','#fff9ec',2.2);
const paw=circle(0,4,4.7,'#fff9ec')+circle(-6,-1,2.4,'#fff9ec')+circle(-2,-6,2.4,'#fff9ec')+circle(3,-6,2.4,'#fff9ec')+circle(7,-1,2.3,'#fff9ec');
const pin=(c,p)=>circle(0,2,16,'#737969')+circle(0,0,15,c,'#fff9ec',2)+p;
const def=(name,art,b=[-36,-36,72,72],note='')=>({name,art,b,note});
const ART={
 tree:def('Дерево',tree),bush:def('Куст',bush),rock:def('Скала',rock),hut:def('Шалаш',hut),cave:def('Пещера',cave),lake:def('Озеро',water,[-39,-22,78,44]),bridge:def('Мост',bridge),
 forest:def('Гуща леса',null,[-68,-50,136,92]),thicket:def('Заросли кустов',null,[-62,-43,124,80]),stones:def('Россыпь камней',null,[-66,-41,132,78]),
 start:def('Старт игрока',pin('#595284',path('M-5,-8 L8,0 L-5,8 Z','#fff9ec')),undefined,'Место появления игрока'),
 fire:def('Костёр',pin('#985638',path('M0,-10 Q4,-4 3,0 Q6,-1 7,-4 Q12,9 0,10 Q-12,8 -6,-3 Q-5,2 -2,1 Q1,-4 0,-10 Z','#fff9ec')),undefined,'Место для привала'),
 friendly:def('Мирное животное',pin('#376f5b',paw),undefined,'Место появления мирного животного'),
 hostile:def('Агрессивное животное',pin('#974b48',line('M-8,6 L-2,-7 M-2,7 L4,-7 M4,7 L10,-6')),undefined,'Место появления агрессивного животного'),
 quest:def('Квест',pin('#805c2e',line('M0,-8 L0,2')+circle(0,7,1.6,'#fff9ec')),undefined,'Задание или событие'),
 npc:def('NPC',pin('#665781',line('M-8,-6 H8 V4 H1 L-4,8 V4 H-8 Z')),undefined,'Персонаж для диалога'),
 resource:def('Ресурс',pin('#5a703f',line('M-7,7 L5,-5 M-4,3 Q-7,-7 8,-8 Q8,6 -4,3')),undefined,'Место сбора'),
 exit:def('Переход',pin('#435e76',line('M-9,0 L8,0 M3,-5 L8,0 L3,5')),undefined,'Выход в другую локацию'),
 secret:def('Секрет',pin('#795780',path('M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z','#fff9ec')),undefined,'Скрытое место или находка'),
 road:def('Дорожка',null,undefined,'Линия пути'),river:def('Река',null,undefined,'Река или ручей'),
 text:def('Подпись','',undefined)
};
const GROUPS={
 forest:[['tree',-30,-6,1],['tree',2,-12,1],['tree',32,3,1],['tree',-9,15,1]],
 thicket:[['bush',-29,4,.83],['bush',0,-14,.85],['bush',25,5,1.03],['bush',-5,12,.8]],
 stones:[['rock',-32,3,.83],['rock',-2,-10,.74],['rock',24,9,.95]]
};
for(const [k,arr] of Object.entries(GROUPS)) ART[k].art=arr.map(([t,x,y,s])=>g(x,y,s,ART[t].art)).join('');
const CATS={
 objects:['tree','bush','rock','hut','cave','lake','bridge'],
 groups:Object.keys(GROUPS),marks:['start','fire','friendly','hostile','quest','npc','resource','exit','secret'],
 brush:['road','river']
};
const brushColors={road:['#a68b66','#e5cda2'],river:['#608e8d','#9cc7c6']};
function strokeSvg(k,pts,w,hit=false,selected=false){
 if(!pts.length)return '';
 let d='M'+pts[0].join(','); if(pts.length<2)d+=' l0.02,0';
 else for(let i=1;i<pts.length;i++){
    const [x,y]=pts[i];if(i===pts.length-1)d+=' L'+x+','+y;
    else d+=' Q'+x+','+y+' '+((x+pts[i+1][0])/2)+','+((y+pts[i+1][1])/2);
 }
 const [edge,fill]=brushColors[k];
 return (selected?path(d,'none','#73558a',w+10):'')+path(d,'none',edge,w+3)+path(d,'none',fill,w)+(k==='river'?path(d,'none','#d6e8df',1.8):'')+
 (hit?'<path d="'+d+'" fill="none" stroke="transparent" stroke-width="'+Math.max(28,w+10)+'" pointer-events="stroke"/>':'');
}
for(const k of CATS.brush)ART[k].art=strokeSvg(k,[[-22,10],[-8,-5],[6,-4],[21,-10]],9);
function artIcon(k){
 const a=ART[k];return '<svg viewBox="'+a.b.join(' ')+'" aria-hidden="true">'+a.art+'</svg>';
}
const svgOpen=(w,h)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">';
const brush=o=>o.k==='road'||o.k==='river';
function bounds(o){
 if(o.k==='text')return [0,-25,Math.max(40,Array.from(o.label||'').length*14),34];
 return ART[o.k].b;
}
function itemSvg(o,interactive=false,selected=false){
 let body='';
 if(brush(o))body=strokeSvg(o.k,o.pts,o.width,interactive,selected);
 else{
   const [x,y,w,h]=bounds(o);
   const id=o.k==='text';
   body=id?'<text x="0" y="0" font-family="sans-serif" font-weight="750" font-size="24" fill="#30463b" stroke="#f5f2df" stroke-width="3.3" paint-order="stroke">'+esc(o.label)+'</text>':ART[o.k].art;
   if(CATS.marks.includes(o.k)&&o.label){
      body+='<text x="20" y="5" font-size="15" font-weight="700" font-family="sans-serif" fill="#344b3f" paint-order="stroke" stroke="#f8f5e7" stroke-width="3.6">'+esc(o.label)+'</text>';
   }
   if(interactive)body='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="transparent" pointer-events="all"/>'+body;
   if(selected){body+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="none" stroke="#73558a" stroke-dasharray="5 3" stroke-width="1.8" vector-effect="non-scaling-stroke" pointer-events="none"/>';
     body+='<circle data-handle="1" cx="'+(x+w)+'" cy="'+(y+h)+'" r="'+(12/(o.s||1))+'" fill="transparent" pointer-events="all"/><circle cx="'+(x+w)+'" cy="'+(y+h)+'" r="'+(5/(o.s||1))+'" fill="#73558a" stroke="#fff9ef" stroke-width="1.4" pointer-events="none"/>';}
   let ox=o.x,oy=o.y;body=g(ox,oy,o.s||1,body,o.sy||o.s||1);
 }
 return '<g'+(interactive?' data-id="'+o.id+'"':'')+'>'+body+'</g>';
}
function sceneSvg(items,{interactive=false,selected=null,grid=true,draft=null,prefix='e'}={}){
 const bg='#e2e8cd', defs='<defs><clipPath id="'+prefix+'c">'+rect(0,0,W,H,8,'white')+'</clipPath><pattern id="'+prefix+'g" width="48" height="48" patternUnits="userSpaceOnUse">'+path('M48 0 H0 V48','none','#8f9b7e',.6)+'</pattern></defs>';
 const order=o=>o.k==='lake'?0:brush(o)?1:o.k==='text'||CATS.marks.includes(o.k)?3:2;
 const ordered=items.slice().sort((a,b)=>order(a)-order(b));
 return defs+'<g clip-path="url(#'+prefix+'c)">'+rect(0,0,W,H,8,bg)+(grid?'<rect width="'+W+'" height="'+H+'" fill="url(#'+prefix+'g)" opacity=".32"/>':'')+ordered.map(o=>itemSvg(o,interactive,selected===o.id)).join('')+(draft?itemSvg(draft):'')+'</g>'+rect(0,0,W,H,8,'none','#b8c5a5',2);
}
