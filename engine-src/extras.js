// Доповнення рушія шафи: висувні системи, скло, вирізи й комунікації, заміри, ризики, вага деталей, пресети LED.
// Числа з паспортів мають посилання; де паспорта немає, стоїть «практика» або «припущення».
'use strict';
const T=18, WL=require('./walls.js');
// Висувні системи. wMin/wMax — внутрішня ширина ніші під механізм, dMin — глибина, h — висота, zone — скільки висоти бере секція.
const PULLS={
  shoes:{name:'Висувна похила рамка для взуття Hettich 9352744 з напрямними Quadro V6',short:'рамки для взуття',wMin:450,wMax:650,dMin:487,h:170,step:210,n:4,key:'pullShoes',kg:30,
    src:'https://shop.hettich.com — 9352744: ширина 450–650, висота 170, глибина 487 мм; напрямні 9290627 окремо'},
  trousers:{name:'Висувна брючниця Hettich 9279066 (8 тримачів, до 10 кг)',short:'брючниця',wMin:362,wMax:9999,dMin:510,h:44,zone:760,key:'pullTrousers',kg:10,
    src:'https://shop.hettich.com — 9279066: ширина від 362, глибина від 510 мм, 10 кг'},
  basket:{name:'Кошик для білизни VIBO Venus 440×495×360 на рамі',short:'кошик для білизни',wMin:470,wMax:9999,dMin:500,h:360,zone:430,key:'pullBasket',kg:10,
    src:'https://viyar.ua — корзина Venus 440 мм: глибина модуля 500, висота 360 мм; рама й напрямні окремо'}};
const LIFTS=[{name:'Гардеробний ліфт Muller 450–600, до 12 кг',wMin:532,wMax:705},{name:'Гардеробний ліфт Muller 600–830, до 12 кг',wMin:632,wMax:962},{name:'Гардеробний ліфт Muller 830–1150, до 12 кг',wMin:824,wMax:1289}]; // viyar.ua: ширина W, висота 835, глибина 145 мм
const liftFor=w=>LIFTS.find(l=>w>=l.wMin&&w<=l.wMax)||null;
// Скляна полиця на 4 опорах: σ = 3qL²/(4t²), прогин δ = 5qL⁴/(32Et³); E = 70 ГПа, гартоване 120 МПа із запасом 3.
const GL={t:8,E:70000,sMax:40,rho:2500};
function glassShelf(L,b,kg,t=GL.t){const q=(kg+L*b*t/1e9*GL.rho)*9.81/(L*b);return {q,s:3*q*L*L/(4*t*t),d:5*q*L**4/(32*GL.E*t**3),kg:L*b*t/1e9*GL.rho,lim:L/175}}
const glassKg=(w,h)=>w*h/1e6*10+2*(w+h)/1000*.45; // скло 4 мм + рамка; вага рамки — припущення
// Вікно в ЛДСП за правилами Віяра (vp.viyar.ua, «Вирізи за шаблоном»): до 500 мм — відступи 80/80 і 20/20, від 501 мм — 80 з усіх боків; радіус від 3 мм.
function windowOk(L,W,z){
  const a=z.u,b=L-z.u-z.h,c=z.v,d=W-z.v-z.w,big=Math.max(z.w,z.h)>500, m=(p,q,k)=>p>=k-.01&&q>=k-.01;
  if(Math.min(z.w,z.h)<30)return 'вікно менше 30×30 мм Віяр не фрезерує';
  if(Math.min(a,b,c,d)<0)return 'виходить за край деталі';
  if(big?!(m(a,b,80)&&m(c,d,80)):!((m(a,b,80)&&m(c,d,20))||(m(a,b,20)&&m(c,d,80))))return big?'від краю потрібно по 80 мм з усіх боків':'від краю потрібно по 80 мм з двох протилежних боків і по 20 мм з двох інших';
  return null}
