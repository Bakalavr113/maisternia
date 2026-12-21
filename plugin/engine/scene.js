// Спільне для тумб і шаф: розкладає результат рушія на окремі плити з ролями — для 3D, скелета й гайду.
'use strict';
const T=18;
function korpus(spec,r){
  const P=[];let id=0;const kc={},ix={};const push=o=>{const k=o.unit+'|'+o.role+'|'+o.name;kc[k]=(kc[k]||0)+1;P.push(Object.assign({id:'d'+(id++),key:k+'|'+kc[k]},o))}, cnt={}, nx=(u,t)=>{const k=u+t;ix[k]=ix[k]==null?0:ix[k]+1;return ix[k]};
  for(const b of r.boxes){
    const u=spec.config.units.find(x=>x.code===b.unit), base={unit:b.unit,x:b.x,y:b.y,z:b.z,w:b.w,h:b.h,d:b.d,mat:b.mat,name:b.name};
    if(b.name==='Проставка шухляди'){push({...base,role:'post',lock:true});continue}
    if(b.drawer){const i=cnt[b.unit]=(cnt[b.unit]==null?0:cnt[b.unit]+1), n=b.name.replace('Короб','').trim(), lo=30.5, bt=12.5;
      const q=(name,x,y,z,w,h,d)=>push({...base,name,x,y,z,w,h,d,role:'drawer',dr:i});
      q('Бік шухляди',b.x,b.y,b.z,T,b.h,b.d);q('Бік шухляди',b.x+b.w-T,b.y,b.z,T,b.h,b.d);
      q('Лице шухляди',b.x+T,b.y+lo,b.z+b.d-T,b.w-2*T,b.h-lo,T);q('Зад шухляди',b.x+T,b.y+lo,b.z,b.w-2*T,b.h-lo,T);q('Дно шухляди',b.x+T,b.y+bt,b.z,b.w-2*T,T,b.d);continue}
    let role='board',x2={};
    if(b.front){role='front';const kg=b.w*b.h/1e6*14.25;x2={ft:b.front,hinge:b.hinge||'L',hinges:b.hinges||Math.max(b.h<=900?2:b.h<=1600?3:b.h<=2000?4:5,kg<=6?2:kg<=10?3:kg<=17?4:5)};if(!/^[А-ЯІЇЄ]/.test(b.name))base.name=({door:'Двері',drawer:'Фасад шухляди',panel:'Фасад глухий'})[b.front]}
    else if(b.top)role='top';
    else if(u&&u.kind==='cabinet')role=b.name==='Боковина'?(Math.abs(b.x-u.x)<1?'sideL':'sideR'):b.name==='Дно'?'bottom':b.name==='Дах'||b.name==='Царга'?'top':b.name==='Стійка'?'post':b.name==='Полиця нерухома'?'shelf':b.name==='Полиця знімна'?'adj':b.name==='Задня стінка'?'back':'board';
    if(role==='front')x2.fi=nx(b.unit,'f');if(role==='shelf'||role==='adj')x2.si=nx(b.unit,'s');if(role==='post')x2.pi=nx(b.unit,'p');
    push({...base,role,...x2})}
  return P}
function shafa(r){
  const g=r.geometry,P=[];let id=0;const kc={};
  for(const b of r.boxes){const c=b.code||'',n=b.name,k=(c.match(/^С(\d+)/)||[])[1];
    const role=b.door||/^Двері/.test(n)?'front':/^Боковина ліва/.test(n)?'sideL':/^Боковина права/.test(n)?'sideR':n==='Дно'?'bottom':n==='Дах'||/Царга/.test(n)?'top':n==='Перегородка'?'post':/^Задня/.test(n)?'back':n==='Полиця'||n==='Скляна полиця'?'shelf':n==='Шухляда'?'drawer':n==='Цоколь'?'plinth':n==='Фальшпанель'?'fan':n==='Ніжка'?'leg':'inner';
    const d=b.door?r.doors.find(q=>'Ф'+(q.i+1)===c):null;
    const kk=role+'|'+c+'|'+n;kc[kk]=(kc[kk]||0)+1;P.push({id:'s'+(id++),key:kk+'|'+kc[kk],unit:'Ш',code:c,name:n,x:b.x,y:b.y,z:b.z,w:b.w,h:b.h,d:b.d,mat:b.mat,role,sec:k?+k-1:d?d.i:null,ft:d?'door':role==='front'?'slide':undefined,hinge:d?(d.left?'L':'R'):undefined,hinges:d?d.hinges_count:undefined,dr:n==='Шухляда'?+((c.match(/Ш(\d+)/)||[])[1]||1)-1+(+(k||1)-1)*10:undefined})}
  return P}
// куди відходить плита, коли виріб розносять; k — сила розносу
function away(p,B,k){const W=Math.max(B.w,260),H=Math.max(B.h,260),D=Math.max(B.d,260);
  switch(p.role){case'sideL':return[-.32*W*k,0,0];case'sideR':return[.32*W*k,0,0];case'top':return[0,.2*H*k+60*k,0];case'fan':return[0,.26*H*k+60*k,0];case'bottom':return[0,-.16*H*k-60*k,0];case'plinth':case'leg':return[0,-.22*H*k-70*k,0];
    case'front':return[0,0,(.75*D+120)*k];case'back':return[0,0,-(.5*D+90)*k];case'drawer':return[0,0,.42*D*k];default:return[0,0,0]}}
const bounds=P=>{const m=(f,g)=>g(...P.map(f));const x0=m(p=>p.x,Math.min),y0=m(p=>p.y,Math.min),z0=m(p=>p.z,Math.min);return{x:x0,y:y0,z:z0,w:m(p=>p.x+p.w,Math.max)-x0,h:m(p=>p.y+p.h,Math.max)-y0,d:m(p=>p.z+p.d,Math.max)-z0}};
const dims=p=>{const a=[p.w,p.h,p.d].sort((x,y)=>y-x);return[a[0],a[1]]};
module.exports={korpus,shafa,away,bounds,dims};
