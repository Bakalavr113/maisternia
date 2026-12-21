#!/usr/bin/env node
// Рушій тумб, пеналів і обшивки (*.tumba.json): корпуси, панелі, стільниці на одній чи кількох стінах.
// Координати: x — зліва направо вздовж стіни, y — від підлоги, z — від лиця корпусу (0) вглиб (−). Фасади стоять перед z = 0.
'use strict';
const S=require('./shafa-engine.js'), WL=require('./walls.js');
const T=18, F=19, R1=n=>Math.round(n*10)/10;
// Короб під приховані напрямні для боків 18 мм (Tandem 18, креслення цеху Поз. 6.1): лице й зад = ніша − 49, бік = довжина напрямної − 10,
// лице нижче за бік на 30,5 мм (дно 18 мм піднято на 12,5 мм), дно лежить між боками.
const RUN={tandem18:{name:'Напрямні прихованого монтажу під ЛДСП 18 мм',in:49,len:10,low:30.5,back:3}};
const MAT={B:'ЛДСП корпус',W:'ЛДСП видиме',P:'МДФ фарбований',Q:'МДФ фарбований, другий колір',H:'ДВП',C:'Компакт-плита HPL'};
function build(spec){
  const c=spec.config, parts=[], boxes=[], hw=[], errs=[];
  const part=(u,name,L,W,mat,qty=1,edge=1)=>parts.push({unit:u.code,name,L:R1(L),W:R1(W),mat,qty,edge});
  const box=(u,name,x,y,z,w,h,d,mat,x2)=>boxes.push(Object.assign({unit:u.code,wall:u.wall||'A',name,x:u.x+x,y:u.y+y,z,w,h,d,mat},x2));
  const H=(name,qty,key)=>{if(qty)hw.push({name,qty,key})};
  for(const u of c.units){
    const M=u.mat||'B', w=u.w,h=u.h,d=u.d;
    if(u.kind==='panel'||u.kind==='board'){ // плоска деталь: фасадна панель або плита
      const m=u.mat||(u.kind==='panel'?'P':'B'), t=u.t||(m==='P'||m==='Q'?F:T);
      part(u,u.name,Math.max(w,h),Math.min(w,h),m);box(u,u.name,0,0,u.kind==='panel'?0:-(u.z||0)-t,w,h,t,m,u.kind==='panel'?{front:'panel'}:{});continue}
    if(u.kind==='top'){part(u,u.name,w,d,u.mat||'C',1,0);box(u,u.name,0,0,(u.over||0)-d,w,u.t||12,d,u.mat||'C',{top:true});if(u.cutouts)H('Виріз у стільниці',u.cutouts,'cutout');if(u.holes)H('Отвір під злив у стільниці',u.holes,'hole');continue}
    if(u.kind!=='cabinet'){errs.push(`${u.code}: невідомий kind «${u.kind}».`);continue}
    const over=u.top==='over', under=u.bottom==='under', rails=u.top==='rails', y0=under?T:0, y1=over?h-T:h, sh=y1-y0;
    const dn=u.down||{};
    for(const [k,x] of [['L',0],['R',w-T]]){const e=+dn[k]||0;part(u,'Боковина',sh+e,d,M);box(u,'Боковина',x,y0-e,-d,T,sh+e,d,M)}
    const b=u.bottomBox||{};
    if(u.bottom!=='none'){const bw=b.w||(under?w:w-2*T), bd=b.d||d-(b.in||0), bx=b.x!=null?b.x:under?0:T;part(u,'Дно',bw,bd,M);box(u,'Дно',bx,0,-(b.in||0)-bd,bw,T,bd,M)}
    if(rails){for(const z of [-120,-d]){part(u,'Царга',w-2*T,120,M);box(u,'Царга',T,h-T,z,w-2*T,T,120,M)}}
    else if(u.top!=='none'){const tw=over?w:w-2*T;part(u,'Дах',tw,d,M);box(u,'Дах',over?0:T,h-T,-d,tw,T,d,M)}
    const iy0=T, iy1=u.top==='none'?h:h-T;
    for(const p of u.posts||[]){const pd=(p.d||d)-(p.back||0);part(u,'Стійка',iy1-iy0,pd,M);box(u,'Стійка',p.x,iy0,-pd,T,iy1-iy0,pd,M)}
    const xs=[T,...(u.posts||[]).filter(p=>(p.d||d)>=d-.1).flatMap(p=>[p.x,p.x+T]),w-T];
    for(const s of u.shelves||[]){const k=(s.bay||1)-1, a=xs[2*k], bb=xs[2*k+1], fx=s.fixed!==false, sw=bb-a-(fx?0:1), sd=(fx?d:d-5)-(s.back||0);
      part(u,fx?'Полиця нерухома':'Полиця знімна',sw,sd,M);box(u,fx?'Полиця нерухома':'Полиця знімна',a+(fx?0:.5),s.y,-d+(s.back||0),sw,T,sd,M,{fixed:fx});if(!fx)H('Полицетримач',4,'pin')}
    if(u.back){const q=u.back===true?{}:u.back, bw=w-4, bh=q.h||h-4;part(u,'Задня стінка',bh,bw,'H',1,0);box(u,'Задня стінка',2,q.y!=null?q.y:2,-d-3,bw,bh,3,'H')}
    for(const f of u.fronts||[]){
      const m=f.mat||'P';part(u,f.name||({door:'Двері',drawer:'Фасад шухляди',panel:'Фасад глухий'})[f.type],Math.max(f.w,f.h),Math.min(f.w,f.h),m);
      box(u,f.name||f.type,f.x,f.y,0,f.w,f.h,m==='P'||m==='Q'?F:T,m,{front:f.type,hinge:f.hinge||null,hinges:f.hinges||null});
      if(f.type==='door'){const kg=f.w*f.h/1e6*F*.75, n=f.hinges||Math.max(f.h<=900?2:f.h<=1600?3:f.h<=2000?4:f.h<=2500?5:6,kg<=6?2:kg<=10?3:kg<=17?4:kg<=22?5:6);H(c.open==='handle'?'Петля з доводчиком':'Петля без пружини',n,'hinge');H(c.open==='handle'?'Ручка':`TIP-ON ${f.h>1300?'довгий':'короткий'}`,1,c.open==='handle'?'handle':'push')}
    }
    for(const q of u.drawers||[]){
      const r=RUN[q.runner||'tandem18'];if(!r){errs.push(`${u.code}: невідомі напрямні ${q.runner}.`);continue}
      const pad=q.inner?T:0, a=xs[2*((q.bay||1)-1)]+pad, iw=xs[2*((q.bay||1)-1)+1]-a-pad, bl=q.nl-r.len, fw=iw-r.in, dh=q.h, y=q.y!=null?q.y:T+20;if(iw-r.in<120)errs.push(`${u.code}: для шухляди завузько, ${Math.round(iw)} мм.`);
      part(u,'Бік шухляди',bl,dh,q.mat||'B',2);part(u,'Лице й зад шухляди',fw,dh-r.low,q.mat||'B',2);part(u,'Дно шухляди',bl,fw,q.mat||'B',1,0);
      const bx=a+(iw-fw-2*T)/2;box(u,'Короб шухляди',bx,y,-bl-1,fw+2*T,dh,bl,q.mat||'B',{drawer:true,nl:q.nl,inner:iw});
      if(pad){part(u,'Проставка шухляди',q.nl,dh,q.mat||'B',2);for(const px of [a-T,a+iw])box(u,'Проставка шухляди',px,y,-q.nl-1,T,dh,q.nl,q.mat||'B')}
      H(`${r.name}, ${q.nl} мм`,1,'runner');
    }
    if(u.mount==='wall')H(u.hanger&&u.hanger.name||'Навіс для підвісної тумби',u.hanger&&u.hanger.qty||2,'hanger');
    const wl=WL.WALLS[c.wallType];
    if(u.mount==='wall')H(wl?wl.tumb:'Кріплення навісів: матеріал стіни невідомий',(u.hanger&&u.hanger.qty||2)*2,'anchor');
    if(u.mount==='stack'||(u.kind==='cabinet'&&h>1000)){H('Кутик до стіни',2,'angle');H(wl?wl.korp:'Дюбель під кутик: матеріал стіни невідомий',2,'plug')}
    if(u.mount==='floor'&&u.legs!==0)H('Ніжка або підп\'ятник',u.legs||4,'leg');
    const j=u.fasten==='confirmat'?0:1;let nj=0;const hor=boxes.filter(q=>q.unit===u.code&&/^(Дно|Дах|Царга|Полиця нерухома)$/.test(q.name)).length;nj=hor*4+(u.posts||[]).length*4+(u.drawers||[]).length*8;
    H(j?'Ексцентрик зі штоком':'Конфірмат 7×50',nj,j?'minifix':'conf');if(j)H('Шкант 8×30',nj,'dowel');
  }
  const nc=(c.cuts||[]).length;if(nc)H('Фрезерування вирізу',nc,'mill');
  return {parts,boxes,hw,errs}}