// Вирізи, комунікації, вентиляція, плінтус. Повертає cuts: code — деталь; u від низу (для горизонтальних — від лівого торця), v від переднього краю (для задньої стінки — від лівого).
function cutsOf(m,c,X){
  const cuts=[], {errs,warn,D,H,IZ,PL,S,SD,sec,backs}=m, gap=+c.backGap||0, L=(c.sideFill||{}).l||0, x0=5+L;
  const add=z=>cuts.push(Object.assign({r:3},z));
  const back=(x,y,w,h,what,round)=>{const b=backs.find(b=>x>=b.x+5&&x+w<=b.x+b.w-5);if(!b){errs.push(`${what}: отвір потрапляє на стик або край задньої стінки. Посуньте секції або стик.`);return}
    add({code:b.code,panel:'Задня стінка',type:round?'hole':'window',u:y-PL,v:x-b.x,w,h,what,hand:true})};
  const solid=['Боковина ліва','Боковина права','Перегородка','Дах','Дно','Полиця','Проставка'];
  const hit=(x,y,w,h,z0,z1)=>m.boxes.filter(b=>solid.includes(b.name)&&b.x<x+w&&b.x+b.w>x&&b.y<y+h&&b.y+b.h>y&&b.z<z1&&b.z+b.d>z0);
  for(const o of c.obstacles||[]){
    const el=['socket','switch','cable'].includes(o.type||'socket'), nm=o.what||({socket:'Розетка',switch:'Вимикач',cable:'Вивід кабелю',pipe:'Труба',box:'Короб'})[o.type||'socket'], d=o.d!=null?+o.d:el?45:50, w=+o.w||80, h=+o.h||80, x=+o.x-x0, y=+o.y;
    if(x+w<0||x>m.W||y>PL+H)continue;
    if(y+h<=PL){if(el)warn.push(`${nm} на ${Math.round(y)} мм від підлоги лишається за цоколем: доступ, якщо зняти цоколь.`);else if(d>gap&&hit(x,y,w,h,-1e4,-D-3-gap+d).length)errs.push(`${nm}: заважає боковині біля підлоги.`);continue}
    if(el){
      const z=hit(x-10,y-10,w+20,h+20,-D-1,Math.max(-D+11,-D-3-gap+d));
      if(z.length)errs.push(`${nm} (${Math.round(+o.x)} мм від лівої стіни, ${Math.round(y)} мм від підлоги) потрапляє на ${[...new Set(z.map(b=>b.code))].join(', ')}: посуньте деталь або перенесіть точку.`);
      else{const k=sec.findIndex((_,i)=>x+w/2>=m.sx(i)&&x+w/2<=m.sx(i)+S);back(x-10,y-10,w+20,h+20,nm);if(k>=0&&sec[k].dz&&y+h>sec[k].dz.lo&&y<sec[k].dz.hi)warn.push(`${nm} опиниться за висувним блоком секції ${k+1}: доступ лише після того, як його витягнути.`)}
    }else if(d>gap){const z=hit(x,y,w,h,-1e4,-D-3-gap+d);errs.push(`${nm} виступає від стіни на ${d} мм${z.length?` і впирається в ${[...new Set(z.map(b=>b.code))].slice(0,4).join(', ')}`:' і зачіпає задню стінку'}: задайте backGap ${Math.ceil(d+10)} мм або зашийте її окремим коробом поруч із шафою.`)}
  }
  const sk=c.skirting;
  if(sk&&sk.h&&sk.d){
    const w=sk.d-gap, top=+sk.h+5;
    if(w>0){
      if(top>PL)errs.push(`Плінтус ${sk.h} мм вищий за низ корпусу (${PL} мм): зніміть його за шафою або задайте backGap ${Math.ceil(sk.d+3)} мм.`);
      else for(const q of m.sideDefs)if(q.y<top)add({code:q.code,panel:q.nm,type:'corner',u:0,v:null,w:Math.max(w+3,3),h:Math.max(10,top-q.y),what:'Під плінтус, задній нижній кут',back:true});
    }
    if(sk.sides!==false)for(const [s,f] of [['ліворуч',L],['праворуч',(c.sideFill||{}).r||0]])if(5+f<+sk.d)errs.push(`Плінтус на бічній стіні ${s} (${sk.d} мм) ширший за зазор ${5+f} мм: зніміть його або задайте добірну планку sideFill від ${Math.ceil(sk.d)} мм.`);
  }
  if(c.vent){
    for(const p of m.plinth){if(p.L<460)continue;add({code:p.code,panel:'Цоколь',type:'window',u:p.L/2-150,v:20,w:40,h:300,what:'Вентиляція: вхід повітря',grille:true})}
    for(let k=0;k<m.n;k++){const cx=m.sx(k)+S/2-25, sh=sec[k].shelves.map(z=>z.y);let y1=IZ+60,y2=IZ+m.Hi-120;while(sh.some(y=>y1<y+T+10&&y1+50>y-10))y1+=30;while(sh.some(y=>y2<y+T+10&&y2+50>y-10))y2-=30;
      const b=backs.find(b=>cx>=b.x+5&&cx+50<=b.x+b.w-5), xx=b?cx:cx-90;back(xx,y1,50,50,`Вентиляція секції ${k+1}: низ`,true);back(xx,y2,50,50,`Вентиляція секції ${k+1}: верх`,true)}
    if(gap<20)warn.push('Вентиляція: за шафою лишіть щонайменше 20 мм (backGap), інакше повітрю з отворів нікуди йти. 20 мм — практика монтажників, не норма.');
  }
  if(c.extWall&&(gap<20||!c.vent))warn.push('Шафа біля зовнішньої стіни: щоб не було конденсату й цвілі, поставте backGap від 20 мм і vent: true.');
  if(c.router){
    const r=Object.assign({sec:1,w:260,d:180,h:60},c.router), k=r.sec-1, s=sec[k], a=s&&s.shelves.find(z=>z.fixed&&z.y-IZ===m.antY);
    if(!s||!a)errs.push(`Роутер: у секції ${r.sec} немає верхньої полиці (антресолі). Оберіть іншу секцію.`);
    else{
      const free=IZ+m.Hi-a.y-T;
      if(S<r.w+200||SD<r.d+100||free<r.h+100)errs.push(`Роутер ${r.w}×${r.d}×${r.h} мм: навколо треба по 100 мм, а в секції ${Math.round(S)}×${Math.round(SD)}×${Math.round(free)} мм.`);
      add({code:`С${r.sec}-А`,panel:'Антресоль',type:'hole',u:S/2-30,v:SD-100,w:60,h:60,what:'Кабельний вивід Ø60 під роутер'});
      const px=m.sx(k)+40;back(px,a.y+T+40,160,90,'Розетка й кабель для роутера');
      if(!c.vent)back(m.sx(k)+S-110,a.y+T+Math.min(free-80,250),50,50,'Відведення тепла від роутера',true);
      if((m.kupe&&m.kupe.hw.mirror)||(X.fills||[]).some(f=>f==='mirror'))warn.push('Роутер за дзеркалом або металом ловитиме гірше: ставте його в секцію за дверима з ЛДСП.');
    }
  }
  for(const z of c.panelCuts||[]){
    const l=m.lab.find(q=>q.code===z.code);
    if(!l){errs.push(`Виріз: деталі ${z.code} немає в проєкті.`);continue}
    add(Object.assign({panel:l.name,type:'window',what:'Виріз'},z,{u:+z.u,v:+z.v,w:+z.w,h:+z.h}));
  }
  for(const z of cuts){
    if(z.hand)continue;
    const l=m.lab.find(q=>q.code===z.code), p=m.dp.pieces.find(q=>q.code===z.code);
    if(!l)continue;
    if(z.type==='window'){const e=windowOk(l.L,l.W,z);if(e)errs.push(`${z.code}, виріз ${mm1(z.w)}×${mm1(z.h)} мм: ${e}.`)}
    const v=z.v==null?l.W-z.w:z.v;
    if(p)for(const h of p.h)if(h[1]>z.u-15&&h[1]<z.u+z.h+15&&h[2]>v-15&&h[2]<v+z.w+15){errs.push(`${z.code}: виріз «${z.what}» ближче 15 мм до отвору на ${Math.round(h[1])}/${Math.round(h[2])} мм.`);break}
    if(p&&z.type==='window')for(const s of m.boxes.filter(b=>['Полиця','Дах','Дно'].includes(b.name)&&l.code[0]!=='С'&&l.code[0]!=='Ц')){const bb=m.boxes.find(b=>b.code===z.code);if(bb&&Math.min(Math.abs(s.x-bb.x-bb.w),Math.abs(s.x+s.w-bb.x))<1&&s.y<bb.y+z.u+z.h&&s.y+s.h>bb.y+z.u){errs.push(`${z.code}: виріз «${z.what}» на рівні ${s.code}.`);break}}
  }
  return cuts;
}
const mm1=n=>(Math.round(n*10)/10).toString().replace('.',',');
// Заміри: перевірка ніші й запасів на підгонку
function measureOf(m,c){
  const q=c.measure;if(!q)return;const mn=a=>Math.min(...a), sp=a=>Math.max(...a)-Math.min(...a), f=c.sideFill||{}, E=m.errs, W=m.warn;
  for(const [k,n,nm] of [['w','nW','ширина'],['h','nH','висота'],['d','nD','глибина']])if(q[k]&&q[k].length&&c[n]>mn(q[k]))E.push(`Ніша: ${nm} ${c[n]} мм більша за найменший замір ${mn(q[k])} мм.`);
  if(q.w&&sp(q.w)>10&&(f.l||0)+(f.r||0)<=0)W.push(`Стіни: ширина гуляє на ${sp(q.w)} мм. Без добірних планок буде видно клин: задайте sideFill від 30 мм з боку кривої стіни.`);
  if(q.h&&sp(q.h)>28&&m.F)E.push(`Стеля: перепад ${sp(q.h)} мм більший за запас фальшпанелі 30 мм.`);
  if(q.h&&sp(q.h)>5&&!m.F&&c.top!=='free'&&!m.kt)W.push(`Стеля: перепад ${sp(q.h)} мм, а фальшпанелі немає — щілина буде клином.`);
  if(q.floor>10&&m.SF)E.push(`Підлога: перепад ${q.floor} мм, а боковини до підлоги мають запас 10 мм. Візьміть base: "legs" або підріжте низ боковин за місцем.`);
  if(q.floor>20)W.push(`Підлога: перепад ${q.floor} мм — звірте з ходом обраних ніжок.`);
  if(q.plumb>10&&(f.l||0)+(f.r||0)<q.plumb)W.push(`Стіна завалена на ${q.plumb} мм по висоті: добірна планка має бути ширша за завал.`);
}
const KG={C:12.6,F:12.6,K:7,H:2.6}; // кг/м²: ЛДСП 18 і 10 мм, ДВП 3 мм — розрахунок за щільністю ~700 і ~870 кг/м³
function weights(m,c){
  const p=m.lab.map(l=>({code:l.code,kg:+(l.L*l.W/1e6*(l.mat==='F'||l.mat==='C'?(+c.doorKgM2||KG.C):KG[l.mat])*(l.qty||1)).toFixed(1),one:l.L*l.W/1e6*(l.mat==='F'||l.mat==='C'?(+c.doorKgM2||KG.C):KG[l.mat])}));
  const gl=(m.glassDoors||[]).reduce((a,d)=>a+d.kg,0)+(m.glassShelves||[]).reduce((a,d)=>a+d.kg,0), kp=m.kupe?m.kupe.mods.flatMap(z=>z.doors).filter(d=>d.fill!=='board').reduce((a,d)=>a+d.kg,0):0;
  return {total:Math.round(p.reduce((a,x)=>a+x.kg,0)+gl+kp),heavy:p.filter(x=>x.one>25).map(x=>x.code)}}
