// Порізка: загальний список деталей для будь-якого сервісу + окремий розділ для Віяра (CSV ViyarPro).
'use strict';
const SUPPLIERS={
  viyar:{name:'Віяр',sheet:[2800,2070],trim:10,kerf:5.5,kerfVerified:true,csv:'viyar',drill:{minL:200,minW:70,maxL:3000,maxW:850},
    note:'Пилка 5,5 мм, обпил 10 мм, фуга 0,5 мм на сторону з крайкою (vp.viyar.ua, виробничі обмеження). Порядок колонок кромки в CSV (верх;низ;ліво;право) перевірити на пробному імпорті.'},
  butor_plyt:{name:'Бутор Плит',sheet:null,trim:null,kerf:null,csv:null,drill:null,note:'Формат листа, обріз, пропил і формат файлу уточнити в сервісі.'},
  generic:{name:'Інший сервіс',sheet:null,trim:null,kerf:null,csv:null,drill:null,note:'Задайте supplier_profile: sheet, trim, kerf.'}
};
function profile(cfg){
  const id=cfg.supplier||'viyar', base=SUPPLIERS[id]||SUPPLIERS.generic, p=Object.assign({id},base,cfg.supplier_profile||{});
  return p;
}
const MATN={C:'корпус',F:'фасади',H:'ДВП/HDF',K:'ЛДСП 10 мм, наповнення дверей купе',C16:'ЛДСП 16 мм (шухляди)'};
// parts: [{code?,name,L,W,saw_L,saw_W,qty,mat,edges:[e0..e3]}]
function build(parts,cfg,decors){
  const p=profile(cfg), E={0:'—',1:'0,5 мм',2:'2 мм'};
  const generic=parts.map((x,i)=>({n:i+1,code:x.code||'',name:x.name,material:MATN[x.mat]+(decors&&decors[x.mat]?' ('+decors[x.mat]+')':''),mat:x.mat,final_L:x.L,final_W:x.W,saw_L:x.saw_L,saw_W:x.saw_W,qty:x.qty,edge_long_1:E[x.edges[0]],edge_long_2:E[x.edges[1]],edge_short_1:E[x.edges[2]],edge_short_2:E[x.edges[3]]}));
  const csvText=generic.map(g=>[g.n,g.code,g.name,g.material,g.saw_L,g.saw_W,g.qty,g.edge_long_1,g.edge_long_2,g.edge_short_1,g.edge_short_2].join(';'));
  const out={supplier:p.id,supplier_name:p.name,sheet:p.sheet,trim:p.trim,kerf:p.kerf,note:p.note,
    generic:{columns:'№;код;деталь;матеріал;пильна довжина;пильна ширина;к-сть;кромка довга 1;довга 2;коротка 1;коротка 2',rows:generic,csv:'№;код;деталь;матеріал;L пил;W пил;к-сть;кр.Д1;кр.Д2;кр.К1;кр.К2\n'+csvText.join('\n')}};
  // Розділ Віяра формується завжди: його можна швидко віддати на порізку
  const v=SUPPLIERS.viyar, mats=[...new Set(parts.map(x=>x.mat))];
  const csv={};
  for(const m of mats)csv[m]=parts.filter(x=>x.mat===m).map(x=>[x.saw_L,x.saw_W,x.qty,...x.edges].join(';')).join('\n');
  const tooBig=parts.filter(x=>Math.max(x.saw_L,x.saw_W)>v.sheet[0]-2*v.trim||Math.min(x.saw_L,x.saw_W)>v.sheet[1]-2*v.trim).map(x=>x.name+' '+x.saw_L+'×'+x.saw_W);
  out.viyar={format:'ViyarPro CSV: довжина;ширина;к-сть;кромка1;кромка2;кромка3;кромка4 (2 = 2 мм, 1 = 0,5 мм, 0 = без)',files:Object.fromEntries(mats.map(m=>['viyar_'+({C:'korpus',F:'fasady',H:'dvp',K:'ldsp10_dveri_kupe',C16:'ldsp16_shukhliady'})[m]+'.csv',csv[m]])),
    oversize:tooBig,note:v.note,drill_limits:v.drill};
  return out;
}
module.exports={build,profile,SUPPLIERS};