// Питання замовнику: лише те, чого бракує в проєкті
function questions(c){
  const Q=[], a=(k,q,why)=>Q.push({key:k,ask:q,why}), U=c.units, any=f=>U.some(f);
  if(!c.wallType)a('wallType',WL.ASK.wall,'від цього залежить, чим тримати навіси й кутики');
  if(c.wallType==='gypsum'&&!c.backing&&any(u=>u.mount==='wall'))a('backing',WL.ASK.backing,'на самому гіпсокартоні тумба не висітиме');
  a('wires',WL.ASK.wires,'навіси й кутики свердлять у цю стіну');
  for(const o of c.objects||[])if(o.sure===false)a('object',`${o.name}: модель або ширина, висота, глибина й відстань від підлоги?`,'корпуси стоять упритул');
  if(any(u=>u.kind==='top'&&(u.holes||u.cutouts)))a('basin','Чаша: модель, вага, де злив і який сифон (висота)?','під неї отвір у стільниці й місце в тумбі');
  if(any(u=>u.kind==='panel'&&/унітаз|інсталяц/i.test(u.name)))a('install','Як діставатися інсталяції й кранів: лише через клавішу чи потрібна знімна панель?','панель може бути глухою або на защіпках');
  return Q}
const SH={B:[2800,2070],W:[2800,2070],H:[2800,2070],C:[2040,640]}, TRIM={B:10,W:10,H:10,C:0};
function sheets(parts,c){
  const out={};
  for(const m of ['B','W','H','C']){const it=parts.filter(p=>p.mat===m);if(!it.length)continue;const sh=(c.sheets||{})[m]||SH[m];
    S.setCut({sheet:sh,trim:TRIM[m],kerf:4});S.setDeep(c.deep||60);
    const r=S.pack(it.map(p=>({name:p.unit+' '+p.name,sL:p.L,sW:p.W,qty:p.qty})),m!=='W',[]);
    out[m]={sheet:sh,n:r.length,over:(r.over||[]).map(p=>p.name),sheets:r.map(s=>s.placed.map(q=>({name:q.p.name,x:q.x,y:q.y,w:q.w,h:q.h})))}}
  return out}