// Ризики об'єкта: що може піти не так і що зробити до порізки
function risks(m,c,w){
  const R=[], q=c.measure||{}, a=(lvl,r,act)=>R.push({lvl,risk:r,act}), f=c.sideFill||{};
  if(!c.measure)a('високий','Заміри в 3 точках не внесені: стіни майже ніколи не паралельні.','Поміряйте ширину й висоту в 3 точках, глибину в 2, перепад підлоги; внесіть у measure до порізки.');
  if(!c.skirting)a('середній','Плінтус не вказано.','Зніміть плінтус за шафою й збоку або внесіть skirting: рушій зробить вирізи.');
  if(!c.obstacles)a('середній','Розетки, труби й короби не внесені.','Сфотографуйте стіну, внесіть координати в obstacles; приховану проводку знайдіть детектором.');
  if(c.ceilingType==='stretch')a('високий','Натяжна стеля: у полотно не можна впиратися й кріпитися.','Ставте шафу до натягування або лишіть 10 мм; панель — без розпору, кріплення лише до стіни.');
  if(c.extWall)a('високий','Зовнішня стіна: конденсат і цвіль за шафою.','backGap від 20 мм, vent, не притискати ізоляцію; перевірити стіну вологоміром.');
  if(!c.wallType)a('високий','Матеріал стіни невідомий: дюбелі під кутики не підібрано.','Запитайте замовника або просвердліть пробний отвір до монтажу; внесіть wallType.');
  else if(WL.WALLS[c.wallType])a('низький',`Стіна: ${WL.WALLS[c.wallType].name.toLowerCase()}. Кріплення: ${WL.WALLS[c.wallType].korp.toLowerCase()}.`,'Звірити навантаження дюбеля з упаковкою.');
  if((c.wallType||'')==='gypsum')a('високий','Гіпсокартон не тримає дюбель 6×40.','Кріпити в профіль, закладну або на «метелик» з паспортним навантаженням.');
  if(!(f.l||f.r)&&!m.kt)a('низький','Шафа стає між стінами із зазором 5 мм без добірних планок.','Стіна крива понад 5 мм — додайте sideFill.');
  if(w.heavy.length)a('середній',`Важкі деталі понад 25 кг: ${w.heavy.join(', ')}.`,'Носити вдвох, перевірити ліфт і сходи.');
  if(m.lab.some(l=>l.L>2300))a('середній',`Найдовша деталь ${Math.round(Math.max(...m.lab.map(l=>l.L)))} мм.`,'Перевірте, чи проходить у ліфт і повороти сходів.');
  a('низький','ЛДСП привезли з холодного складу: лист змінює розмір і може вигнутися.','Витримайте деталі щонайменше 48 годин у кімнаті, де стоятиме шафа, лежачи на рівному, 40–65% вологості.');
  const O={високий:0,середній:1,низький:2};return R.sort((x,y)=>O[x.lvl]-O[y.lvl])}
