#!/usr/bin/env node
// Рушій кухні: прямий ряд нижніх модулів (+ пенали) і ряд верхніх модулів.
// Конструкція (див. docs/kitchen.md): ЛДСП 18 мм, корпуси на регульованих ніжках, дно під боковинами,
// зверху нижніх — дві царги по 100 мм, ДВП накладна на цвяхах, фасади накладні з зазором 3 мм.
// Що НЕ генерується: кутові модулі, присадка під підйомники (за шаблоном виробника), вирізи в стільниці (за шаблоном мийки/варильної).
'use strict';
const W0=require('./shafa-engine.js'), LED=require('./led.js'), CUT=require('./cutting.js'), SYS=require('./systems.js');
const T=18, GAP=3;
const KDEF={wallLen:3000,ceiling:2600,decC:'white',decF:'cash',tier:'m',open:'handle',
  base:{H:720,D:560,plinth:100,worktop:38,worktopD:600},wall:{H:720,D:300,gap:550},
  modules:[],wall_row:[],
  pC:3300,pF:3300,pH:700,sCut:29.16,sEdge:69,mE2:15,sDrill:8.82,sCup:24.96,sDel:600,coef:1.8,asm:12,usd:42,
  kerf:4,doorKgM2:12.6,lvl:'1',remL:300,remW:100,remP:40,slideSys:'ball45',drawerSys:null,handles:null,pC16:null,worktopMax:4100,pTop:null,plinthMat:'F',sinkBack:false};
const HWK=Object.assign({},W0.HW,{lift:[900,1900,4500],plinthClip:[8,12,20],hanger:[25,45,120],tie:[3,5,8],slideBall:[180,330,600],drawerKit:[900,1500,3200]});
const HWN={drawerKit:'Комплект висувної системи (боковини, напрямні, кріплення)',hinge:'Петля накладна',hingeHalf:'Петля напівнакладна',slideBall:'Напрямні кулькові повного висуву 45 мм, пара',push:'Push-to-open',handle:'Ручка',lift:'Підйомний механізм (комплект)',leg:'Ніжка регульована',plinthClip:'Кліпса цоколя',hanger:'Навіс для верхнього модуля',tie:'Стяжка міжсекційна',pin:'Полицетримач',conf:'Конфірмат 7×50',cap:'Заглушка конфірмата'};
const KCONP={'Шуруп 4×16':.4,'Шуруп 4×30':.6,'Цвях для ДВП 1,6×25':.15,'Дюбель-шуруп 8×60 (під навіс)':6,'Герметик санітарний, туба':180};
const J=L=>L<=150?[25,L-25]:L<=300?[50,L-50]:[50,Math.round(L/2),L-50];
function hingeCount(h,kg){const a=h<=900?2:h<=1600?3:h<=2000?4:h<=2500?5:6, b=kg<=6?2:kg<=10?3:kg<=17?4:kg<=22?5:6;return Math.max(a,b)}