const DP={cut:29.16,edge:69,B:4749.96,W:6149.34,H:1209.24,C:23129.4,P:4632,Q:4632,hinge:65.04,push:316,handle:150,runner:614,hanger:275.85,leg:19.56,pin:4.08,minifix:9,dowel:.6,conf:1.21,cutout:1500,hole:400,mill:80,anchor:35,angle:20,plug:6};
function run(spec){
  const c=spec.config, m=build(spec), sh=sheets(m.parts,c), pr=c.prices||{}, used=new Set(), P=k=>{used.add(k);return pr[k]!=null?+pr[k]:DP[k]};
  const area=k=>m.parts.filter(p=>p.mat===k).reduce((a,p)=>a+p.L*p.W*p.qty/1e6,0), rows=[], add=(n,q,k,u)=>{if(q)rows.push({name:n,qty:R1(q*10)/10,price:P(k),key:k,unit:u,uah:Math.round(q*P(k))})};
  for(const k of ['B','W','H','C'])if(sh[k])add(`${MAT[k]}, лист ${sh[k].sheet.join('×')}`,sh[k].n,k,'лист');
  for(const k of ['P','Q']){const a=area(k);if(a)add(MAT[k],Math.max(1,a),k,'м²')}
  const lb=m.parts.filter(p=>'BW'.includes(p.mat));add('Порізка',lb.reduce((a,p)=>a+(p.L+p.W)*p.qty,0)/1000,'cut','м');add('Крайкування',lb.reduce((a,p)=>a+(p.edge?p.L:0)*p.qty,0)/1000,'edge','м');
  const g={};for(const h of m.hw){(g[h.name]=g[h.name]||{name:h.name,qty:0,key:h.key}).qty+=h.qty}
  for(const h of Object.values(g))add(h.name,h.qty,h.key,'шт');
  for(const e of c.extras||[])rows.push({name:e.name,qty:1,price:e.uah,key:'extra',unit:'—',uah:e.uah,guess:true});
  const KG={B:12.6,W:12.6,P:14.25,Q:14.25,H:2.6,C:16.8};
  const weight={};for(const p of m.parts)weight[p.unit]=(weight[p.unit]||0)+p.L*p.W*p.qty/1e6*KG[p.mat];
  return {name:spec.name,status:spec.status||'draft',config:c,errors:m.errs,questions:questions(c),parts:m.parts,boxes:m.boxes,hardware:Object.values(g),sheets:sh,area:Object.fromEntries(['B','W','P','Q','H','C'].map(k=>[k,+area(k).toFixed(2)])),weight:Object.fromEntries(Object.entries(weight).map(([k,v])=>[k,+v.toFixed(1)])),cost:{rows,total:rows.reduce((a,r)=>a+r.uah,0),default_prices:[...used].filter(k=>pr[k]==null)}}}
module.exports={questions,run,build,RUN,MAT};
if(require.main===module){const fs=require('fs'),[,,a,b]=process.argv;const r=run(JSON.parse(fs.readFileSync(a,'utf8')));const t=JSON.stringify(r,null,1);b?fs.writeFileSync(b,t):console.log(t)}