// Що треба запитати в замовника до порізки: лише те, чого бракує в проєкті
function questions(m,c){
  const Q=[], a=(k,q,why)=>Q.push({key:k,ask:q,why});
  if(!c.wallType)a('wallType',WL.ASK.wall,'від цього залежать дюбелі: шафа має бути закріплена, щоб не перекинулась');
  if(!c.measure)a('measure','Ширина й висота ніші в трьох точках, глибина у двох, перепад підлоги?','стіни рідко паралельні');
  if(!c.obstacles)a('obstacles','Розетки, вимикачі, труби, короби: де саме й наскільки виступають?','під них роблять вирізи');
  if(!c.skirting)a('skirting','Плінтус є? Висота й товщина, чи знімаємо його?','боковина має стати до стіни');
  if(!c.ceilingType)a('ceilingType','Стеля натяжна, гіпсокартонна чи бетонна?','до натяжної не можна ні впиратися, ні кріпитися');
  if(c.extWall==null)a('extWall','Стіна за шафою зовнішня?','тоді потрібні зазор і вентиляція');
  a('wires',WL.ASK.wires,'кутики свердлять у цю стіну');
  return Q}
// Пресети LED: з одного слова — зони для кожної секції
function ledPreset(c,m){
  const L=c.led;if(!L||!L.preset)return L;
  const sw=L.switch||(c.doors==='1'?'door':'wall'), kind=L.kind||'strip_surface', zs=[];
  for(let k=1;k<=m.n;k++){const g=o=>Object.assign({kind,switch:sw,switchGroup:'s'+k},o);
    if(L.preset==='partitions'){zs.push(g({at:`С${k}:side`}),g({at:`С${k}:sideR`}))}
    else if(L.preset==='tops')zs.push(g({at:`С${k}:top`}));
    else if(L.preset==='rails'){zs.push(m.sec[k-1].rails.length?g({at:`С${k}:rail`,kind:L.kind||'rail'}):g({at:`С${k}:top`}))}
    else if(L.preset==='shelves'){zs.push(g({at:`С${k}:top`}));m.sec[k-1].shelves.forEach((_,i)=>zs.push(g({at:`С${k}:shelf${i+1}`})))}
    else m.errs.push(`led.preset «${L.preset}»: доступні partitions, tops, rails, shelves.`)}
  return Object.assign({},L,{zones:[...zs,...(L.zones||[])]})}
// Норми полиці. Навантаження 0,65 кг/дм² і штанга 4 кг/дм — EN 14749:2016+A1:2022, табл. 1. Прогин вільної полиці до 5 мм на 1 м — ДСТУ ГОСТ 16371:2016.
// Модуль пружності 1600 Н/мм² — мінімум EN 312 P2 для плит 13–20 мм (той самий у листах Swiss Krono, Egger, Kastamonu).
const NORM={shelfKgM2:65,railKgM:40,E:1600,sagPerM:5};
function shelfNorm(g,c){const S=g.S,b=g.SD,kgM=+(c&&c.shelfLoadKgM)||NORM.shelfKgM2*b/1000,q=kgM*9.81/1000,I=b*18**3/12,sag=5*q*S**4/(384*(+(c&&c.shelfE)||NORM.E)*I);return{kgM,kg:kgM*S/1000,sag,limit:S/1000*NORM.sagPerM,ok:sag<=S/1000*NORM.sagPerM,railKg:NORM.railKgM*S/1000}}
module.exports={NORM,shelfNorm,PULLS,LIFTS,liftFor,GL,glassShelf,glassKg,windowOk,cutsOf,measureOf,weights,risks,questions,ledPreset,KG};