let m_adj={base:0,wall:0};
function build(c){
  const B=c.base, WL=c.wall, warn=[], parts=[], pieces=[], mods=[], doors=[], drawers=[], anchors={};
  const hw={drawerKit:0,handleless:0,hinge:0,hingeHalf:0,slideBall:0,push:0,handle:0,lift:0,leg:0,plinthClip:0,hanger:0,tie:0,pin:0,conf:0};
  const wallBottom=B.plinth+B.H+B.worktop+WL.gap, wallTop=wallBottom+WL.H, tallH=wallTop-B.plinth;
  const part=(code,name,L,W,mat,e,qty=1,mod)=>parts.push({code,name,L:Math.round(L*10)/10,W:Math.round(W*10)/10,mat,e,qty,mod});
  const piece=(name,qty,L,W,h,edge,uName='від низу',vName='від переднього краю')=>pieces.push({name,qty,L,W,h,edge,uName,vName});
  const nomSlide=D=>{let n=0;for(let x=250;x<=650;x+=50)if(x<=D-20)n=x;return n};
  const HC=Object.assign({},c.handles||{type:c.open==='push'?'push':'bar'});
  const HT=SYS.HANDLE_TYPES[HC.type]||SYS.HANDLE_TYPES.bar;
  if(HT.note)warn.push('Ручки: '+HT.note+'.');
  const opener=(kind,w,h,side,y0)=>{if(HC.type==='push'){hw.push++;return []}if(HT.handleless){hw.handleless++;return []}hw.handle++;const r=SYS.handleHoles(HC,kind,w,h,side,y0);if(r.err)warn.push('Ручки: '+r.err);return r.holes};
  const door=(mod,code,x,y,w,h,side)=>{const kg=w/1000*h/1000*c.doorKgM2, hc=hingeCount(h,kg);const ys=[];for(let j=0;j<hc;j++)ys.push(Math.round(100+j*(h-200)/(hc-1)));
    const d={mod:mod.code,code,x,y,w:Math.round(w*10)/10,h:Math.round(h*10)/10,side,kg:Math.round(kg*10)/10,hc,hinges:ys};doors.push(d);hw.hinge+=hc;
    const wall=mod.code.startsWith('В'), kind=mod.type==='tall_doors'?(y>0?'tall_up':'tall_lo'):wall?'wall':'base';
    const hh=opener(kind,d.w,d.h,side,(wall?0:c.base.plinth)+y);d.handle=hh;
    part(code,'Фасад',h,w,'F',[2,2,2,2],1,mod.code);
    piece(`${code} фасад (вигляд з тилу, чашки Ø35)`,1,d.h,d.w,ys.map(y=>['cup',y,side==='L'?22:Math.round((d.w-22)*10)/10]).concat(hh),[],'від низу','від лівого краю');
    return d};
  // ---- нижній ряд
  let x=0, iN=0, iP=0;
  for(const m0 of c.modules){
    const t=m0.type, W=+m0.w, mod={type:t,w:W,x};
    const isTall=t==='tall_doors';
    mod.code=isTall?`П${++iP}`:`Н${++iN}`; mods.push(mod); x+=W;
    const D=B.D, H=isTall?tallH:B.H;
    mod.H=H;mod.D=D;
    const SC=(n)=>`${mod.code}-${n}`;
    if(t==='dw'){
      if(!(W===600||W===450))warn.push(`${mod.code}: ширина ніші посудомийки ${W} мм — типові 600 або 450.`);
      const niche=B.plinth+B.H;
      mod.niche={h:niche,w:W,d:B.D};
      part(SC('Ф'),'Фасад посудомийки (кріпиться до дверей машини)',B.H-GAP,W-GAP,'F',[2,2,2,2],1,mod.code);
      piece(`${SC('Ф')} фасад посудомийки — кріплення за шаблоном машини`,1,B.H-GAP,W-GAP,[],[]);
      anchors[mod.code+':in']=null; continue;
    }
    // корпус: дно під боковинами, боковини на дні
    const sideL=H-T, inner=W-2*T;
    part(SC('ДН'),'Дно',W,D,'C',[2,0,0,0],1,mod.code);
    part(SC('Б'),'Боковина',sideL,D,'C',[2,0,0,0],2,mod.code);
    hw.leg+=W>800?6:4;
    const bH=[], sH=[], sEdge=[[0,0]].slice(0,0);
    // дно: конфірмати знизу в боковини
    for(const u of [9,W-9])for(const v of J(D))bH.push(['c7',u,v]);
    for(const v of J(D))sEdge.push([0,v]);
    hw.conf+=2*J(D).length;
    const back=!(t==='sink'&&!c.sinkBack)&&t!=='oven';
    if(back)part(SC('ЗС'),'Задня стінка ДВП (накладна)',H-4,W-4,'H',[0,0,0,0],1,mod.code);
    let shelves=[], hingeSide=[];
    if(isTall){
      part(SC('ДХ'),'Дах',inner,D,'C',[2,0,0,0],1,mod.code);
      for(const v of J(D))sH.push(['c7',sideL-9,v]);hw.conf+=2*J(D).length;
      const fixY=B.H-T; // нерухома полиця на рівні верху нижніх фасадів
      part(SC('ПН'),'Полиця нерухома',inner,D-20,'C',[2,0,0,0],1,mod.code);
      for(const v of J(D-20))sH.push(['c7',fixY+9-T,v]);hw.conf+=2*J(D-20).length;shelves.push({y:fixY,fixed:true});
      const nAdj=3;part(SC('П'),'Полиця знімна',inner-2,D-20,'C',[2,0,0,0],nAdj,mod.code);
      for(let k=1;k<=nAdj;k++){const y=Math.round(fixY+k*(H-fixY)/(nAdj+1));shelves.push({y});for(const dz of [-32,0,32])for(const v of [37,D-20-37])sH.push(['pin',y-T+dz-8,v])}
      hw.pin+=4*nAdj;
      const nd=W>600?2:1, fw=W/nd-GAP, hLo=B.H-GAP, hUp=H-B.H-GAP;
      for(let k=0;k<nd;k++){const side=nd===2?(k?'R':'L'):(m0.hand||'L');
        door(mod,SC('Ф'+(2*k+1)),x-W+k*W/nd,0,fw,hLo,side);door(mod,SC('Ф'+(2*k+2)),x-W+k*W/nd,B.H,fw,hUp,side);hingeSide.push(side)}
      anchors[mod.code+':in']={len:inner,panel:SC('ДХ'),cablePanel:SC('ДХ'),x:x-W/2,y:B.plinth+H-T,z:-D/2,label:`пенал ${mod.code}, під дахом`};
    }else{
      // царги
      const rails=t==='oven'?['ЦЗ']:['ЦП','ЦЗ'];
      for(const r of rails){part(SC(r),r==='ЦП'?'Царга передня':'Царга задня',inner,100,'C',r==='ЦП'?[2,0,0,0]:[0,0,0,0],1,mod.code);
        const vs=r==='ЦП'?[25,75]:[D-75,D-25];for(const v of vs)sH.push(['c7',sideL-9,v]);hw.conf+=4;
        piece(`${SC(r)} царга`,1,inner,100,[],[[0,25],[0,75],[inner,25],[inner,75]],'довжина','ширина')}
      if(t==='base_doors'||t==='sink'){
        const nd=+m0.doors||(W>600?2:1), fw=W/nd-GAP;
        if(t==='base_doors'){part(SC('П'),'Полиця знімна',inner-2,D-20,'C',[2,0,0,0],1,mod.code);const y=Math.round(sideL/2);shelves.push({y});for(const dz of [-32,0,32])for(const v of [37,D-20-37])sH.push(['pin',y+dz-8,v]);hw.pin+=4}
        for(let k=0;k<nd;k++){const side=nd===2?(k?'R':'L'):(m0.hand||'L');door(mod,SC('Ф'+(k+1)),x-W+k*W/nd,0,fw,B.H-GAP,side);hingeSide.push(side)}
        if(fw>600)warn.push(`${mod.code}: фасад ${Math.round(fw)} мм ширший за 600 мм — поділіть на двоє дверей.`);
        if(t==='sink')mod.wet=true;
      }else if(t==='base_drawers'){
        const n=+m0.n||3, fh=(B.H-GAP-GAP*(n-1))/n, ow=inner-25, nom=nomSlide(D);
        const sysId=m0.system||c.drawerSys||c.slideSys||'ball45', DS=SYS.DRAWER_SYS[sysId];
        let y=0; const fys=[];for(let k=0;k<n;k++){fys.push(y);y+=fh+GAP}
        if(!DS||DS.unsupported){warn.push(`${mod.code}: система шухляд «${DS?DS.name:sysId}» рушієм не розраховується${DS?': '+DS.unsupported:''}.`);mod.sysErr=true}
        else if(DS.box==='metal'){
          const NL=SYS.nominal(DS,D);
          for(let k=0;k<n;k++){
            const fy=fys[k], space=k<n-1?fys[k+1]-fy:sideL+T-fy-T, bh=SYS.pickBackH(DS,space), cd=SC('Ш'+(k+1));
            part(cd+'-Ф','Фасад шухляди',fh,W-GAP,'F',[2,2,2,2],1,mod.code);
            if(!NL||!bh){warn.push(`${cd}: система ${DS.name} не вміщається (глибина ${D} мм, висота прорізу ${Math.round(space)} мм).`);continue}
            part(cd+'-ДН','Дно шухляди ЛДСП 16',NL-24,inner-75,'C16',[0,0,0,0],1,mod.code);
            part(cd+'-ЗД','Задня стінка шухляди ЛДСП 16',inner-87,bh.h,'C16',[1,0,0,0],1,mod.code);
            hw.drawerKit++;const hh=opener('drawer',W-GAP,fh,'L',0);
            piece(`${cd}-Ф фасад шухляди (вигляд з тилу; кріплення фасаду — за шаблоном системи)`,1,fh,W-GAP,hh,[],'від низу','від лівого краю');
            drawers.push({mod:mod.code,code:cd,system:sysId,front_y:Math.round(fy*10)/10,front_h:Math.round(fh*10)/10,space:Math.round(space*10)/10,back_h:bh.h,height:bh.k,nominal:NL,inner_w:inner,bottom:[NL-24,inner-75],back_w:inner-87});
          }
          warn.push(`${mod.code}: присадку під напрямні й кріплення фасаду системи ${DS.name} робити за шаблоном виробника — рушій її не генерує.`);
        }
        else for(let k=0;k<n;k++){
          const fy=fys[k], bb=fy+25, lim=k<n-1?fys[k+1]+25-10:sideL-7;
          const hb=Math.floor(Math.min(fh-40,lim-bb-3)/10)*10;
          const cd=SC('Ш'+(k+1));
          part(cd+'-Ф','Фасад шухляди',fh,W-GAP,'F',[2,2,2,2],1,mod.code);
          part(cd+'-Б','Бік шухляди',nom,hb,'C',[2,0,0,0],2,mod.code);
          part(cd+'-ПЗ','Перед/зад шухляди',ow-2*T,hb,'C',[2,0,0,0],2,mod.code);
          part(cd+'-ДН','Дно шухляди ДВП',nom,ow,'H',[0,0,0,0],1,mod.code);
          const axis=bb+3+25; // вісь напрямної від низу корпусу: низ коробу + ДВП 3 + 25
          for(const v of [37,37+Math.max(0,Math.floor((nom-74)/32))*32])sH.push(['slide',axis-T,v]);
          piece(`${cd}-Б бік шухляди`,2,nom,hb,[['slide',25,37],['c7',9,Math.round(hb/2)],['c7',nom-9,Math.round(hb/2)]].concat(hb>120?[['c7',9,hb-30],['c7',nom-9,hb-30],['c7',9,30],['c7',nom-9,30]]:[]),[],'довжина','від низу');
          const nc=hb>120?3:1;hw.conf+=4*nc;
          piece(`${cd}-ПЗ перед/зад шухляди`,2,ow-2*T,hb,[],(hb>120?[30,Math.round(hb/2),hb-30]:[Math.round(hb/2)]).flatMap(v=>[[0,v],[ow-2*T,v]]),'довжина','від низу');
          hw.slideBall++;{const hh=opener('drawer',W-GAP,fh,'L',0);piece(`${cd}-Ф фасад шухляди (вигляд з тилу)`,1,fh,W-GAP,hh,[],'від низу','від лівого краю')}
          drawers.push({mod:mod.code,code:cd,system:'ball45',front_y:Math.round(fy*10)/10,front_h:Math.round(fh*10)/10,box_bottom:Math.round(bb*10)/10,box_h:hb,box_outer_w:ow,inner_w:inner,nominal:nom,axis:Math.round(axis*10)/10,top_limit:Math.round(lim*10)/10});
        }
      }else if(t==='oven'){
        const shelfTop=H-590; // ніша 590 у межах 585–595 (Bosch/Neff)
        part(SC('ПД'),'Полиця під духовку',inner,D-20,'C',[2,0,0,0],1,mod.code);
        for(const v of J(D-20))sH.push(['c7',shelfTop-T-9-T+T,v]);hw.conf+=2*J(D-20).length;
        mod.niche={w:inner,h:H-shelfTop,d:D};
        part(SC('ФН'),'Фальшпанель під духовкою',shelfTop-GAP,W-GAP,'F',[2,2,2,2],1,mod.code);
      }else warn.push(`${mod.code}: тип «${t}» не підтримується (кутові модулі не генеруються).`);
      anchors[mod.code+':in']=t==='oven'?null:{len:inner,panel:SC('ЦЗ'),cablePanel:SC('ЗС'),x:x-W/2,y:B.plinth+H-T,z:-D+60,label:`нижній ${mod.code}, всередині під царгою`,wet:t==='sink'};
    }
    // хрестоподібні пластини петель на боковинах
    const pl={L:[],R:[]};for(const d of doors.filter(d=>d.mod===mod.code))for(const yy of d.hinges)for(const dz of [-16,16])pl[d.side].push(['plate',d.y+yy-T+dz,37]);
    piece(`${SC('Б')} боковина ліва (вигляд зсередини)`,1,sideL,D,sH.concat(pl.L),sEdge);
    piece(`${SC('Б')} боковина права (вигляд зсередини)`,1,sideL,D,sH.concat(pl.R),sEdge);
    if(isTall){piece(`${SC('ДХ')} дах`,1,inner,D,[],J(D).flatMap(v=>[[0,v],[inner,v]]),'довжина','від переднього краю');piece(`${SC('ПН')} полиця нерухома`,1,inner,D-20,[],J(D-20).flatMap(v=>[[0,v],[inner,v]]),'довжина','від переднього краю')}
    if(t==='oven')piece(`${SC('ПД')} полиця під духовку`,1,inner,D-20,[],J(D-20).flatMap(v=>[[0,v],[inner,v]]),'довжина','від переднього краю');
    piece(`${SC('ДН')} дно (вигляд знизу)`,1,W,D,bH,[]);
    mod.shelves=shelves;
  }
  const baseRun=x;
  if(baseRun>c.wallLen)warn.push(`Нижній ряд ${baseRun} мм довший за стіну ${c.wallLen} мм.`);
  // ---- верхній ряд
  let xw=0, iV=0;
  const tallX=mods.filter(m=>m.type==='tall_doors').map(m=>[m.x,m.x+m.w]);
  for(const m0 of c.wall_row||[]){
    const W=+m0.w;
    if(m0.type==='gap'){xw+=W;continue}
    const mod={type:m0.type,w:W,x:xw,code:`В${++iV}`,H:WL.H,D:WL.D};mods.push(mod);xw+=W;
    for(const [a,b] of tallX)if(mod.x<b&&mod.x+W>a)warn.push(`${mod.code} перекриває пенал по ширині — додайте в wall_row проміжок type:"gap".`);
    const H=WL.H, D=WL.D, inner=W-2*T, SC=n=>`${mod.code}-${n}`, sH=[], tb=[], tbEdge=[];
    part(SC('Б'),'Боковина',H,D,'C',[2,0,2,2],2,mod.code);
    part(SC('ДХ'),'Дах',inner,D,'C',[2,0,0,0],1,mod.code);
    part(SC('ДН'),'Дно',inner,D,'C',[2,0,0,0],1,mod.code);
    part(SC('ЗС'),'Задня стінка ДВП (накладна)',H-4,W-4,'H',[0,0,0,0],1,mod.code);
    for(const u of [9,H-9])for(const v of J(D))sH.push(['c7',u,v]);hw.conf+=4*J(D).length;
    for(const v of J(D))tbEdge.push([0,v],[inner,v]);
    hw.hanger+=2;
    if(m0.type==='wall_open'){/* відкрита полиця без фасаду */}
    else if(m0.type==='wall_lift'){
      const fh=H-GAP, fw=W-GAP, kg=fh/1000*fw/1000*c.doorKgM2;
      part(SC('Ф'),'Фасад з підйомником',fh,fw,'F',[2,2,2,2],1,mod.code);hw.lift++;{const hh=opener('lift',fw,fh,'L',0);piece(`${SC('Ф')} фасад з підйомником (вигляд з тилу)`,1,fh,fw,hh,[],'від низу','від лівого краю')}
      mod.lift={front_h:fh,front_w:fw,kg:Math.round(kg*10)/10};
      warn.push(`${mod.code}: підйомник підібрати за силовим фактором виробника (фасад ${fh}×${fw} мм, ~${mod.lift.kg} кг + ручка); присадку робити за шаблоном виробника — рушій її не генерує.`);
    }else{
      const nd=+m0.doors||(W>600?2:1), fw=W/nd-GAP;
      for(let k=0;k<nd;k++){const side=nd===2?(k?'R':'L'):(m0.hand||'L');door(mod,SC('Ф'+(k+1)),xw-W+k*W/nd,0,fw,H-GAP,side)}
    }
    const pl={L:[],R:[]};for(const d of doors.filter(d=>d.mod===mod.code))for(const yy of d.hinges)for(const dz of [-16,16])pl[d.side].push(['plate',yy+dz,37]);
    const nSh=H>800?2:1;part(SC('П'),'Полиця знімна',inner-2,D-20,'C',[2,0,0,0],nSh,mod.code);hw.pin+=4*nSh;
    const shelves=[];for(let k=1;k<=nSh;k++){const y=Math.round(k*H/(nSh+1));shelves.push({y});for(const dz of [-32,0,32])for(const v of [37,D-20-37])sH.push(['pin',y+dz-8,v])}
    mod.shelves=shelves;
    piece(`${SC('Б')} боковина ліва (вигляд зсередини)`,1,H,D,sH.concat(pl.L),[]);
    piece(`${SC('Б')} боковина права (вигляд зсередини)`,1,H,D,sH.concat(pl.R),[]);
    piece(`${SC('ДХ')} дах / ${SC('ДН')} дно`,2,inner,D,[],tbEdge,'довжина','від переднього краю');
    const over=mods.find(m=>m.type==='sink'&&m.x<mod.x+W&&m.x+m.w>mod.x);
    anchors[mod.code+':under']={len:W-2*T,panel:SC('ДН'),cablePanel:SC('ДН'),x:mod.x+W/2,y:wallBottom,z:-B.D+D-30,label:`під верхнім ${mod.code}`,wet:!!over};
    anchors[mod.code+':in']={len:inner,panel:SC('ДХ'),cablePanel:SC('ДХ'),x:mod.x+W/2,y:wallTop-T,z:-B.D+D/2,label:`верхній ${mod.code}, під дахом`};
  }
  if(xw>c.wallLen)warn.push(`Верхній ряд ${xw} мм довший за стіну ${c.wallLen} мм.`);
  if(wallTop>c.ceiling)warn.push(`Верх верхніх модулів ${wallTop} мм вище стелі ${c.ceiling} мм.`);
  // стяжки між модулями
  // стяжки — лише між сусідніми корпусами (посудомийка й проміжки корпусу не мають)
  const adj=row=>{let n=0;for(let i=1;i<row.length;i++)if(row[i-1].type!=='dw'&&row[i].type!=='dw'&&row[i-1].type!=='gap'&&row[i].type!=='gap')n++;return n};
  m_adj={base:adj(c.modules),wall:adj(c.wall_row||[])};
  hw.tie+=4*m_adj.base+4*m_adj.wall;
  // цоколь
  const pl=B.plinth-GAP, pieceMax=2780, nPl=Math.ceil(baseRun/pieceMax);
  for(let k=0;k<nPl;k++){const L=k<nPl-1?pieceMax:baseRun-pieceMax*(nPl-1);part(`ЦК${k+1}`,'Цоколь',L,pl,c.plinthMat,[2,0,0,0],1,'цоколь')}
  hw.plinthClip+=mods.filter(m=>['base_doors','base_drawers','sink','oven','tall_doors'].includes(m.type)).reduce((s,m)=>s+(m.w>800?3:2),0);
  anchors['plinth']={len:baseRun,panel:'ЦК1',cablePanel:'ЦК1',x:baseRun/2,y:B.plinth/2,z:-40,label:'цоколь'};
  // стільниця: сегменти між пеналами
  const segs=[];let cur=0;
  for(const m of mods.filter(m=>!m.code.startsWith('В'))){if(m.type==='tall_doors'){if(cur)segs.push(cur);cur=0}else cur+=m.w}
  if(cur)segs.push(cur);
  const worktop=segs.map(L=>({L,D:B.worktopD,T:B.worktop,joints:Math.ceil(L/c.worktopMax)-1}));
  for(const s of worktop)if(s.joints)warn.push(`Стільниця ${s.L} мм довша за ${c.worktopMax} мм — потрібне з'єднання (${s.joints} стик, планка або «євро-запил»).`);
  if(mods.some(m=>m.wet))warn.push('Мийка: корпус з ЛДСП на P3 (EN 312) або захисний піддон; торці, вирізи й отвори під труби герметизувати до монтажу.');
  // сума
  let holes=0,cups=0,conf=0;
  for(const p of pieces){for(const h of p.h){if(h[0]==='c7'){holes+=p.qty;conf+=p.qty}else if(h[0]==='cup')cups+=p.qty;else holes+=p.qty}holes+=p.edge.length*p.qty}
  return {adj:m_adj,mods,parts,pieces,doors,drawers,hw,warn,anchors,holes,cups,conf,geo:{wallBottom,wallTop,tallH,baseRun,wallRun:xw,worktopH:B.plinth+B.H+B.worktop},worktop};
}

