// Здешевлення проєкту без зміни наповнення: перебирає глибину корпусу, кількість секцій, фальшпанель і декор боковин,
// рахує кожен варіант тим самим рушієм і лишає дешевші. Ніщо не застосовується саме: рішення за користувачем.
// node optimize.js проєкт.shafa.json [папка] → JSON; у папку пише до 5 варіантів *-econom<N>.shafa.json для перевірки validate.py.
'use strict';
const fs=require('fs'), path=require('path'), E=require('./shafa-engine.js');
function optimize(spec){
  const c0=Object.assign({},E.DEF,spec.config), base=E.run(spec), g=base.geometry, kp=c0.doors==='2'||c0.doors==='3';
  if(base.errors.length)return {error:'Спершу виправте помилки проєкту: '+base.errors.join(' ')};
  const minD=kp?600:Math.min(g.D,540), n0=+c0.nS, F=+c0.topF||0, seen=new Map();
  const depths=[g.D];for(let d=Math.floor(g.D/10)*10;d>=minD;d-=10)if(d<g.D)depths.push(d);
  // секцію прибираємо чи додаємо лише для полиць: сценарій (вішання, шухляди, дошка) лишається
  const secSets=[[n0,c0.secs.slice(0,n0)]], sh=c0.secs.slice(0,n0).lastIndexOf('shelves');
  if(!c0.modules){if(sh>=0&&n0>1)secSets.push([n0-1,c0.secs.slice(0,n0).filter((_,i)=>i!==sh)]);secSets.push([n0+1,[...c0.secs.slice(0,n0),'shelves']])}
  const tops=[F,...(F?[10,20,30,40,60].map(x=>F+x).filter(x=>x<=150):[])];
  const sides=c0.sidesF&&c0.decC!==c0.decF?[true,false]:[c0.sidesF];
  E.setDeep(60);
  for(const maxD of depths)for(const [nS,secs] of secSets)for(const topF of tops)for(const sidesF of sides){
    const ch=[];
    if(maxD!==g.D)ch.push(`глибина корпусу ${g.D} → ${maxD} мм`);
    if(nS!==n0)ch.push(`секцій ${n0} → ${nS} (${nS<n0?'без однієї секції полиць':'ще одна секція полиць'})`);
    if(topF!==F)ch.push(`верхня фальшпанель ${F} → ${topF} мм`);
    if(sidesF!==c0.sidesF)ch.push('боковини в декорі корпусу, а не фасадів');
    if(!ch.length)continue;
    const cfg=Object.assign({},spec.config,{nS,secs,topF,sidesF});if(maxD!==g.D)cfg.maxD=maxD;
    let r;try{r=E.run(Object.assign({},spec,{config:cfg}))}catch(e){continue}
    if(r.errors.length||r.geometry.S>600.5||r.geometry.S<350||r.doors.some(d=>d.w>620)||r.sheets.oversize.length)continue;
    if(r.warnings.some(w=>/не підніметься|не вдалося відвести|замало висоти/.test(w))&&!spec.assemble_upright)continue;
    if(r.cost.total<base.cost.total-50)seen.set(ch.join('; '),{changes:ch,save:base.cost.total-r.cost.total,r,cfg});
  }
  E.setDeep(400);
  const sheets=r=>r.sheets.new_corpus+r.sheets.new_fronts;
  // з однаковою економією лишаємо варіант з меншою кількістю змін
  const all=[...seen.values()].sort((a,b)=>b.save-a.save), out=[];
  for(const v of all.sort((a,b)=>a.changes.length-b.changes.length||b.save-a.save))if(!out.some(o=>o.changes.length<=v.changes.length&&o.save>=v.save-150&&o.changes.every(x=>v.changes.some(y=>y.split(' ')[0]===x.split(' ')[0]))))out.push(v);
  out.sort((a,b)=>b.save-a.save);
  // незмінні статті: де гроші
  const top=base.cost.rows.map(x=>({name:x.name,uah:Math.round(x.uah),share:+(x.uah/base.cost.total*100).toFixed(1)})).sort((a,b)=>b.uah-a.uah).slice(0,5);
  return {base:{total:Math.round(base.cost.total),price:Math.round(base.cost.client_price),sheets:sheets(base)},where_money:top,
    variants:out.slice(0,5).map(v=>({changes:v.changes,total:Math.round(v.r.cost.total),save:Math.round(v.save),save_pct:+(v.save/base.cost.total*100).toFixed(1),sheets:sheets(v.r),shelf_depth:v.r.geometry.SD,config:v.cfg}))};
}
module.exports={optimize};
if(require.main===module){
  const f=process.argv[2], dir=process.argv[3], spec=JSON.parse(fs.readFileSync(f,'utf8')), o=optimize(spec);
  if(dir&&o.variants){fs.mkdirSync(dir,{recursive:true});const b=path.basename(f).replace(/\.shafa\.json$/,'');
    o.variants.forEach((v,i)=>{v.file=path.join(dir,`${b}-econom${i+1}.shafa.json`);fs.writeFileSync(v.file,JSON.stringify(Object.assign({},spec,{name:`${spec.name||b}, економ ${i+1}`,config:v.config}),null,1))})}
  for(const v of o.variants||[])delete v.config;
  console.log(JSON.stringify(o,null,1));
}