// 3D-коробки для візуалізації кроків: x — вправо, y — вгору від підлоги, z — 0 по фронту корпусу, мінус — до стіни
function geom3d(m,c){
  const B=c.base, WL=c.wall, bx=[], add=(code,name,x,y,z,w,h,d,mat,extra)=>bx.push(Object.assign({code,name,x,y,z,w,h,d,mat},extra||{}));
  for(const md of m.mods){
    const W=md.w, x=md.x, C=md.code;
    if(md.type==='dw'){add(C+'-Ф','Фасад посудомийки',x+1.5,B.plinth,0,W-GAP,B.H-GAP,T,'F',{door:true});continue}
    const wall=C.startsWith('В'), D=wall?WL.D:B.D, z0=wall?-B.D+WL.D-D:-D, H=md.H, y0=wall?m.geo.wallBottom:B.plinth;
    if(wall){add(C+'-Б','Боковина',x,y0,z0,T,H,D,'C');add(C+'-Б','Боковина',x+W-T,y0,z0,T,H,D,'C');add(C+'-ДН','Дно',x+T,y0,z0,W-2*T,T,D,'C');add(C+'-ДХ','Дах',x+T,y0+H-T,z0,W-2*T,T,D,'C');add(C+'-ЗС','ДВП',x+2,y0+2,z0-3,W-4,H-4,3,'H')}
    else{
      for(const lx of W>800?[x+30,x+W/2-20,x+W-70]:[x+30,x+W-70])for(const lz of [-90,-D+50])add('НЖ','Ніжка',lx,0,lz,40,B.plinth,40,'M');
      add(C+'-ДН','Дно',x,y0,-D,W,T,D,'C');add(C+'-Б','Боковина',x,y0+T,-D,T,H-T,D,'C');add(C+'-Б','Боковина',x+W-T,y0+T,-D,T,H-T,D,'C');
      if(md.type==='tall_doors'){add(C+'-ДХ','Дах',x+T,y0+H-T,-D,W-2*T,T,D,'C');add(C+'-ПН','Полиця',x+T,y0+B.H-T,-D,W-2*T,T,D-20,'C')}
      else{if(md.type!=='oven')add(C+'-ЦП','Царга',x+T,y0+H-T,-100,W-2*T,T,100,'C');add(C+'-ЦЗ','Царга',x+T,y0+H-T,-D,W-2*T,T,100,'C')}
      if(md.type==='oven')add(C+'-ПД','Полиця',x+T,y0+H-590-T,-D,W-2*T,T,D-20,'C');
      if(md.type!=='oven'&&!(md.type==='sink'&&!c.sinkBack))add(C+'-ЗС','ДВП',x+2,y0+2,-D-3,W-4,H-4,3,'H');
    }
    for(const sh of md.shelves||[])if(!sh.fixed)add(C+'-П','Полиця',x+T+1,(wall||md.type==='tall_doors'?y0:y0+T)+sh.y,-D+(wall?0:0),W-2*T-2,T,D-20,'C');
  }
  for(const d of m.doors){const md=m.mods.find(q=>q.code===d.mod), wall=md.code.startsWith('В');add(d.code,'Фасад',d.x+1.5,(wall?m.geo.wallBottom:B.plinth)+d.y,wall?-B.D+WL.D:0,d.w,d.h,T,'F',{door:true})}
  for(const dr of m.drawers){const md=m.mods.find(q=>q.code===dr.mod), x=md.x;
    if(dr.system!=='ball45'){const y=B.plinth+dr.front_y+25;
      add(dr.code+'-Ф','Фасад шухляди',x+1.5,B.plinth+dr.front_y,0,md.w-GAP,dr.front_h,T,'F',{door:true});
      add(dr.code+'-ДН','Дно',x+T+37.5,y,-dr.nominal+24,dr.bottom[1],16,dr.bottom[0],'C');
      add(dr.code+'-ЗД','Задня стінка',x+T+43.5,y+16,-dr.nominal,dr.back_w,dr.back_h,16,'C');
      for(const sx of [x+T+3,x+md.w-T-3-12])add(dr.code+'-СИС','Боковина системи',sx,y,-dr.nominal,12,dr.back_h,dr.nominal,'M');
      continue}
    const y=B.plinth+dr.box_bottom;
    add(dr.code+'-Ф','Фасад шухляди',x+1.5,B.plinth+dr.front_y,0,md.w-GAP,dr.front_h,T,'F',{door:true});
    add(dr.code+'-Б','Бік',x+T+12.5,y+3,-dr.nominal,T,dr.box_h,dr.nominal,'C');add(dr.code+'-Б','Бік',x+md.w-T-12.5-T,y+3,-dr.nominal,T,dr.box_h,dr.nominal,'C');
    add(dr.code+'-ДН','Дно',x+T+12.5,y,-dr.nominal,dr.box_outer_w,3,dr.nominal,'H')}
  m.parts.filter(p=>p.code.startsWith('ЦК')).reduce((xx,p)=>{add(p.code,'Цоколь',xx,0,-60,p.L,p.W,T,p.mat);return xx+p.L},0);
  let xs=0;for(const md of m.mods.filter(q=>!q.code.startsWith('В'))){if(md.type!=='tall_doors')add('СТ','Стільниця',md.x,B.plinth+B.H,-B.D,md.w,B.worktop,B.worktopD,'W');xs+=md.w}
  return bx;
}
function stepsOf(m,c,L){
  const S=[], hingeScr=4, nails=p=>Math.ceil(2*(p.L+p.W)/100);
  const H=m.parts.filter(p=>p.mat==='H'&&p.name.startsWith('Задня')).reduce((s,p)=>s+nails(p)*p.qty,0);
  const Hd=m.parts.filter(p=>p.mat==='H'&&p.name.startsWith('Дно шух')).reduce((s,p)=>s+nails(p)*p.qty,0);
  const base=m.mods.filter(x=>!x.code.startsWith('В')&&x.type!=='dw'), wall=m.mods.filter(x=>x.code.startsWith('В'));
  S.push({t:'Розкласти й звірити деталі за маркуванням',parts:m.parts.map(p=>p.code),items:[],act:['Кожну деталь звірити з кодом і розмірами з листа порізки.'],chk:'Кількість деталей збігається з листом порізки.'});
  S.push({t:'Зібрати корпуси: нижні, пенали, верхні',items:[['Конфірмат 7×50',m.conf,'hw'],['Шуруп 4×16',m.hw.leg*4,'con']],parts:base.map(x=>x.code).concat(wall.map(x=>x.code),['НЖ']),act:['Нижні й пенали: дно під боковинами, конфірмати знизу; царги зверху.','Верхні: дах і дно між боковинами.','Прикрутити ніжки (по 4 шурупи 4×16).','Перевірити діагоналі перед ДВП.'],chk:'Діагоналі корпусу рівні (різниця ≤ 2 мм).'});
  const metal=m.drawers.filter(d=>d.system!=='ball45');
  if(metal.length)S.push({t:'Зібрати шухляди (металева система)',parts:metal.map(d=>d.code),items:[['Комплект висувної системи',metal.length,'hw']],act:['Задню стінку ЛДСП 16 прикрутити до тримачів системи, дно вставити в боковини — за інструкцією системи.','Напрямні на боковини корпусу — за шаблоном системи (рушій цю присадку не генерує).','Фасад — на кріплення фасаду системи, відрегулювати зазори 3 мм.'],chk:'Шухляда висувається повністю, доводчик спрацьовує, зазори рівні.'});
  if(Hd)S.push({t:'Зібрати шухляди',parts:m.drawers.map(d=>d.code),items:[['Цвях для ДВП 1,6×25',Hd,'con'],['Шуруп 4×16',m.hw.slideBall*12,'con'],['Шуруп 4×30',m.drawers.length*4,'con']],act:['Короб на конфірматах, дно ДВП на цвяхах крок 100 мм.','Напрямні: по 3 шурупи на кожну половину з кожного боку.','Фасад шухляди — 4 шурупи 4×30 зсередини.'],chk:'Короб прямокутний, шухляда ходить без тертя, зазори фасадів 3 мм.'});
  S.push({t:'Закрити корпуси ДВП',parts:m.parts.filter(p=>p.name.startsWith('Задня')).map(p=>p.code),items:[['Цвях для ДВП 1,6×25',H,'con']],act:['ДВП накладна, цвяхи по периметру з кроком 100 мм.'],chk:'Корпус не «гуляє» по діагоналі.'});
  S.push({t:'Виставити нижній ряд і зв\'язати модулі',parts:base.map(x=>x.code),items:[['Стяжка міжсекційна',4*m.adj.base,'hw']],act:['Виставити ніжками в рівень по найвищій точці підлоги.','Сусідні модулі стягнути по 4 стяжки.','Посудомийка: ніша '+m.geo.worktopH+' − стільниця; перевірити 815–875 мм.'],chk:'Рівень по всьому ряду ±1 мм.'});
  if(wall.length){const anch=m.hw.hanger;S.push({t:'Повісити верхні модулі',parts:wall.map(x=>x.code),items:[['Дюбель-шуруп 8×60 (під навіс)',anch,'con'],['Стяжка міжсекційна',4*m.adj.wall,'hw']],act:[`Лінія низу верхніх: ${m.geo.wallBottom} мм від підлоги.`,'Тип дюбеля — за матеріалом стіни; несучу здатність навісу брати з паспорта.'],chk:'Низ верхніх по одній лінії, фасади не чіпляють сусідні.'})}
  S.push({t:'Стільниця, цоколь, фасади',parts:['СТ',...m.parts.filter(p=>p.mat==='F').map(p=>p.code)],items:[['Шуруп 4×16',(m.hw.hinge*hingeScr),'con']],act:['Вирізи під мийку й варильну — за шаблонами виробників.','Фасади на петлі, регулювання зазорів 3 мм.','Цоколь на кліпси.'],chk:'Зазори рівні, фасади не б\'ються.'});
  if(m.mods.some(x=>x.wet))S.push({t:'Герметизація мийки',parts:m.mods.filter(x=>x.wet).map(x=>x.code),items:[['Герметик санітарний, туба',1,'con']],act:['Загерметизувати торці вирізу стільниці, отвори під труби й нижні торці корпусу.'],chk:'Немає відкритих торців ДСП у зоні мийки.'});
  S.splice(S.length-1,0,...LED.steps(L));
  return S;
}

function run(spec){
  const c=JSON.parse(JSON.stringify(KDEF));
  const sc=spec.config||{};
  for(const k of Object.keys(sc))c[k]=(typeof sc[k]==='object'&&sc[k]&&!Array.isArray(sc[k])&&KDEF[k]&&typeof KDEF[k]==='object')?Object.assign({},KDEF[k],sc[k]):sc[k];
  const prof=CUT.profile(c);
  const errors=[];
  if(!prof.sheet)errors.push(`Постачальник «${prof.name}»: задайте supplier_profile.sheet [довжина, ширина], trim і kerf.`);
  const sheet=prof.sheet||[2800,2070], kerf=c.kerf!=null?c.kerf:(prof.kerf||4), trim=prof.trim!=null?prof.trim:10;
  W0.setCut({sheet,trim,kerf,cfg:c,stock:spec.stock||[]});
  const m=build(c);
  const E={0:0,1:.5,2:2};
  for(const p of m.parts){p.sL=p.L-E[p.e[2]]-E[p.e[3]];p.sW=p.W-E[p.e[0]]-E[p.e[1]]}
  // LED
  const psuAt=c.led&&c.led.psuAt?c.led.psuAt:{x:0,y:m.geo.wallTop,z:-c.base.D+c.wall.D/2};
  const Lw=[];const L=c.led?LED.plan(c.led,Object.fromEntries(Object.entries(m.anchors).filter(([k,v])=>v)),psuAt,Lw):null;
  if(L)m.warn.push(...Lw);
  // розкрій
  const dC=W0.DECORS.find(d=>d.id===c.decC)||{grain:true,name:c.decC}, dF=W0.DECORS.find(d=>d.id===c.decF)||{grain:true,name:c.decF};
  const same=c.decC===c.decF;
  const corp=m.parts.filter(p=>p.mat==='C'||(same&&p.mat==='F')), fac=same?[]:m.parts.filter(p=>p.mat==='F'), hdf=m.parts.filter(p=>p.mat==='H');
  const c16=m.parts.filter(p=>p.mat==='C16');const sC=W0.pack(corp,!dC.grain,[]), sF=fac.length?W0.pack(fac,!dF.grain,[]):[], sH=W0.pack(hdf,true,[]), s16=c16.length?W0.pack(c16,true,[]):[];
  // кошторис
  const lvl=+c.lvl||1, hwDef=new Set(), pr=k=>{if(c.hwPrices&&c.hwPrices[k]!=null)return +c.hwPrices[k];hwDef.add(k);return HWK[k][lvl]};
  const hwRows=Object.entries(m.hw).filter(([k,q])=>q>0&&k!=='conf'&&k!=='handleless').map(([k,q])=>[HWN[k]||k,q,pr(k),k]);
  hwRows.push([HWN.conf,Math.ceil(m.conf*1.1),pr('conf'),'conf'],[HWN.cap,Math.ceil(m.conf*.6),pr('cap'),'cap']);
  const steps=stepsOf(m,c,L);
  const agg={};for(const s of steps)for(const it of s.items)if(it[2]==='con')agg[it[0]]=(agg[it[0]]||0)+it[1];
  const conRows=Object.entries(agg).map(([k,q])=>[k,/^(Шуруп|Цвях)/.test(k)?Math.ceil(q*1.1):q,KCONP[k]||0]);
  const lp=c.ledPrices||{}, ledDef=new Set(), lpr=(k,d)=>{if(lp[k]!=null)return +lp[k];ledDef.add(k);return d};
  const ledRows=L&&L.zones.length?[
    ['LED-стрічка '+L.voltage+' В, котушка '+(c.led.reelM||5)+' м',L.hw.strip_reels,lpr('reel',600)],
    ['Профіль алюмінієвий, хлист '+L.hw.profile_bar_mm+' мм',L.hw.profile_bars,lpr('profile',250)],
    ['Заглушки профілю (пара)',L.hw.profile_pieces,lpr('plugs',20)],
    ...L.psus.map(p=>['Блок живлення '+p.V+' В '+p.W+' Вт',1,lpr('psu'+p.W,p.W*6)]),
    ...L.switches.map(s=>[s.name,1,lpr('sw_'+s.switch,250)]),
    ['Кабель 2×0,75, м',L.hw.cable_m,lpr('cable',25)],
    ['Розподільник на 6 виходів',L.hw.distributor,lpr('distributor',300)]].filter(r=>r[1]>0):[];
  let cut=0,e2=0,e05=0;
  for(const p of m.parts){cut+=p.qty*(p.sL+p.sW)/1000;for(let i=0;i<4;i++){const len=(i<2?p.L:p.W)/1000*p.qty;if(p.e[i]===2)e2+=len;else if(p.e[i]===1)e05+=len}}
  const topM=m.worktop.reduce((s,w)=>s+w.L,0)/1000;
  const sum=a=>a.reduce((s,r)=>s+r[1]*r[2],0);
  const rows=[
    ['ЛДСП корпус ('+(dC.name||c.decC)+')',W0.nNew(sC)+' лист.',W0.nNew(sC)*c.pC],
    sF.length?['ЛДСП фасади ('+(dF.name||c.decF)+')',W0.nNew(sF)+' лист.',W0.nNew(sF)*c.pF]:null,
    ['ДВП 3 мм',sH.length+' лист.',sH.length*c.pH],
    s16.length?['ЛДСП 16 мм (дна й задні стінки шухляд)',W0.nNew(s16)+' лист.',W0.nNew(s16)*(c.pC16!=null?c.pC16:c.pC)]:null,
    ['Порізка',cut.toFixed(1)+' м.п.',cut*c.sCut],
    ['Крайкування',(e2+e05).toFixed(1)+' м.п.',(e2+e05)*c.sEdge],
    ['Крайка 2 мм / 0,5 мм',e2.toFixed(1)+' / '+e05.toFixed(1)+' м.п.',e2*c.mE2+e05*c.mE2*.45],
    ['Свердління',m.holes+' отв.',m.holes*c.sDrill],
    ['Чашки петель',m.cups+' шт.',m.cups*c.sCup],
    ['Фурнітура',hwRows.length+' поз.',sum(hwRows)],
    ['Розхідники',conRows.length+' поз.',sum(conRows)],
    ledRows.length?['LED-підсвітка',ledRows.length+' поз.',sum(ledRows)]:null,
    c.pTop!=null?['Стільниця',topM.toFixed(2)+' м.п.',topM*c.pTop]:null,
    ['Доставка','',c.sDel]].filter(Boolean);
  if(s16.length&&c.pC16==null)m.warn.push('Ціну ЛДСП 16 мм (pC16) не задано — взято ціну корпусної плити pC.');
  if(c.pTop==null)m.warn.push('Ціну стільниці (pTop, ₴/м.п.) не задано — стільниця в кошторис не ввійшла.');
  const cost=rows.reduce((s,r)=>s+r[2],0), price=cost*c.coef, asm=price*c.asm/100;
  const outParts=m.parts.map(p=>({code:p.code,name:p.name,module:p.mod,L:p.L,W:p.W,saw_L:p.sL,saw_W:p.sW,qty:p.qty,mat:p.mat,edges:p.e}));
  const sheetOut=sh=>sh.map(s=>({remnant:!!s.rem,w:s.w,h:s.h,trim:s.trim,placed:s.placed.map(p=>({x:p.x,y:p.y,w:p.w,h:p.h,name:p.p.code+' '+p.p.name})),free:s.free}));
  return {
    type:'kitchen',config:c,errors,boxes:geom3d(m,c),
    geometry:Object.assign({T,gap:GAP,kerf,sheet,trim},m.geo),
    modules:m.mods.map(x=>({code:x.code,type:x.type,x:x.x,w:x.w,H:x.H,D:x.D,niche:x.niche||null,lift:x.lift||null,wet:!!x.wet,shelves:x.shelves||[]})),
    doors:m.doors.map(d=>({mod:d.mod,code:d.code,w:d.w,h:d.h,side:d.side,weight_kg:d.kg,hinges_count:d.hc,hinges_y:d.hinges})),
    drawers:m.drawers, parts:outParts, hardware_counts:m.hw, holes:m.holes, cups:m.cups, conf_holes:m.conf,
    drill:m.pieces.map(p=>({name:p.name,qty:p.qty,L:p.L,W:p.W,holes:p.h,edge_holes:p.edge,u:p.uName,v:p.vName})),
    sheets:{oversize:[...W0.overOf(sC),...W0.overOf(sF),...W0.overOf(sH),...W0.overOf(s16)].map(p=>({name:p.name,L:p.sL,W:p.sW})),corpus:sheetOut(sC),fronts:sheetOut(sF),hdf:sheetOut(sH),corpus16:sheetOut(s16),new_corpus16:W0.nNew(s16),new_corpus:W0.nNew(sC),new_fronts:W0.nNew(sF)},
    worktop:m.worktop, led:L, led_prices_default:[...ledDef],
    hardware_prices_default:[...hwDef].filter(k=>k!=='misc'),
    hardware:hwRows.map(r=>({name:r[0],qty:r[1],price:r[2],key:r[3]})),
    led_items:ledRows.map(r=>({name:r[0],qty:r[1],price:r[2]})),
    consumables:conRows.map(r=>({name:r[0],qty:r[1],price:r[2]})),
    steps:steps.map(s=>({title:s.t,parts:s.parts,items:s.items.map(i=>({name:i[0],qty:i[1],kind:i[2]})),actions:s.act,check:s.chk})),
    cost:{rows:rows.map(r=>({name:r[0],amount:r[1],uah:r[2]})),total:cost,client_price:price,assembly:asm,profit:price-cost-asm,usd_rate:c.usd},
    cutting:CUT.build(outParts,c,{C:dC.name||c.decC,F:dF.name||c.decF,H:'ДВП'}),
    warnings:m.warn.concat(L?L.errors.map(e=>'LED: '+e):[])
  };
}
module.exports={run,KDEF,hingeCount};
if(require.main===module){
  const fs=require('fs');const spec=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const out=run(spec);const dst=process.argv[3];
  if(dst)fs.writeFileSync(dst,JSON.stringify(out,null,1));else console.log(JSON.stringify(out,null,1));
}
