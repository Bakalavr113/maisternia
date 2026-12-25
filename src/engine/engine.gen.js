// ЗГЕНЕРОВАНО scripts/sync-engine.mjs — не редагувати
/* eslint-disable */
const M={},F={'./led.js':function(module,exports,require,window){// LED-підсвітка меблів: розрахунок стрічок/світильників, блоків живлення, вимикачів, отворів і кроків монтажу.
// Правила (джерела в docs/led.md):
//  - блок живлення навантажують не більше ніж на 80% номіналу (потужність БЖ >= навантаження / 0,8);
//  - довжина від БЖ до найдальшої точки стрічки на одне живлення: ~5 м для 12 В, ~10 м для 24 В (для ~9,6 Вт/м;
//    за більшої потужності на метр відстань менша) — інакше живити з двох кінців / окремою лінією;
//  - БЖ ставлять у провітрюваному доступному місці (сервісний доступ), не в глухій порожнині;
//  - вимикач (датчик) має свою межу комутованої потужності — її беруть з паспорта.
'use strict';
const KINDS={
  strip_surface:{name:'Стрічка в накладному профілі',profile:'surface',needsLen:true},
  strip_recessed:{name:'Стрічка у врізному профілі (потрібен фрезерований паз)',profile:'recessed',needsLen:true,groove:true},
  strip_corner:{name:'Стрічка в кутовому профілі',profile:'corner',needsLen:true},
  rail:{name:'Штанга-профіль з LED-стрічкою',profile:'rail',needsLen:true},
  spot:{name:'Точкові меблеві світильники',needsLen:false,hole:true}
};
// Типові межі комутації — орієнтири з карток реальних товарів; для проєкту береться значення з паспорта обраного датчика.
const SWITCHES={
  door:{name:'ІЧ-датчик на відкриття дверей (врізний)',hole:10,depth:25,face:'edge',maxW:{12:60,24:100},src:'LED-Light, датчик 12–24 В 5 А: отвір 10 мм, до 60 Вт (12 В) / 100 Вт (24 В)'},
  door_double:{name:'ІЧ-датчик на двоє дверей (два сенсори)',hole:10,depth:25,face:'edge',maxW:{12:60,24:100},sensors:2,src:'LED-Light / LD-MK-007: отвір 10 мм'},
  drawer:{name:'ІЧ-датчик на висування шухляди',hole:10,depth:25,face:'edge',maxW:{12:60,24:100},src:'як door'},
  wave:{name:'ІЧ-вимикач на помах руки',hole:11,depth:'наскрізь',face:'face',maxW:{12:30,24:30},src:'Lumine 12/24 В, 30 Вт, врізка 11 мм'},
  touch:{name:'Сенсорна кнопка з димером (врізна)',hole:20,depth:'наскрізь',face:'face',maxW:null,src:'TB-07: отвір 20 мм; межу навантаження брати з паспорта'},
  motion:{name:'PIR-датчик руху (накладний)',hole:0,maxW:null,src:'межу навантаження брати з паспорта'},
  remote:{name:'Радіопульт / розумний контролер',hole:0,maxW:null,src:'межу навантаження брати з паспорта'},
  wall:{name:'Настінний вимикач 230 В перед БЖ (електрик)',hole:0,maxW:Infinity,src:'комутує живлення БЖ; виконує електрик'},
  none:{name:'Без вимикача (завжди увімкнено від БЖ)',hole:0,maxW:Infinity,src:''}
};
const PSU_STD=[20,30,40,60,75,100,150,200];
const RUN_MAX={12:5000,24:10000};
function ceilStep(x,s){return Math.ceil(x/s)*s}
function floorStep(x,s){return Math.floor(x/s)*s}
// anchors: {id:{len, panel, x,y,z (мм, від лівого нижнього заднього кута виробу), wet:bool, label}}
// cfg: config.led
function plan(cfg,anchors,psuAt,warn){
  const V=+cfg.voltage||24, wpm=+cfg.wPerM||9.6, step=+cfg.cutStep||(V===12?50:100);
  const out={voltage:V,wPerM:wpm,cutStep:step,zones:[],psus:[],holes:[],hw:{},runRule:RUN_MAX[V]||null,errors:[]};
  const zs=cfg.zones||[];
  // вертикальна зона прив'язана до грані стінки: отвір зсуваємо в секцію на 45 мм: не зачепити торець перегородки й конфірмат, що заходить у дах на 32 мм
  const hx=(at,x)=>Math.round(x+(/:side$/.test(at)?45:/:sideR$/.test(at)?-45:0));
  let sensorsMaxW=cfg.switchMaxW||{};
  for(const [i,z0] of zs.entries()){
    const z=Object.assign({kind:'strip_surface',switch:'none'},z0);
    const K=KINDS[z.kind], S=SWITCHES[z.switch], a=anchors[z.at];
    if(!K){out.errors.push(`Зона ${i+1}: невідомий тип світла «${z.kind}».`);continue}
    if(!S){out.errors.push(`Зона ${i+1}: невідомий тип вимикача «${z.switch}».`);continue}
    if(!a){out.errors.push(`Зона ${i+1}: місце «${z.at}» не існує у виробі. Доступні: ${Object.keys(anchors).join(', ')}.`);continue}
    let len=0,W=0,count=0;
    if(K.needsLen){
      const avail=z.len!=null?+z.len:a.len-20;
      if(avail>a.len){out.errors.push(`Зона ${i+1}: довжина ${avail} мм більша за місце (${a.len} мм).`)}
      len=floorStep(Math.min(avail,a.len),step);
      if(len<=0){out.errors.push(`Зона ${i+1}: стрічка коротша за крок різу ${step} мм.`);continue}
      W=len/1000*wpm;
    }else{
      count=+z.count||0; const pw=+z.wEach||0;
      if(!count||!pw){out.errors.push(`Зона ${i+1}: для точкових світильників потрібні count і wEach (Вт) з паспорта.`);continue}
      if(!z.holeD){out.errors.push(`Зона ${i+1}: для точкових світильників потрібен діаметр отвору holeD з паспорта.`);continue}
      W=count*pw;
    }
    const ip=+z.ip||20;
    if(a.wet&&ip<44)out.errors.push(`Зона ${i+1} (${a.label}): волога зона (мийка) — потрібна стрічка/світильник щонайменше IP44, задано IP${ip}.`);
    // кабель від БЖ до зони: прямокутна траса + 300 мм запасу
    const cable=Math.round(Math.abs(a.x-psuAt.x)+Math.abs(a.y-psuAt.y)+Math.abs(a.z-psuAt.z)+300);
    const run=cable+len;
    const zone={i:i+1,anchor:{x:a.x,y:a.y,z:a.z,v:!!a.v},at:z.at,where:a.label,kind:z.kind,kindName:K.name,len,count,W:Math.round(W*100)/100,ip,switch:z.switch,switchName:S.name,cable,run,group:z.group||z.switch+':'+(z.switchGroup||i)};
    if(K.groove){zone.groove={w:+z.grooveW||0,d:+z.grooveD||0};if(!z.grooveW||!z.grooveD)out.errors.push(`Зона ${i+1}: врізний профіль — задайте grooveW і grooveD (ширина й глибина паза з паспорта профілю).`);warn.push(`Зона ${i+1}: паз під врізний профіль ${z.grooveW||'?'}×${z.grooveD||'?'} мм не входить у CSV порізки — замовте фрезерування окремо або фрезеруйте самі.`)}
    if(out.runRule&&run>out.runRule){
      if(wpm<=9.6)out.errors.push(`Зона ${i+1}: від БЖ до кінця стрічки ${run} мм — більше ${out.runRule} мм для ${V} В; живіть з двох кінців, перенесіть БЖ або перейдіть на 24 В.`);
      else warn.push(`Зона ${i+1}: ${run} мм від БЖ при ${wpm} Вт/м — перевірте падіння напруги (правило ${out.runRule} мм дано для ~9,6 Вт/м).`);
    }else if(out.runRule&&wpm>9.6&&run>out.runRule*0.6)warn.push(`Зона ${i+1}: ${wpm} Вт/м на ${run} мм — за потужнішої стрічки допустима довжина менша; перевірте за паспортом.`);
    // отвір під світильники
    if(K.hole)out.holes.push({zone:i+1,panel:a.panel,x:Math.round(a.x),what:'Отвір під світильник',d:+z.holeD,depth:z.holeDepth||null,qty:count,face:'face',note:`рівномірно по зоні ${z.len||a.len} мм з центром ${Math.round(a.x)} мм від лівого краю виробу`});
    // отвір під кабель — у панель, через яку йде кабель до БЖ
    out.holes.push({zone:i+1,panel:a.cablePanel||a.panel,x:hx(z.at,a.x),what:'Отвір під кабель',d:+cfg.cableHole||10,depth:'наскрізь',qty:1,face:'face',note:`${hx(z.at,a.x)} мм від лівого краю виробу, 40 мм від заднього краю`});
    out.zones.push(zone);
  }
  // групи вимикачів: зони з однаковим group комутуються одним вимикачем
  const groups={};
  for(const z of out.zones)(groups[z.group]=groups[z.group]||{switch:z.switch,zones:[],W:0}).zones.push(z.i);
  for(const z of out.zones)groups[z.group].W+=z.W;
  out.switches=[];
  for(const [g,v] of Object.entries(groups)){
    const S=SWITCHES[v.switch];
    if(v.switch==='none')continue;
    const user=sensorsMaxW[v.switch];
    const lim=user!=null?+user:(S.maxW?S.maxW[V]!=null?S.maxW[V]:S.maxW:null);
    const sw={switch:v.switch,name:S.name,zones:v.zones,W:Math.round(v.W*100)/100,maxW:lim,limitFrom:user!=null?'config':'типовий орієнтир',src:S.src};
    if(lim==null)out.errors.push(`Вимикач «${S.name}» (зони ${v.zones.join(', ')}): задайте led.switchMaxW.${v.switch} з паспорта.`);
    else if(v.W>lim)out.errors.push(`Вимикач «${S.name}» комутує ${sw.W} Вт, а межа ${lim} Вт — розділіть зони або візьміть реле/потужніший датчик.`);
    else if(user==null&&lim!==Infinity)warn.push(`Межа вимикача «${S.name}» ${lim} Вт — типовий орієнтир (${S.src}); звірте з паспортом обраної моделі.`);
    if(S.hole){const zz=out.zones.find(z=>z.i===v.zones[0]);const a=anchors[zz.at];{const n=S.sensors||1;for(let k=0;k<n;k++){const xs=hx(zz.at,a.x+(n>1?(k?1:-1)*Math.min(150,(a.len||300)/4):0));out.holes.push({zone:zz.i,panel:a.switchPanel||a.panel,x:xs,what:'Отвір під '+S.name.toLowerCase(),d:S.hole,depth:S.depth,qty:1,face:S.face,note:(S.face==='edge'?'у передньому торці, по центру товщини (стінка ≥ 4 мм), ':'з лицьового боку, ')+`${xs} мм від лівого краю виробу`})}}}
    out.switches.push(sw);
  }
  // БЖ: найменший стандартний >= навантаження / 0,8; якщо більше за максимальний — кілька
  const load=out.zones.reduce((s,z)=>s+z.W,0);
  out.load=Math.round(load*100)/100;
  if(load>0){
    let rest=load/0.8; const maxP=PSU_STD[PSU_STD.length-1];
    while(rest>0){const p=PSU_STD.find(x=>x>=rest)||maxP;out.psus.push({W:p,V});rest-=p}
    out.psuTotal=out.psus.reduce((s,p)=>s+p.W,0);
    if(cfg.psuEnclosed)out.errors.push('БЖ заплановано в глухій порожнині: виробники вимагають провітрюване місце й доступ для обслуговування (ревізійний отвір/знімна панель, ≥ 50 мм довкола).');
  }
  // фурнітура
  const prof=out.zones.filter(z=>KINDS[z.kind].profile).map(z=>z.len);
  const bars=[]; const barL=+cfg.profileBar||2000;
  // зона довша за хлист — профіль стикується з'єднувачами: ріжемо на відрізки ≤ хлиста
  const pieces=[];let joints=0;
  for(const L of prof){let r=L;while(r>barL){pieces.push(barL);r-=barL;joints++}pieces.push(r)}
  for(const L of pieces.sort((a,b)=>b-a)){const i=bars.findIndex(r=>r>=L);if(i<0)bars.push(barL-L-4);else bars[i]-=L+4}
  if(joints)warn.push(`LED: ${joints} стик(и) профілю — зона довша за хлист ${barL} мм; потрібні з'єднувачі профілю, стрічка — суцільна або з паяним з'єднанням.`);
  const stripM=out.zones.reduce((s,z)=>s+z.len,0)/1000;
  const reel=+cfg.reelM||5;
  out.hw={
    strip_m:Math.round(stripM*100)/100, strip_reels:stripM?Math.ceil(stripM/reel):0,
    profile_bars:bars.length, profile_bar_mm:barL, profile_pieces:prof.length,
    plugs:prof.length*2, joints, psu:out.psus.length,
    switches:out.switches.reduce((s,x)=>s+(SWITCHES[x.switch].sensors?1:1),0),
    spots:out.zones.reduce((s,z)=>s+z.count,0),
    cable_m:Math.ceil(out.zones.reduce((s,z)=>s+z.cable,0)/1000*1.1),
    distributor:out.zones.length>1?Math.ceil(out.zones.length/6):0
  };
  return out;
}
function steps(L){
  if(!L||!L.zones.length)return [];
  const holes=L.holes.map(h=>`${h.what}: Ø${h.d} мм, ${h.depth==='наскрізь'?'наскрізь':'глибина '+h.depth+' мм'}, ${h.panel} (${h.note})${h.qty>1?' × '+h.qty:''}`);
  return [
    {t:'LED: отвори й пази до збирання корпусу',parts:[],items:[['Свердло Форстнера / перове під діаметри нижче',1,'tool']],act:['Розмітити й просвердлити отвори LED до збирання — потім до панелей не підлізти.',...holes],chk:'Кожен отвір на своєму місці, кромка навколо отворів у торці не сколота.'},
    {t:'LED: профілі, стрічка, кабелі',parts:[],items:[['Стрічка '+L.voltage+' В, '+L.wPerM+' Вт/м',L.hw.strip_m,'led'],['Профіль (хлист '+L.hw.profile_bar_mm+' мм)',L.hw.profile_bars,'led'],['Кабель 2×0,75 мм², м',L.hw.cable_m,'led']],act:[...L.zones.map(z=>`Зона ${z.i} (${z.where}): ${z.kindName}${z.len?', '+z.len+' мм':''}${z.count?', '+z.count+' шт.':''}, ${z.W} Вт, IP${z.ip}; керування — ${z.switchName}.`),'Стрічку різати тільки по мітках різу (крок '+L.cutStep+' мм), паяти або клемами з дотриманням полярності.','Кабелі вести в кабель-каналах або в пазу, не затискати петлями й напрямними.'],chk:'Жоден кабель не перетинає траєкторію дверей, шухляд і штанг.'},
    {t:'LED: блок живлення, вимикачі, перевірка',parts:[],items:[...L.psus.map(p=>['БЖ '+p.V+' В '+p.W+' Вт',1,'led']),...L.switches.map(s=>[s.name,1,'led'])],act:['БЖ ставити в провітрюване місце з доступом для обслуговування; підключення до 230 В — електрик.',`Навантаження ${L.load} Вт ≤ 80% від ${L.psuTotal} Вт.`,...L.switches.map(s=>`${s.name}: зони ${s.zones.join(', ')}, ${s.W} Вт (межа ${s.maxW===Infinity?'—':s.maxW+' Вт'}).`)],chk:'Перед навішуванням фасадів увімкнути: всі зони світять рівно, датчики спрацьовують, БЖ не перегрівається за 30 хв.'}
  ];
}
module.exports={plan,steps,KINDS,SWITCHES,PSU_STD,RUN_MAX};

},
'./walls.js':function(module,exports,require,window){// Матеріал стіни → чим кріпити. Спільне для шаф і тумб. Це практика монтажників, а не паспорт: навантаження дюбеля завжди звіряти з упаковкою.
'use strict';
const WALLS={
  concrete:{name:'Бетон',korp:'Дюбель 8×60 з шурупом',tumb:'Анкер або дюбель 10×80, свердло по бетону',ok:true},
  brick:{name:'Цегла повнотіла',korp:'Дюбель 8×60 з шурупом',tumb:'Дюбель 10×80, не в шов',ok:true},
  hollow:{name:'Цегла пустотіла або керамоблок',korp:'Довгий дюбель 8×80 для пустот, без удару',tumb:'Хімічний анкер із сіткою',ok:true},
  gas:{name:'Газоблок',korp:'Дюбель для газобетону 8×60',tumb:'Хімічний анкер або спеціальний дюбель для газобетону 10×100',ok:true},
  gypsum:{name:'Гіпсокартон',korp:'Шуруп у металевий профіль або дюбель «метелик»',tumb:'Лише в закладну (фанера чи брус 40 мм) у каркасі',ok:false}};
const ASK={
  wall:'З чого стіна: бетон, повнотіла цегла, пустотіла цегла, газоблок чи гіпсокартон?',
  backing:'Чи є в гіпсокартоні закладна (фанера або брус) саме там, де висітиме тумба, і на якій висоті?',
  wires:'Де в стіні проводка, труби й тепла стіна? Є фото стіни до штукатурки або плитки?'};
module.exports={WALLS,ASK};

},
'./extras.js':function(module,exports,require,window){// Доповнення рушія шафи: висувні системи, скло, вирізи й комунікації, заміри, ризики, вага деталей, пресети LED.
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

},
'./cutting.js':function(module,exports,require,window){// Порізка: загальний список деталей для будь-якого сервісу + окремий розділ для Віяра (CSV ViyarPro).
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

},
'./systems.js':function(module,exports,require,window){// Системи шухляд і ручки. Джерела — docs/drawers-handles.md.
'use strict';
// --- Шухляди ---------------------------------------------------------------
// box: 'ldsp'  — короб з ЛДСП 18 мм на кулькових напрямних (зазор 12,5 мм на бік);
// box: 'metal' — металеві боковини системи; з ЛДСП 16 мм ріжуться лише дно і задня стінка.
const DRAWER_SYS={
  ball45:{name:'Короб з ЛДСП 18 мм на кулькових напрямних 45 мм',box:'ldsp',side:12.5,nominals:[250,300,350,400,450,500,550,600,650],depthAdd:20,hwKey:'slideBall'},
  tandembox_antaro:{name:'Blum TANDEMBOX antaro',box:'metal',bottomW:-75,bottomL:-24,backW:-87,backH:{M:84,K:116,C:167,D:199},nominals:[300,350,400,450,500,550],depthAdd:3,mat:16,hwKey:'drawerKit'},
  gtv_modernbox_pro:{name:'GTV Modern Box PRO',box:'metal',bottomW:-75,bottomL:-24,backW:-87,backH:{84:84,135:135,167:167,199:199},nominals:[300,350,400,450,500,550],depthAdd:3,mat:16,hwKey:'drawerKit'},
  legrabox:{name:'Blum LEGRABOX',box:'metal',unsupported:'довжина дна = фактична довжина профілю − 10 мм (за каталогом) — рушій її не знає; розрахуйте в конфігураторі Blum'},
  quadro_v6:{name:'Hettich Quadro V6 (приховані)',box:'ldsp',unsupported:'боки короба не товщі 16 мм, внутрішня ширина = ICW − 42 мм — з ЛДСП 18 мм не поєднується'}
};
const OPEN_ADD=30; // мінімальний проріз = висота задньої стінки + 30 мм (GTV Modern Box PRO: 84→110, 135→165, 167→197, 199→229)
function nominal(sys,D){let n=0;for(const x of sys.nominals)if(x+sys.depthAdd<=D)n=x;return n}
function pickBackH(sys,space){let best=null;for(const [k,h] of Object.entries(sys.backH))if(h+OPEN_ADD<=space&&(!best||h>best.h))best={k,h};return best}

// --- Ручки -----------------------------------------------------------------
// Розташування — налаштування дизайну (config.handles), не інженерні норми; перевірка лише стежить, щоб отвори були у фасаді.
const HANDLE_TYPES={
  bar:{name:'Скоба / рейлінгова ручка',holes:2,through:true},
  knob:{name:'Кнопка',holes:1,through:true},
  edge:{name:'Торцева накладна ручка (кріпиться з тилу)',holes:0,through:false},
  cup:{name:'Ручка-ракушка',holes:2,through:true},
  gola:{name:'Профіль Gola (без ручок)',holes:0,through:false,handleless:true,note:'виїмки/пази корпусу під профіль Gola рушій не генерує — погодьте конструкцію й порізку'},
  milled:{name:'Фрезерована ручка у фасаді',holes:0,through:false,handleless:true,note:'фрезерування фасаду рушій не генерує — замовте окремо'},
  push:{name:'Push-to-open (без ручок)',holes:0,through:false,handleless:true}
};
const HDEF={type:'bar',cc:160,ccDrawer:null,hole:5,inset:35,topOffset:60,tallY:1050,doorOrient:'v',edgeMin:20};
// kind: 'base'|'wall'|'tall_lo'|'tall_up'|'drawer'|'lift'; side: петлі зліва 'L' / справа 'R'; y0 — висота низу фасаду від підлоги
function handleHoles(cfg,kind,w,h,side,y0){
  const H=Object.assign({},HDEF,cfg||{}), T=HANDLE_TYPES[H.type];
  if(!T)return {err:`невідомий тип ручки «${H.type}»`,holes:[]};
  if(!T.holes)return {holes:[],type:H.type};
  const cc=(kind==='drawer'||kind==='lift')?(H.ccDrawer||H.cc):H.cc;
  const pts=[];
  if(kind==='drawer'||kind==='lift'){
    const u=kind==='lift'?H.topOffset:Math.round(h/2), cx=w/2;
    if(T.holes===1)pts.push([u,cx]);else pts.push([u,cx-cc/2],[u,cx+cc/2]);
  }else{
    const v=side==='L'?w-H.inset:H.inset;
    let uc;
    if(kind==='base'||kind==='tall_lo')uc=h-H.topOffset-(T.holes>1?cc/2:0);
    else if(kind==='wall')uc=H.topOffset+(T.holes>1?cc/2:0);
    else{const half=T.holes>1&&H.doorOrient!=='h'?cc/2:0;uc=Math.max(H.topOffset+half,Math.min(h-H.topOffset-half,H.tallY-y0))}
    if(T.holes===1)pts.push([uc,v]);else if(H.doorOrient==='h')pts.push([uc,v-(side==='L'?cc:0)],[uc,v+(side==='L'?0:cc)]);else pts.push([uc-cc/2,v],[uc+cc/2,v]);
  }
  const out=pts.some(p=>p[0]<H.edgeMin||p[0]>h-H.edgeMin||p[1]<H.edgeMin||p[1]>w-H.edgeMin);
  return {err:out?`ручка ${H.type} з міжцентровою ${cc} мм не вміщається у фасад ${Math.round(w)}×${Math.round(h)} мм — оберіть меншу`:null,holes:pts.map(p=>['handle',Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]),type:H.type,cc,d:H.hole};
}
module.exports={DRAWER_SYS,OPEN_ADD,nominal,pickBackH,HANDLE_TYPES,HDEF,handleHoles};

},
'./shafa-engine.js':function(module,exports,require,window){// Рушій розрахунку шафи. Згенеровано з конфігуратора — та сама логіка, ті самі цифри.
'use strict';
const T=18, PL=80, XT=require('./extras.js'), WL=require('./walls.js');
let SW=2800, SH=2070, TRIM=10;
let KERF=4;
const DECORS=[
  {id:'white',name:'Білий',c:'#f2f0eb',grain:false},
  {id:'cash',name:'Кашемір',c:'#cbbfb0',grain:false},
  {id:'graph',name:'Графіт',c:'#4b4a48',grain:false},
  {id:'olive',name:'Оливковий',c:'#7a7c58',grain:false},
  {id:'oak',name:'Дуб світлий',c:'#ccb08c',grain:true},
  {id:'walnut',name:'Горіх',c:'#8a6a4f',grain:true}];
const HW={hinge:[60,150,320],slide:[180,330,600],push:[120,260,700],handle:[60,150,400],hingeHalf:[80,190,380],rail:[150,220,450],holder:[20,40,90],leg:[30,45,90],legPlate:[45.18,45.18,45.18],rekord:[126.24,126.24,126.24],pc20:[32.58,32.58,32.58],pc20s:[18.9,18.9,18.9], /* кліпса цоколя PC20 і гвинт-тримач, Italiana Ferramenta: ВіЯр 32,58 і 18,90 ₴/шт (сторінки товарів, 25.12.2026) */pin:[2,4,8],tie:[8,12,20],iron:[5800,7200,7200],hingeInset:[90,200,380],hingeAlu:[180,250,380],glassFront:[4500,6000,8500],glassShelf:[350,420,520],railPull:[250,420,900],pullShoes:[2600,3200,4200],pullTrousers:[950,950,1900],pullBasket:[2723,2723,3500],lift:[1187,1776,3500],mill:[60,80,100],conf:[1.3,1.3,1.3],cap:[.5,.5,.5],misc:[250,300,400]};
const TIERS={
  b:{name:'Бюджет',lvl:'0',pC:3000,pF:3000,sEdge:61.98,open:'handle',board:'Kronospan / Swiss Krono 18 мм',edge:'ПВХ 2 мм, звичайний клей',joint:'конфірмати з заглушками',slides:'кулькові телескопічні 45 мм (короб = внутр. ширина − 25 мм)',hinge:'GTV / Muller з доводчиком',back:'ДВП 3 мм на цвяхах'},
  m:{name:'Середній',lvl:'1',pC:3300,pF:3300,sEdge:69,open:'push',board:'Kronospan / Swiss Krono 18 мм',edge:'ПВХ 2 мм на ПУР-клеї',joint:'конфірмати із заглушками в тон (рафікси на видимих полицях — опція, присадку під них цей розрахунок не генерує)',slides:'кулькові повного висуву 45 мм з доводчиком (короб = внутр. ширина − 25 мм)',hinge:'Hettich / GTV без пружини + push-to-open',back:'HDF 3 мм у паз'},
  p:{name:'Преміум',lvl:'2',pC:5000,pF:5300,sEdge:87,open:'push',board:'Egger 18 мм',edge:'лазерна крайка, без видимого шва',joint:'конфірмати із заглушками в тон (мініфікси/рафікси — опція, присадку під них цей розрахунок не генерує)',slides:'кулькові повного висуву 45 мм з доводчиком або push (Tandembox / Movento / Quadro потребують іншої геометрії короба — рушій її не генерує)',hinge:'Blum CLIP top без пружини + TIP-ON (довга версія)',back:'HDF 3 мм у паз'}};
const mm=n=>(Math.round(n*10)/10).toString().replace('.',',');
const fm=n=>Math.round(n).toLocaleString('uk-UA');
let cfg={}, stock=[];
// Розсувні двері (doors:'2'): нижньоопорна система з алюмінієвою рамкою всередині корпусу.
// Формули — лише з таблиці обраної системи: w=(W0+ov·(n−1)−2·h1)/n, h=H0−dH; наповнення w−fw, h−fh.
// versal_*: https://cdn.mdm-complect.ru/img_catalog/cupe/versal/raschet-Versal.pdf
// starke (Віяр): формул у відкритому доступі не знайдено — розміри рахує ViyarPro; до внесення sliding.calc тут лише орієнтир.
const SLIDE={
  versal_0621:{name:'Версаль Алюм, асиметрична ручка 0621',ov:26,dH:40,fw:37,fh:60,gw:40,gh:64,pw:50,track:2},
  versal_0606:{name:'Версаль Алюм, симетрична ручка 0606',ov:32,dH:40,fw:49,fh:60,gw:52,gh:64,pw:62,track:2},
  // Starke: коефіцієнти відновлено з контрольних розрахунків калькулятора https://vestrum.ua/system-wardrobe (21.12.2026,
  // проріз 1800×2400, 2–5 дверей, ЛДСП 10 мм і дзеркало): w=(W0+ov·(n−1))/n, h=H0−42, ЛДСП h−70, скло на 3 мм менше.
  ...Object.fromEntries([['lux','Люкс',26,36,19],['prestige','Престиж',40,42,19],['slim','Slim',33,25,10],['slim_line','Slim Line',33,25,10],['quadro','Квадро',50,65,10],['combi','Комбі',39,45,10],['combi_line','Combi Line',34,38,10]]
    .map(([k,nm,ov,fw,X])=>['starke_'+k,{name:'Starke '+nm,ov,dH:42,fw,fh:70,gw:fw+3,gh:73,pw:fw,track:0,brush:0,X,maxDist:700}]))};
SLIDE.starke=SLIDE.starke_lux;
// Каталог петель: ціни сторінок 21.12.2026 (viyar.ua, epicentrk.ua) або проєкту 1740 від 16.12.2026. h — напівнакладна; null — ціну не знайдено.
// spring:false — для push-to-open; soft — вбудований доводчик.
// art — артикули Hettich (нікель) за назвами довідника viyar.ua 23.12.2026 (розділ https://viyar.ua/ua/uzh/catalog/petli_i_aksessuary/): Sensys 8675 без пружини,
// 8645i з дотягом, 8657i 165° (вкладної 8657i у ВіЯра немає). Варіант (overlay / half overlay / inset) звірено з паспортами https://shop.hettich.com/de_EN/p/<артикул> 24.12.2026.
// За артикулом програма бере паспорт з eShop Hettich і передає монтажні розміри в config.fitData.
const HINGES={
  muller_slide:{name:'Muller Slide-On 110°',full:20.10,h:null,angle:110,soft:false,spring:false,lvl:'економ',use:'з push-to-open; знімається викруткою'},
  muller_clip:{name:'Muller Profi Line Clip-On 110°',full:null,h:38.04,angle:110,soft:false,spring:true,lvl:'економ',use:'з ручкою, без доводчика; швидке клацання'},
  muller_soft:{name:'Muller Profi Line 3D SoftPlus 105°',full:null,h:83.04,angle:105,soft:true,spring:true,lvl:'середній',use:'з ручкою, тихе закривання, регулювання у 3 площинах'},
  sensys_push:{art:{full:'9071313',h:'9073663',inset:'9073664'},name:'Hettich Sensys без пружини 110°',full:65.04,h:144.48,angle:110,soft:false,spring:false,lvl:'середній',use:'з push-to-open'},
  sensys_soft:{art:{full:'9071205',h:'9071206',inset:'9071207'},name:'Hettich Sensys 8645i 110°',full:162.96,h:162.06,angle:110,soft:true,spring:true,lvl:'преміум',use:'з ручкою, тихе закривання'},
  sensys_165:{art:{full:'9099540',h:'9099550'},name:'Hettich Sensys 8657i 165°',full:318.66,h:null,angle:165,soft:true,spring:true,lvl:'преміум',use:'широке відкривання: внутрішні шухляди, кут'},
  blum_soft:{name:'Blum CLIP top BLUMOTION 110° (71B3550 / 71B3650)',full:172.20,h:234.30,angle:110,soft:true,spring:true,lvl:'преміум',use:'з ручкою, тихе закривання'}};
// Накладні верхньоопорні двері (doors:'3') перед корпусом. Формули — таблиці Віяра:
// glatt: files.viyar.ua/file/instrukcii/starke/raschet-rs-glatt.xlsx; topline_l: .../hettich/tl_l.proschet.dlya_2_i_3_dvernogo_shkafa.xlsx
// Числа: D — глибина з дверима, td — товщина дверей, t — боковина, A — накладання дверей на боковину (TopLine), EB — монтажний розмір.
// dm — кг/м³ ЛДСП з тих самих таблиць; stop — на скільки двері не доходять до повного суміщення.
const ebOf=td=>td<=17?28:td<=20?31:td<=23?34:td<=26?37:52;
const TOPRUN={
  glatt:{name:'Starke Glatt',wMin:700,wMax:1500,hMax:2700,kgMax:80,tdMin:16,tdMax:46,rise:70,ceil:90,doorUp:60,
    geo:(D,td)=>({side:D-2*td-16,big:td+8,rf:1,rb:1,gap:8,step:td+8}), w:(W,t,A,n)=>W/n+10, A:t=>t, stop:()=>35, track:L=>L-1,
    price:'viyar.ua, Київ, 20.12.2026',
    items:(n,L,dr)=>[[`Комплект Starke Glatt на ${n} двері (арт. ${n===2?33288:33287})`,1,n===2?6197.70:7360.98,'kit'],['Напрямна верхня Glatt 5,2 м (арт. 37355)',1,2605.20,'top'],['Напрямна нижня Glatt 5,2 м (арт. 37356)',1,3452.59,'bottom'],['Вирівнювач дверей Starke 2,7 м',2*n,434.76,'straight'],...(n===3?[['Доводчик середніх дверей (арт. 33290)',1,1275.96,'midclose']]:[])]},
  topline_l:{name:'Hettich TopLine L',wMin:550,wMax:1500,hMax:2600,kgMax:50,tdMin:10,tdMax:41,rise:0,ceil:30,doorUp:0,
    geo:(D,td)=>({side:D-td-ebOf(td)-6,big:ebOf(td),rf:18.5,rb:2,gap:6,step:ebOf(td)}), w:(W,t,A,n)=>Math.ceil((W-2*t+2*A)/n+(n===2?15:20)), A:()=>16, stop:n=>n===2?68:45, track:L=>L-2,
    price:'prom.ua, 18.12.2026',
    items:(n,L,front)=>[[`Комплект TopLine L на ${n} двері${n===2?(front==='left'?', передні ліві (9242711)':', передні праві (9242712)'):' (9242713)'}`,1,n===2?(front==='left'?4798.63:4518):6152,'kit'],[`Комплект профілів TopLine L ${L<=2300?'2,3 м (9277164)':'4 м (9277167)'}`,1,L<=2300?4396:7403,'top'],[`Доводчики Silent System на зачинення, ${n} двері`,1,n===2?2886:5381,'close']]}};
const SZONE=100; // мм глибини під двері й напрямні (viyar.ua, стаття про системи Starke)
const SPR={trackTop:[260,320,420],trackBottom:[200,250,330],handle:[190,240,320],horizTop:[110,140,190],horizBottom:[150,190,250],rollers:[180,182,350],brush:[12,15,20],stopper:[40,50,70],mirror:[900,1100,1400]};
const tracksOf=n=>n===2?[1,1]:n===3?[2,1]:n===4?[2,2]:[Math.ceil(n/2),Math.floor(n/2)];
// запас, мм, з яким можна повністю відкрити проміжок [a,b]: двері кожної колії розходяться вліво й управо. Від'ємний — перекрито.
function windowSlack(a,b,W0,w,n,e){ // e — щілина під шлегель біля боковин: двері далі не йдуть
  return Math.min(...tracksOf(n).map(q=>{let best=-1e9;for(let l=0;l<=q;l++)best=Math.max(best,Math.min(l?a-e-l*w:1e9,q-l?W0-e-b-(q-l)*w:1e9));return best}));
}
// Поділ на корпуси (модулі): на межі двох корпусів замість перегородки стоять дві стінки по 18 мм.
// Повертає {cnt:[секцій у кожному корпусі], S, err}. Без потреби (дах/дно влазять у лист) корпус один.
function splitModules(c,n,W,use){
  const Sof=M=>(W-(n+M)*T)/n, spread=M=>Array.from({length:M},(_,j)=>Math.floor(n/M)+(j<n%M?1:0));
  const deck=(q,S)=>q*S+(q-1)*T;
  if(c.modules!=null){
    const a=Array.isArray(c.modules)?c.modules.map(Number):null;
    if(!a||!a.length||a.some(x=>!Number.isInteger(x)||x<1)||a.reduce((p,x)=>p+x,0)!==n)return {cnt:[n],S:Sof(1),err:`config.modules має бути списком кількостей секцій у корпусах із сумою ${n}, наприклад [${spread(Math.min(2,n)).join(', ')}].`};
    return {cnt:a,S:Sof(a.length)};
  }
  for(let M=1;M<=n;M++){const cnt=spread(M),S=Sof(M);if(deck(cnt[0],S)<=use)return {cnt,S}}
  return {cnt:spread(n),S:Sof(n),err:`Навіть поділ на ${n} корпусів не вкладає дах і дно в лист (${use} мм): додайте секції.`};
}
// Стики довгої смуги [x0,x1]: лише в дозволених точках. Мінімум частин, кожна ≤ use; спершу стики на межі корпусів, далі — найрівніший поділ.
function splitRun(x0,x1,cands,seams,use){
  if(x1-x0<=use&&!seams.length)return [];
  const seg=js=>{const p=[x0,...js,x1];return p.slice(1).map((v,i)=>v-p[i])}, ok=js=>seg(js).every(l=>l<=use+1e-6);
  if(ok(seams))return seams.slice();
  const rest=cands.filter(x=>!seams.includes(x));let best=null;
  const rec=(i,cur)=>{
    if(best&&cur.length>best.js.length-seams.length)return;
    const js=[...seams,...cur].sort((a,b)=>a-b);
    if(ok(js)){const mx=Math.max(...seg(js));if(!best||js.length<best.js.length||mx<best.mx-1e-6)best={js,mx};return}
    for(let j=i;j<rest.length;j++)rec(j+1,[...cur,rest[j]]);
  };
  rec(0,[]);
  return best?best.js:null;
}
const ceilOf=c=>{const q=c.sliding||{}, k=TOPRUN[q.system||'glatt']||TOPRUN.glatt;return Math.max(k===TOPRUN.glatt?k.ceil:0,q.ceilingGap!=null?+q.ceilingGap:k.ceil)};
function build(c){
  const n=+c.nS, warn=[];
  const KT0=c.doors==='3', F=!KT0&&c.top!=='free'&&c.topF>0?c.topF:0, SF=KT0||c.base==='sides'||c.base==='rekord', REK=c.base==='rekord'&&!KT0;
  // REKORD Tech H100 (Italiana Ferramenta, лист Rekord Tech): Ø12 у нижньому торці боковини глибиною 110; ключ S4 через Ø8 на висоті 100 зсередини;
  // за 25 мм від переднього й заднього краю (налаштування кондуктора 25; 50 зайняте конфірматами дна)
  const RK={key:100,dia:12,depth:110,v:25};
  const SFL=c.sideFill||{}, FREE=c.top==='free'&&!KT0, GB=+c.backGap||0, INSET=c.doors==='1'&&c.doorPos==='inset', INS=(INSET?20:0)+(c.led&&c.led.preset==='partitions'?20:0); // INS — додатковий відступ полиць углиб
  const W=c.nW-10-(+SFL.l||0)-(+SFL.r||0), H=(FREE?(+c.cabH||2200):c.nH-(KT0?ceilOf(c):F||10))-PL, KP=c.doors==='2', KTS=c.doors==='3'?TOPRUN[(c.sliding||{}).system||'glatt']||TOPRUN.glatt:null, DT=Math.min(c.nD-10-(+c.backGap||0),c.maxD||650), KG=KTS?KTS.geo(DT,T):null, D=KTS?KG.side:KP?DT:Math.min(c.nD-25-GB+(INSET?20:0),c.maxD||580), OFF=KTS?KG.rf:KP?SZONE:0, PD=D-OFF, RF=KTS?KG.rf:0, RB=KTS?KG.rb:0; // PD — глибина перегородок; у купе вони відступають на зону дверей
  const USE=SW-2*TRIM, sp=splitModules(c,n,W,USE), errs=[];
  if(sp.err)errs.push(sp.err);
  const Hi=H-2*T, S=sp.S, IZ=PL+T, SD=PD-20-INS, OFS=OFF+INS, M=sp.cnt.length;
  // корпуси: a..b — секції, X — лівий край, W — ширина
  const mods=[];{let a=0,X=0;sp.cnt.forEach((q,j)=>{const w=q*S+(q+1)*T;mods.push({j,a,b:a+q-1,n:q,X,W:w});a+=q;X+=w})}
  const modOf=k=>mods.find(q=>k>=q.a&&k<=q.b), mc=(code,q)=>M>1?code+(q.j+1):code, mt=q=>M>1?`, корпус ${q.j+1}`:'';
  const seams=mods.slice(1).map(q=>q.X);
  const KQ=c.sliding||{}, RISE=KTS?KTS.rise:0; let ktN=0, bigSide=null;
  if(KTS){
    if(KQ.system&&!TOPRUN[KQ.system])errs.push(`sliding.system «${KQ.system}» не підходить для накладних дверей: ${Object.keys(TOPRUN).join(', ')}.`);
    if(M>1)errs.push(`Накладні двері ${KTS.name}: дах і дно мають бути суцільні, а ${Math.round(W-2*T)} мм не влазить у лист (${USE} мм). Поставте дві окремі шафи поруч — кожна своїм проєктом.`);
    if(c.topF>0)warn.push(`Фальшпанель зверху (${c.topF} мм) не враховано: над корпусом ходять ролики ${KTS.name}.`);
  }
  const boxes=[], parts=[], anims=[];
  const hw={hingeFull:0,hingeHalf:0,hingeInset:0,hingeAlu:0,glassShelf:0,railPull:0,pullShoes:0,pullTrousers:0,pullBasket:0,lift:0,mill:0,push:0,handle:0,slide:0,rail:0,railMM:0,railCuts:[],holder:0,leg:0,legPlate:0,rekord:0,pc20:0,pin:0,conf:0,tie:0,iron:0};
  const sec=Array.from({length:n},()=>({shelves:[],rails:[],dz:null,drw:[],bw:0}));
  const lab=[], SM=c.sidesF?'F':'C';
  const label=(code,name,L,Wd,mat,e,where,extra={})=>lab.push(Object.assign({code,name,L,W:Wd,mat,e,where},extra));
  if(FREE&&PL+H>c.nH-10)errs.push(`Шафа ${PL+H} мм не стане під стелею ${c.nH} мм: зменште cabH.`);
  if(c.top==='free'&&KT0)warn.push('top: "free" для накладних дверей не діє: висоту задає ceilingGap.');
  if(SD<200)errs.push(`Глибина полиць ${Math.round(SD)} мм: замало. Зменште backGap або збільште глибину ніші.`);
  if(c.nD<500)warn.push('Глибина ніші менша за 500 мм: плічка стоятимуть навскіс.');
  if(S>700)warn.push(`Секція ${Math.round(S)} мм: полиці з ЛДСП 18 мм прогинатимуться, додайте секцію.`);
  if(S<300)warn.push('Секції вужчі за 300 мм: зменште кількість секцій.');
  const part=(name,L,Wd,mat,e,qty=1)=>parts.push({name,L,W:Wd,mat,e,qty});
  const box=(name,x,y,z,w,h,d,mat,grp,code)=>{const b={name,x,y,z,w,h,d,mat,grp,code};boxes.push(b);return b};
  const sx=k=>{const q=modOf(Math.min(k,n-1));return q.X+T+(k-q.a)*(S+T)};
  const isP=k=>k>0&&k<n&&!mods.some(q=>q.a===k); // чи є між секціями k і k+1 перегородка (а не стик корпусів)
  // накладні двері: ширина, кількість, проміжки, які відкриваються повністю
  const kA=KTS?(KQ.overlay!=null&&KTS===TOPRUN.topline_l?+KQ.overlay:KTS.A(T)):0, kx=T-kA, kH=KTS?H+(KTS===TOPRUN.glatt?90:30):0;
  const kWin=(n2,w)=>{const s=KTS.stop(n2), W2=W;return n2===2?[[T,W2-kx-w-s],[kx+w+s,W2-T]]:[[T,W2/2-w/2-s],[kx+w+s,W2-kx-w-s],[W2/2+w/2+s,W2-T]]};
  const kFit=(k,n2,w)=>kWin(n2,w).some(z=>sx(k)>=z[0]-.05&&sx(k)+S<=z[1]+.05), kKg=w=>w*kH*T/1e9*671;
  if(KTS){
    const zs=[];for(let k=0;k<n;k++)if(['drawers','iron'].includes(c.secs[k]))zs.push(k);
    const sc=n2=>{const w=KTS.w(W,T,kA,n2);return (w>KTS.wMax||w<KTS.wMin?1e4:0)+(kKg(w)>KTS.kgMax?1e4:0)+zs.filter(k=>!kFit(k,n2,w)).length*1e3+(kH/w>3?50:0)+n2};
    ktN=KQ.n!=null?+KQ.n:sc(2)<=sc(3)?2:3;
    if(ktN!==2&&ktN!==3){errs.push('Накладних дверей може бути 2 або 3.');ktN=2}
    bigSide=ktN===2?(KQ.front==='left'?'left':'right'):null;
  }
  // корпус
  const GAP=10, sY=SF?GAP:PL, sH=SF?H+PL-GAP+RISE:H;
  const wSide=SF?', до підлоги (10 мм над підлогою для вирівнювання опорами)':'';
  // крайні стінки — у декорі боковин (до підлоги, якщо base='sides'); стінки на стику корпусів приховані: декор корпусу, на ніжках, щоб цоколь ішов суцільно
  const sideDefs=[];
  for(const q of mods){
    const sd=(l,x)=>{const outer=l?q.j===0:q.j===M-1, y=outer?sY:PL, h=outer?sH:H, mat=outer?SM:'C';
      const nm=l?'Боковина ліва':'Боковина права', wh=(l?'ліва стінка':'права стінка')+(M>1?` корпусу ${q.j+1}`:'')+(outer?wSide:', на стику корпусів');
      sideDefs.push({l,q,x,y,h,mat,outer,nm,wh,ex:bigSide===(l?'left':'right')?KG.big:0,code:mc(l?'БЛ':'БП',q)})};
    sd(true,q.X);sd(false,q.X+q.W-T);
  }
  for(const d of sideDefs)box(d.nm,d.x,d.y,-D,T,d.h,D+d.ex,d.mat,0,d.code);
  part('Боковина',sH,D,SM,[2,0,0,0],bigSide?1:2);if(bigSide)part('Боковина велика (біля передніх дверей)',sH,D+KG.big,SM,[2,0,0,0]);
  if(M>1)part('Боковина на стику корпусів',H,D,'C',[2,0,0,0],2*(M-1));
  for(const d of sideDefs)label(d.code,d.nm+mt(d.q),d.h,D+d.ex,d.mat,[2,0,0,0],d.wh+(d.ex?`, глибша за другу на ${mm(d.ex)} мм`:''));
  for(const q of mods){label(mc('ДХ',q),'Дах'+mt(q),q.W-2*T,D-RF,'C',[2,0,0,0],'верх корпусу'+(M>1?' '+(q.j+1):''));label(mc('ДН',q),'Дно'+mt(q),q.W-2*T,D-RB,'C',[2,0,0,0],'низ корпусу'+(M>1?' '+(q.j+1):''))}
  for(let k=1;k<n;k++)if(isP(k))label('ПР'+k,'Перегородка '+k,Hi,PD,'C',[2,0,0,0],`між секціями ${k} і ${k+1}`);
  // задня стінка: кожен корпус окремо, стики — на перегородках
  const backs=[], backK=mods.map(q=>Math.ceil(q.W/(SH-2*TRIM-10)));
  mods.forEach((q,mi)=>{
    const k=backK[mi], cuts=[0];
    for(let j=1;j<k;j++){const tgt=j*q.W/k;let best=tgt;let dmin=1e9;for(let z=q.a+1;z<=q.b;z++){const cx=sx(z)-T/2-q.X;if(Math.abs(cx-tgt)<dmin){dmin=Math.abs(cx-tgt);best=cx}}cuts.push(best)}
    cuts.push(q.W);
    for(let j=0;j<k;j++)backs.push({q,j,k,x:q.X+cuts[j],w:cuts[j+1]-cuts[j]});
    if(k>1)warn.push(`Задня стінка ${Math.round(q.W)} мм${mt(q)} ширша за лист ДВП: поділено на ${k} частини зі стиком на перегородці${q.n>1?'':' (перегородок немає — стик на рейці)'}.`);
  });
  backs.forEach((z,i)=>{z.code=backs.length>1?'ЗС'+(i+1):'ЗС';label(z.code,'Задня стінка ДВП'+(backs.length>1?' '+(i+1):''),H,z.w,'H',[0,0,0,0],'тил корпусу'+(M>1?' '+(z.q.j+1):'')+(z.k>1?`, частина ${z.j+1} з ${z.k}`:''),{mod:z.q.j})});
  // цоколь: від боковини до боковини або на всю ширину; стик — лише над опорою (межа корпусів або перегородка), з двох боків стику по ніжці
  const supp=[];for(let k=1;k<n;k++)supp.push(isP(k)?sx(k)-T/2:modOf(k).X);
  const px0=SF?T:0, px1=SF?W-T:W;
  let pj=splitRun(px0,px1,supp,seams,USE);
  if(!pj){errs.push(`Цоколь ${Math.round(px1-px0)} мм не ділиться на частини до ${USE} мм зі стиком над опорою: додайте секцію.`);pj=[]}
  const pp=[px0,...pj,px1], JE=[1,1]; // торці на стику — крайка 0,5 мм, щоб не кришились і не набухали
  const strips=(p,h,mat,e0,code,nm,wh)=>p.slice(1).map((x1,i)=>{const L=x1-p[i], many=p.length>2, e=[e0,0,i>0?JE[0]:0,i<p.length-2?JE[1]:0];
    const o={code:many?code+(i+1):code,x:p[i],L};label(o.code,nm+(many?` ${i+1}`:''),L,h,mat,e,wh+(many?`, частина ${i+1} з ${p.length-1}`:''));part(nm+(many?` ${i+1}`:''),L,h,mat,e);return o});
  for(const q of mods){box('Дно',q.X+T,PL,-D,q.W-2*T,T,D-RB,'C',0,mc('ДН',q));box('Дах',q.X+T,PL+H-T,-D,q.W-2*T,T,D-RF,'C',0,mc('ДХ',q));if(RF===RB)part('Дах / дно'+mt(q),q.W-2*T,D-RF,'C',[2,0,0,0],2);else{part('Дах / дно: дах',q.W-2*T,D-RF,'C',[2,0,0,0]);part('Дах / дно: дно',q.W-2*T,D-RB,'C',[2,0,0,0])}}
  if(RISE){label('ЦВ','Царга верхня',W-2*T,RISE,'C',[2,0,0,0],'на даху, за напрямною');part('Царга верхня',W-2*T,RISE,'C',[2,0,0,0]);box('Царга верхня',T,PL+H,-RF-112-T,W-2*T,RISE,T,'C',0,'ЦВ')}
  let np=0;for(let k=1;k<n;k++)if(isP(k)){np++;box('Перегородка',sx(k)-T,IZ,-D,T,Hi,PD,'C',0,'ПР'+k)}
  if(np)part('Перегородка',Hi,PD,'C',[2,0,0,0],np);
  backs.forEach((z,i)=>{box('Задня стінка',z.x,PL,-D-3,z.w,H,3,'H',0,z.code);part(z.k>1||M>1?`Задня стінка ДВП ${i+1}`:'Задня стінка ДВП',H,z.w,'H',[0,0,0,0])});
  const plinth=strips(pp,PL,'C',0,'ЦК','Цоколь',SF?'між боковинами, за фасадами':'спереду внизу');
  const PZ=KTS?-(RB+52)-T:-58; // під дном спереду 50 мм займає нижня напрямна
  for(const z of plinth)box('Цоколь',z.x,0,PZ,z.L,PL,T,'C',0,z.code);
  // ніжки: по 2 під кожною стінкою; якщо стик цоколя на перегородці — спереду дві ніжки замість однієї, по одній на кожен кінець
  let legN=0, legFront=0; const LG=78;
  for(const q of mods)for(let k=0;k<=q.n;k++){
    const oL=SF&&q.j===0, oR=SF&&q.j===M-1, cx=q.X+T/2+k*(S+T);
    const x=k===0?q.X+(oL?T+20:30):k===q.n?q.X+q.W-(oR?T+60:70):sx(q.a+k)-T/2-20;
    if(REK&&((k===0&&oL)||(k===q.n&&oR))){hw.rekord+=2;continue} // біля боковини до підлоги — торцеві REKORD замість AXILO
    const fr=k>0&&k<q.n&&pj.some(v=>Math.abs(v-cx)<1)?[cx-70,cx+30]:[x];
    // опора Ø78 (п'ята AXILO 78 за кресленням Hafele, с. 11-45): осі там, де були, передня — впритул за цоколем
    for(const f of fr){box('Ніжка',f-19,0,PZ-LG,LG,PL,LG,'M',0,mc('НЖ',q));legN++;legFront++}
    box('Ніжка',x-19,0,-D+31,LG,PL,LG,'M',0,mc('НЖ',q));legN++;
  }
  // верхня фальшпанель: стик по зазору між фасадами (він завжди в межах товщини перегородки), за стиком — планка
  let fan=[], fplank=null;
  if(F){
    const gaps=[];for(const q of mods)for(let i=0;i<q.n;i++)if(q.a+i>0)gaps.push(q.X+i*q.W/q.n);
    let fj=splitRun(0,W,gaps,seams,USE);
    if(!fj){errs.push(`Фальшпанель ${Math.round(W)} мм не ділиться на частини до ${USE} мм зі стиком над перегородкою: додайте секцію.`);fj=[]}
    fan=strips([0,...fj,W],F+30,'F',2,'ФВ','Фальшпанель верхня',''+(KP?'над корпусом, урівень з ним, до стелі':'над фасадами до стелі')+'; +30 мм на підгонку під стелю');
    fan.forEach((z,i)=>{const a=i?0:1.5, b=i<fan.length-1?0:1.5;box('Фальшпанель',z.x+a,PL+H+2,KP?-T:1,z.L-a-b,F-5,T,'F',0,z.code)});
    if(fj.length){
      const ph=Math.min(100,F-20);
      if(ph<30)errs.push(`Фальшпанель ${F} мм занизька для планки на стику (потрібно ≥ 50 мм): збільште topF.`);
      else{fplank={L:200,W:ph};part('Планка стику фальшпанелі',200,ph,'C',[0,0,0,0],fj.length);
        fj.forEach((x,i)=>{const cd='ПЛ'+(i+1);label(cd,`Планка стику фальшпанелі ${i+1}`,200,ph,'C',[0,0,0,0],`за стиком ${fan[i].code} і ${fan[i+1].code}, зсередини`);box('Планка стику',x-100,PL+H+4,KP?-2*T:1-T,200,ph,T,'C',0,cd)})}
    }
  }
  if(M>1)warn.push(`Шафу ${Math.round(W)} мм поділено на ${M} корпуси по ${sp.cnt.join(' + ')} секц.${c.modules!=null?' (задано в config.modules)':`: дах і дно одним шматком не влазять у лист (${USE} мм)`}; на стику дві стінки по 18 мм і стяжки.`);
  if(pj.length||fan.length>1)warn.push(`Видимі стики: ${[pj.length?`цоколь — ${pj.length}`:'',fan.length>1?`фальшпанель — ${fan.length-1}`:''].filter(Boolean).join(', ')}. Покажіть їх замовнику до порізки.`);
  if(REK&&plinth.length){hw.pc20+=sideDefs.filter(d=>d.y<PL).length; // кінець цоколя біля кожної боковини до підлоги — кліпса PC20 на гвинті-тримачі в боковині
    warn.push('Цоколь на торцевих опорах REKORD: кінці біля боковин тримають кліпси PC20 на гвинтах-тримачах (Italiana Ferramenta). Креслення PC20 не знайдено — місце гвинта-тримача на внутрішньому боці боковини розмітьте на місці за кліпсою, у присадці його немає.')}
  if(REK)for(const d of sideDefs)if(d.y<PL&&d.y+RK.key-4<=IZ)errs.push(`${d.nm}: отвір під ключ REKORD на ${d.y+RK.key} мм від підлоги закритий дном (верх дна ${IZ} мм) — опору не відрегулювати.`);
  hw.leg+=legN; hw.legPlate+=legN; // опора AXILO 78 (637.76.352) — лише п'ята зі штоком, ставиться в монтажну пластину 637.76.333: каталог Hafele, с. 11-45
  const antY=Hi>1700?Hi-450-T:Hi;
  let fixedSh=0, adjSh=0;const glassShelves=[], glassDoors=[], fillers=[];
  const SN={А:'Антресоль',В:'Полиця під взуття',Ш:'Полиця над шухлядами',Н:'Полиця над вішанням',К:'Полиця над висувним блоком',П:'Знімна полиця',Г:'Полиця під прасувальну дошку',Д:'Полиця над прасувальною дошкою',Ж:'Полиця нерухома'};
  const shelf=(k,h,fixed,suf)=>{box('Полиця',sx(k),IZ+h,-OFS-10-SD,S,T,SD,'C',0,`С${k+1}-${suf}`);fixed?fixedSh++:adjSh++;sec[k].shelves.push({y:IZ+h,fixed});label(`С${k+1}-${suf}`,SN[suf[0]],S,SD,'C',[2,0,0,0],`секція ${k+1}, ${Math.round(h)} мм від дна`,{sec:k,fixed})};
  const pullRail=c.rail==='pullout';
  const rail=(k,top)=>{if(pullRail){box('Штанга',sx(k)+S/2-12,IZ+top-60,-OFS-10-SD+20,25,25,SD-40,'M',0,`С${k+1}-ШТ`);hw.railPull++;(sec[k].valet=sec[k].valet||[]).push(IZ+top-60);return}box('Штанга',sx(k),IZ+top-60,-OFF-PD/2-12,S,25,25,'M',0,`С${k+1}-ШТ`);hw.rail++;hw.railMM+=S;hw.railCuts.push(Math.floor(S-2));hw.holder+=2;sec[k].rails.push(IZ+top-60)};
  for(let k=0;k<n;k++){
    const t=c.secs[k]||'long', cu=t==='custom'?Object.assign({shelves:[],rails:[],drawers:null},(c.custom||{})[k]):null, dq=t==='drawers'?{z:280+T,n:2}:cu&&cu.drawers&&cu.drawers.n>0?cu.drawers:null;
    if(!cu){if(antY<Hi&&t!=='lift')shelf(k,antY,true,'А');
    shelf(k,280,true,'В')}
    else{ // власне наповнення: висоти від дна секції, мм
      let a=0,b=0;const zone=dq?[dq.z,dq.z+dq.n*337+8+T]:null, lv=[...cu.shelves].sort((x,y)=>x.h-y.h);
      for(const q of lv){if(q.h<20||q.h>Hi-T-20){errs.push(`Секція ${k+1}: полиця на ${Math.round(q.h)} мм поза корпусом.`);continue}
        if(zone&&q.h+T>zone[0]+.5&&q.h<zone[1]-.5)errs.push(`Секція ${k+1}: полиця на ${Math.round(q.h)} мм потрапляє в шухляди.`);
        q.fixed?shelf(k,q.h,true,'Ж'+(++a)):shelf(k,q.h,false,'П'+(++b))}
      lv.forEach((q,i)=>{if(i&&q.h-lv[i-1].h<T+60)errs.push(`Секція ${k+1}: між полицями на ${Math.round(lv[i-1].h)} і ${Math.round(q.h)} мм менше 60 мм.`)});
      for(const y of cu.rails){if(y>Hi-40||y<300)errs.push(`Секція ${k+1}: штанга на ${Math.round(y)} мм поза межами.`);rail(k,y+60)}
      if(Hi>1700&&!lv.some(q=>q.fixed))warn.push(`Секція ${k+1}: немає жодної нерухомої полиці, корпус менш жорсткий.`);
    }
    if(t==='long'){rail(k,antY)}
    else if(dq){
      const zLo=dq.z, zHi=zLo+dq.n*337+8;if(zHi+T>Hi)errs.push(`Секція ${k+1}: шухляди не вміщаються по висоті.`);
      if(!cu&&antY-zHi-T<700)warn.push(`Секція ${k+1}: замало висоти над шухлядами.`);
      shelf(k,zHi,true,'Ш');if(!cu)rail(k,antY);
      label(`С${k+1}-ПСЛ`,'Проставка ліва',zHi-zLo,SD,'C',[2,0,0,0],`секція ${k+1}, біля лівої стінки`,{sec:k});label(`С${k+1}-ПСП`,'Проставка права',zHi-zLo,SD,'C',[2,0,0,0],`секція ${k+1}, біля правої стінки`,{sec:k});
      [sx(k),sx(k)+S-T].forEach((sx2,ii)=>box('Проставка',sx2,IZ+zLo,-OFS-10-SD,T,zHi-zLo,SD,'C',0,`С${k+1}-`+(ii?'ПСП':'ПСЛ')));
      part('Проставка під шухляди',zHi-zLo,SD,'C',[2,0,0,0],2);
      const fw=S-2*T-4, fh=330, bw=S-2*T-25;
      let NOM=0;for(let x=250;x<=550;x+=50)if(x<=SD-20)NOM=x;
      if(!NOM)warn.push(`Секція ${k+1}: глибина ${SD} мм замала для шухляд (потрібно ≥ 270 мм).`);sec[k].nom=NOM;
      sec[k].dz={lo:IZ+zLo,hi:IZ+zHi};sec[k].bw=bw;
      for(const y of Array.from({length:dq.n},(_,i)=>IZ+zLo+7+i*(fh+7))){
        const g={name:'Шухляда',grp:'drawer',items:[]};
        g.items.push({x:sx(k)+T+2,y,z:-OFS-10-T,w:fw,h:fh,d:T,mat:'C'});
        g.items.push({x:sx(k)+T+12.5,y:y+40,z:-OFS-10-T-NOM,w:T,h:200,d:NOM,mat:'C'});
        g.items.push({x:sx(k)+T+12.5+bw-T,y:y+40,z:-OFS-10-T-NOM,w:T,h:200,d:NOM,mat:'C'});
        g.items.push({x:sx(k)+T+12.5,y:y+37,z:-OFS-10-T-NOM,w:bw,h:3,d:NOM,mat:'H'});
        anims.push({type:'drawer',g});
        hw.slide++;sec[k].drw.push(y);
        const j=sec[k].drw.length, cd=`С${k+1}-Ш${j}`;
        ['-Ф','-Б','-Б','-ДН'].forEach((sfx,ii)=>{g.items[ii].code=cd+sfx});
        label(cd+'-Ф',`Фасад шухляди ${j}`,fw,fh,'C',[2,2,2,2],`секція ${k+1}, шухляда ${j}`,{sec:k});
        label(cd+'-Б',`Бік шухляди ${j} (2 шт)`,NOM,200,'C',[1,0,0,0],`шухляда ${j}`,{sec:k,qty:2});
        label(cd+'-ПЗ',`Перед і зад шухляди ${j} (2 шт)`,bw-2*T,200,'C',[1,0,0,0],`шухляда ${j}`,{sec:k,qty:2});
        label(cd+'-ДН',`Дно шухляди ${j}`,NOM,bw,'H',[0,0,0,0],`шухляда ${j}`,{sec:k});
      }
      part('Фасад шухляди',fw,fh,'C',[2,2,2,2],dq.n);
      part('Шухляда: бік',NOM,200,'C',[1,0,0,0],2*dq.n);
      part('Шухляда: перед / зад',bw-2*T,200,'C',[1,0,0,0],2*dq.n);
      part('Дно шухляди ДВП',NOM,bw,'H',[0,0,0,0],dq.n);
      if(c.open==='handle')hw.handle+=dq.n;
    }
    else if(cu){}
    else if(t==='iron'){
      // Häfele Ironfix 568.60.780: монтажна ширина 520, глибина ≥ 350, висота 125 мм (hafeleshop.com.ua). Дошка ~90 см від підлоги.
      const y=Math.round(900-IZ), z0=y+T, z1=z0+140;
      shelf(k,y,true,'Г');shelf(k,z1,true,'Д');rail(k,antY);
      if(antY-z1-T<700)warn.push(`Секція ${k+1}: над прасувальною дошкою лишається мало висоти для вішання.`);
      if(S<520)errs.push(`Секція ${k+1}: внутрішня ширина ${Math.round(S)} мм, а прасувальній дошці Ironfix треба 520 мм.`);
      if(SD<350)errs.push(`Секція ${k+1}: глибина ${Math.round(SD)} мм, а прасувальній дошці Ironfix треба 350 мм.`);
      const sp=S-2*T>=520, rest=sp?S-2*T-520:S-520;
      if(sp){label(`С${k+1}-ПДЛ`,'Проставка дошки ліва',140,SD,'C',[2,0,0,0],`секція ${k+1}, біля лівої стінки`,{sec:k});label(`С${k+1}-ПДП`,'Проставка дошки права',140,SD,'C',[2,0,0,0],`секція ${k+1}, біля правої стінки`,{sec:k});
        [sx(k),sx(k)+S-T].forEach((q,ii)=>box('Проставка',q,IZ+z0,-OFS-10-SD,T,140,SD,'C',0,`С${k+1}-`+(ii?'ПДП':'ПДЛ')));part('Проставка під прасувальну дошку',140,SD,'C',[2,0,0,0],2)}
      if(rest>2)warn.push(`Секція ${k+1}: до монтажної ширини дошки 520 мм лишається ${mm(rest)} мм — підкладки по ${mm(rest/2)} мм з кожного боку.`);
      box('Прасувальна дошка',sx(k)+(S-300)/2,IZ+z0+5,-OFS-10-350,300,120,350,'M',0,`С${k+1}-ПД`);
      sec[k].dz={lo:IZ+z0,hi:IZ+z1};sec[k].iron={y:IZ+z0,h:140,w:sp?S-2*T:S,spacers:sp,rest};hw.iron++;
    }
    else if(XT.PULLS[t]){
      const p=XT.PULLS[t], z0=280+T, cnt=t==='shoes'?Math.max(1,Math.min(+c.shoeRows||p.n,Math.floor((antY-900-z0)/p.step))):1, zh=t==='shoes'?cnt*p.step+20:p.zone, z1=z0+zh, sp=c.doors==='1'&&S-2*T>=p.wMin, w=sp?S-2*T:S;
      shelf(k,z1,true,'К');rail(k,antY);
      if(antY-z1-T<700)warn.push(`Секція ${k+1}: над висувним блоком лишається ${Math.round(antY-z1-T)} мм — замало для вішання.`);
      if(w<p.wMin||w>p.wMax)errs.push(`Секція ${k+1}: для «${p.short}» треба ширину ${p.wMin}${p.wMax<9999?'–'+p.wMax:' мм і більше'}${p.wMax<9999?' мм':''}, а є ${Math.round(w)} мм.`);
      if(SD<p.dMin)errs.push(`Секція ${k+1}: для «${p.short}» треба глибину ${p.dMin} мм, а є ${Math.round(SD)} мм.`);
      if(c.doors==='1'&&!sp)errs.push(`Секція ${k+1}: за розпашними дверима потрібні проставки по 18 мм, інакше «${p.short}» зачепить двері. Розширте секцію до ${p.wMin+2*T} мм.`);
      if(sp){label(`С${k+1}-ПКЛ`,'Проставка блока ліва',zh,SD,'C',[2,0,0,0],`секція ${k+1}, біля лівої стінки`,{sec:k});label(`С${k+1}-ПКП`,'Проставка блока права',zh,SD,'C',[2,0,0,0],`секція ${k+1}, біля правої стінки`,{sec:k});
        [sx(k),sx(k)+S-T].forEach((q,ii)=>box('Проставка',q,IZ+z0,-OFS-10-SD,T,zh,SD,'C',0,`С${k+1}-`+(ii?'ПКП':'ПКЛ')));part('Проставка під висувний блок',zh,SD,'C',[2,0,0,0],2)}
      const ys=[];for(let i=0;i<cnt;i++)ys.push(IZ+(t==='shoes'?z0+15+i*p.step:t==='trousers'?z1-p.h-10:z1-p.h-30));
      for(const y of ys)box('Висувна система',sx(k)+(S-w)/2+13,y,-OFS-10-Math.min(p.dMin,500),w-26,p.h,Math.min(p.dMin,500),'M',0,`С${k+1}-ВС`);
      sec[k].dz={lo:IZ+z0,hi:IZ+z1};sec[k].pull={kind:t,name:p.name,ys,h:p.h,w,n:cnt,spacers:sp};hw[p.key]+=cnt;
    }
    else if(t==='lift'){
      const l=XT.liftFor(S), low=Math.max(700,Hi-1500);
      shelf(k,low,true,'Н');const m2=Math.max(0,Math.round((low-298)/340)-1);for(let i=1;i<=m2;i++)shelf(k,280+i*(low-280)/(m2+1),false,'П'+i);
      if(!l)errs.push(`Секція ${k+1}: під ширину ${Math.round(S)} мм гардеробного ліфта Muller немає (532–1289 мм).`);
      if(SD<500)warn.push(`Секція ${k+1}: ліфт опускає одяг уперед, а глибина ${Math.round(SD)} мм мала для плічок.`);
      box('Гардеробний ліфт',sx(k)+20,IZ+Hi-90,-OFF-PD/2-12,S-40,25,25,'M',0,`С${k+1}-ЛФ`);sec[k].lift={y:IZ+Hi-90,name:l?l.name:'—'};hw.lift++;
      if(c.doors==='2')warn.push(`Секція ${k+1}: ліфт виїжджає вперед — двері купе мають відкривати секцію повністю.`);
    }
    else if(t==='glass'){
      const n2=Math.max(1,Math.round((antY-298)/340)-1), g=XT.glassShelf(S-3,SD,+c.glassLoadKg||10);
      for(let i=1;i<=n2;i++){const h=280+i*(antY-280)/(n2+1);box('Скляна полиця',sx(k)+1.5,IZ+h,-OFS-10-SD,S-3,XT.GL.t,SD,'G',0,`С${k+1}-СК${i}`);sec[k].shelves.push({y:IZ+h,fixed:false,glass:true});glassShelves.push({code:`С${k+1}-СК${i}`,w:S-3,d:SD,t:XT.GL.t,kg:g.kg});hw.glassShelf++;hw.pin+=4}
      if(g.s>XT.GL.sMax||g.d>g.lim)errs.push(`Секція ${k+1}: скло ${XT.GL.t} мм на прольоті ${Math.round(S)} мм під ${+c.glassLoadKg||10} кг: напруження ${mm(g.s)} МПа (межа ${XT.GL.sMax}), прогин ${mm(g.d)} мм (межа ${mm(g.lim)}). Звузьте секцію.`);
    }
    else if(t==='shortsh'){
      const top=antY-1000-T; shelf(k,top,true,'Н');rail(k,antY);
      const m=Math.max(0,Math.round((top-298)/330)-1);
      for(let i=1;i<=m;i++)shelf(k,280+i*(top-280)/(m+1),false,'П'+i);
    }
    else{
      const m=Math.max(0,Math.round((antY-298)/340)-1);
      for(let i=1;i<=m;i++)shelf(k,280+i*(antY-280)/(m+1),false,'П'+i);
    }
  }
  part('Полиця',S,SD,'C',[2,0,0,0],fixedSh+adjSh);
  hw.pin+=adjSh*4;
  // фасади
  const doors=[];
  if(c.doors==='1'){
    const dy=INSET?IZ+2:c.toFloor?10:PL+2, dwOf=q=>INSET?S-4:(q.W-3-(q.n-1)*3)/q.n, dh=INSET?Hi-4:c.toFloor?PL+H-12:H-4, FL=[].concat(c.doorFill||'board'), SWG=c.swing||'';
    if(INSET&&c.open!=='handle')errs.push('Вкладні двері рахуємо лише з ручками (open: "handle"): розміщення push-to-open для вкладних дверей рушій не перевіряє.');
    if(SWG&&(SWG.length!==n||/[^LR]/.test(SWG)))errs.push(`swing має бути рядком з ${n} літер L або R (бік петель кожних дверей).`);
    if(dh>USE)warn.push(`Фасад ${Math.round(dh)} мм довший за лист ${SW} з обпилом: зменште висоту.`);
    for(const q of mods){
    const dw=dwOf(q), dt=mods.findIndex(z=>Math.abs(dwOf(z)-dw)<.01)===q.j;
    const kgB=dw/1000*dh/1000*(c.doorKgM2||12.6), hcOf=kg=>Math.max(dh<=900?2:dh<=1600?3:dh<=2000?4:dh<=2500?5:6,kg<=6?2:kg<=10?3:kg<=17?4:kg<=22?5:6), kg=kgB, hc=hcOf(kgB);
    if(dt&&(dh>2500||kg>22))warn.push(`Фасад ${Math.round(dh)} мм, ~${kg.toFixed(1)} кг: поза таблицею Grass (до 2500 мм і 22 кг). ${hc} петель — мінімум; кількість перевірте в каталозі виробника петель за вагою.`);
    if(dt&&dw>620)warn.push(`Фасад ${Math.round(dw)} мм завширшки: широкі розпашні двері провисають.`);
    for(let i=q.a;i<=q.b;i++){
      const li=i-q.a, left=SWG[i]?SWG[i]==='L':li<Math.ceil(q.n/2);
      const x=INSET?sx(i)+2:q.X+1.5+li*(dw+3), fl=FL[i%FL.length];
      const outer=(left&&li===0)||(!left&&li===q.n-1);
      if(fl!=='board'){
        const gk=XT.glassKg(dw,dh), gc=hcOf(gk);
        doors.push({i,x,y:dy,z:INSET?-T:0,w:dw,h:dh,left,hc:gc,outer,kg:gk,fill:fl});anims.push({type:'door',x,y:dy,w:dw,h:dh,left,fill:fl});
        glassDoors.push({code:'Ф'+(i+1),w:dw,h:dh,kg:gk,fill:fl});hw.hingeAlu+=gc;
        if(!['glass','mirror'].includes(fl))errs.push(`doorFill «${fl}»: доступні board, glass, mirror.`);
        continue;
      }
      doors.push({i,x,y:dy,...(INSET?{z:-T}:{}),w:dw,h:dh,left,hc,outer,kg});
      anims.push({type:'door',x,y:dy,w:dw,h:dh,left,...(INSET?{z:-T}:{})});
      label('Ф'+(i+1),`Фасад ${i+1}`,dh,dw,'F',[2,2,2,2],`двері ${i+1} зліва, петлі ${left?'зліва':'справа'}`);
      if(INSET)hw.hingeInset+=hc;else outer?hw.hingeFull+=hc:hw.hingeHalf+=hc;
    }
    }
    // однакові фасади різних корпусів — один рядок
    const grp=[];for(const d of doors){if(d.fill)continue;const g=grp.find(z=>Math.abs(z.w-d.w)<.01);g?g.q++:grp.push({w:d.w,q:1})}
    for(const g of grp)part('Фасад'+(grp.length>1?` ${mm(g.w)} мм`:''),dh,g.w,'F',[2,2,2,2],g.q);
    if(c.open==='push')hw.push+=n;else hw.handle+=n;
    if(glassDoors.length){
      warn.push(`Скляні фасади в алюмінієвій рамці (${glassDoors.map(d=>d.code).join(', ')}) замовляються готовими: Bel Viso Glass від Віяра, скло до 4 мм. Граничних розмірів Віяр на сторінці не дає — ${Math.round(glassDoors[0].w)}×${Math.round(glassDoors[0].h)} мм підтвердьте у ViyarPro.`);
      warn.push('Петлі під вузьку алюмінієву рамку (Blum CLIP top 95°, 71T950A) кріпляться гвинтами до рамки, чашку Ø35 не свердлять. Вагу скляних дверей пораховано за 10 кг/м² плюс рамка — припущення.');
      if(c.open==='push')warn.push('Скляні фасади з push-to-open: потрібні петлі без пружини під рамку й перевірка місця натискання на склі; надійніше взяти профіль-ручку.');
    }
  }
  let kupe=null;
  if(KP){
    const q=c.sliding||{}, sys=SLIDE[q.system||'starke'];
    if(!sys&&!q.params)errs.push(`sliding.system «${q.system}» невідома: ${Object.keys(SLIDE).join(', ')} або задайте sliding.params {ov,dH,fw,fh,gw,gh,pw} з паспорта системи.`);
    const p=Object.assign({},sys||SLIDE.starke,q.params||{},q.params?{ref:false}:{}), h1=q.brush!=null?+q.brush:(p.brush!=null?p.brush:6), H0=Hi, fills=q.fill||['board'], mods2=[];
    let di=0;const bm=mm1=>+(mm1).toFixed(1);
    for(const z of mods){
      const W0=z.W-2*T, x0=z.X+T, wOf=k=>(W0+p.ov*(k-1)-2*h1)/k, hd=H0-p.dH;
      const zones=[];for(let k=z.a;k<=z.b;k++)if(sec[k].dz)zones.push({k,a:sx(k)-x0,b:sx(k)+S-x0});
      const score=k=>{const w=wOf(k), sl=zones.length?Math.min(...zones.map(o=>windowSlack(o.a,o.b,W0,w,k,h1))):1e9;return (sl<0?1000:sl<10?20:0)+(w>1000?100:0)+(w>1500?1000:0)+(hd/w>4?1000:hd/w>3?50:0)+(hd/w<2?30:0)+k};
      const given=Array.isArray(q.n)?+q.n[z.j]:q.n!=null?+q.n:null, k=given||[2,3,4].sort((a,b)=>score(a)-score(b))[0];
      if(k<2||k>4||!Number.isInteger(k)){errs.push('Дверей купе в корпусі може бути 2, 3 або 4.');continue}
      const cal=q.calc&&(Array.isArray(q.calc)?q.calc[z.j]:q.calc), w=cal?+cal.w:wOf(k), h=cal?+cal.h:hd;
      const tr=Array.from({length:k},(_,i)=>i%2), step=(W0-2*h1-w)/(k-1), list=[];
      for(let i=0;i<k;i++){
        const f=fills[di%fills.length], gl=f==='mirror', fw=cal&&cal.fw?+cal.fw:w-(gl?p.gw:p.fw), fh=cal&&cal.fh?+cal.fh:h-(gl?p.gh:p.fh), kg=fw*fh/1e6*(gl?10:7)+5; di++;
        const code='ДК'+di;list.push({code,x:x0+h1+i*step,w,h,track:tr[i],fill:f,fw,fh,kg});
        box('Двері купе',x0+h1+i*step,IZ+H0/2-h/2,tr[i]?-75:-35,w,h,20,'F',0,code).door=true;
        if(!gl){label(code+'-Н',`Наповнення дверей ${di} (ЛДСП 10 мм)`,fh,fw,'K',[0,0,0,0],`двері купе ${di}, у рамку`);part('Наповнення дверей купе, ЛДСП 10 мм',fh,fw,'K',[0,0,0,0])}
      }
      for(const o of zones){const sl=windowSlack(o.a,o.b,W0,w,k,h1);
        if(sl<0)errs.push(`Секція ${o.k+1}: шухляди або прасувальна дошка за перекриттям дверей купе — ${k} дверей по ${Math.round(w)} мм не відкривають секцію повністю (бракує ${Math.ceil(-sl)} мм). ${(()=>{const okS=[];for(let j=z.a;j<=z.b;j++){const a=sx(j)-x0;if(windowSlack(a,a+S,W0,w,k,h1)>=0)okS.push(j+1)}return okS.length?`Повністю відкриваються секції ${okS.join(', ')}: перенесіть туди.`:'З такою кількістю дверей жодна секція не відкривається повністю: змініть кількість дверей чи секцій.'})()}`);
        else if(sl<10)warn.push(`Секція ${o.k+1}: двері купе відкривають шухляди із запасом лише ${mm(sl)} мм — потрібен точний замір і рівні стінки.`)}
      mods2.push({mod:z.j,W0,H0,x0,n:k,overlap:w-step,tracks:tracksOf(k),doors:list,track_len:W0-p.track});
      box('Напрямна верхня',x0,PL+H-T-40,-85,W0,40,80,'M',0,mc('НПВ',z));box('Напрямна нижня',x0,IZ,-80,W0,6,70,'M',0,mc('НПН',z));
    }
    const all=mods2.flatMap(z=>z.doors), sum=f=>all.reduce((a,d)=>a+f(d),0)/1000;
    kupe={system:q.system||(q.params?'params':'starke'),name:p.name||'за параметрами проєкту',X:p.X||null,ref:!q.calc&&!q.params&&/^starke/.test(q.system||'starke'),calc:!!q.calc,params:{ov:p.ov,dH:p.dH,fw:p.fw,fh:p.fh,gw:p.gw,gh:p.gh,pw:p.pw,track:p.track,h1},zone:SZONE,mods:mods2,
      hw:{trackTop:bm(mods2.reduce((a,z)=>a+z.track_len,0)/1000),trackBottom:bm(mods2.reduce((a,z)=>a+z.track_len,0)/1000),handle:bm(sum(d=>2*d.h)),horizTop:bm(sum(d=>d.w-p.pw)),horizBottom:bm(sum(d=>d.w-p.pw)),rollers:all.length,brush:h1?bm(sum(d=>2*d.h)):0,stopper:all.length,mirror:+all.filter(d=>d.fill==='mirror').reduce((a,d)=>a+d.fw*d.fh/1e6,0).toFixed(2)}};
    if(kupe.ref)warn.push(`Купе: розміри дверей ${p.name} пораховано за формулою, відновленою з калькулятора vestrum.ua, а не з паспорта Віяра. Перед замовленням звірте з ViyarPro: проріз ${kupe.mods.map(z=>Math.round(z.W0)+'×'+Math.round(z.H0)).join(', ')} мм.`);
    for(const d of all){if(d.w>1000)warn.push(`${d.code}: ширина ${Math.round(d.w)} мм — Віяр радить ділити двері ширші за 1000 мм на секції.`);const r=d.h/d.w;if(r>3||r<2)warn.push(`${d.code}: висота до ширини ${r.toFixed(1)}:1 — Віяр радить від 2:1 до 3:1.`)}
  }
  let kt=null;
  if(KTS){
    const w=KTS.w(W,T,kA,ktN), y0=PL-30, kg=kKg(w), list=[], zF=KG.gap+KG.step;
    for(let i=0;i<ktN;i++){
      const fr=ktN===3?i===1:(i===1)===(bigSide==='right'), x=i===0?kx:i===ktN-1?W-kx-w:(W-w)/2, code='ДВ'+(i+1);
      list.push({code,x,y:y0,w,h:kH,front:fr,z:fr?zF:KG.gap,kg});
      box('Двері накладні',x,y0,fr?zF:KG.gap,w,kH,T,'F',0,code).door=true;
      label(code,`Двері накладні ${i+1}`,kH,w,'F',[2,2,2,2],`${i===0?'ліві':i===ktN-1?'праві':'середні'}, ${fr?'передні':'задні'}`);
    }
    part('Двері накладні',kH,w,'F',[2,2,2,2],ktN);
    const zoneBad=[];sec.forEach((q,k)=>{if(q.dz&&!kFit(k,ktN,w))zoneBad.push(k+1)});
    if(zoneBad.length){const ok=[];for(let k=0;k<n;k++)if(kFit(k,ktN,w))ok.push(k+1);errs.push(`Секції ${zoneBad.join(', ')}: шухляди або прасувальна дошка перекриті дверима, повністю не висунуться. ${ok.length?`Повністю відкриваються секції ${ok.join(', ')}: перенесіть туди`:'З цим поділом жодна секція не відкривається повністю'}, або змініть кількість секцій чи дверей.`)}
    if(w>KTS.wMax||w<KTS.wMin)errs.push(`Двері ${Math.round(w)} мм завширшки: ${KTS.name} тримає ${KTS.wMin}–${KTS.wMax} мм.`);
    if(kH>KTS.hMax)errs.push(`Двері ${Math.round(kH)} мм заввишки: межа ${KTS.name} — ${KTS.hMax} мм.`);
    if(kH>USE)errs.push(`Двері ${Math.round(kH)} мм довші за лист (${USE} мм).`);
    if(kg>KTS.kgMax)errs.push(`Двері ${kg.toFixed(1)} кг: межа ${KTS.name} — ${KTS.kgMax} кг.`);
    if(kH/w>3||kH/w<2)warn.push(`Двері ${Math.round(w)}×${Math.round(kH)} мм: висота до ширини ${(kH/w).toFixed(1).replace('.',',')}:1, радять від 2:1 до 3:1.`);
    if(KTS===TOPRUN.topline_l){
      const lim=2000+Math.max(0,Math.min(1,(w-700)/550))*600;
      if(kH>lim+1)warn.push(`TopLine L: у каталозі Hettich 2017 року для дверей ${Math.round(w)} мм завширшки максимум ${Math.round(lim)} мм заввишки, а тут ${Math.round(kH)}. Уточніть за чинним каталогом.`);
      if(kA<-4||kA>22)errs.push(`TopLine L: накладання ${kA} мм поза межами таблиці (−4…22 мм).`);
      warn.push(`TopLine L: зазору до стелі в таблиці немає, лишено ${ceilOf(c)} мм. Звірте з монтажною інструкцією комплекту або задайте sliding.ceilingGap.`);
    }
    warn.push(`Накладні двері з ЛДСП 18 мм заввишки ${Math.round(kH)} мм можуть вигнутися${KTS===TOPRUN.glatt?': вирівнювачі враховано, по 2 на двері':': комплект TopLine L вирівнювачів не містить, замовте окремо'}.`);
    warn.push(`Ціни ${KTS.name}: ${KTS.price}${KTS===TOPRUN.glatt?'; вирівнювач — сторінка для Дніпра':''}. В Ужгороді можуть відрізнятися.`);
    if(SD<450)warn.push(`Глибина полиць ${mm(SD)} мм: двері забирають ${mm(DT-D)} мм глибини, плічка стануть навскіс.`);
    kt={system:KTS===TOPRUN.glatt?'glatt':'topline_l',name:KTS.name,n:ktN,big:bigSide,A:kA,total_depth:DT,side:D,side_big:bigSide?D+KG.big:null,roof:D-RF,bottom:D-RB,rf:RF,rb:RB,rise:RISE,ceiling_gap:ceilOf(c),door_up:kH-H-30,track_len:KTS.track(W-2*T),doors:list,windows:kWin(ktN,w),drill_C:KTS===TOPRUN.topline_l?32-kA:null,handles:ktN};
    hw.handle+=ktN;
  }
  // добірні планки біля стін
  for(const [k,code,nm] of [['l','ПБЛ','ліва'],['r','ПБП','права']]){const w=+SFL[k]||0;if(!w)continue;
    const h=PL+H+(F||0)+RISE-10;if(w<20)errs.push(`Добірна планка ${nm} ${w} мм: вужчу за 20 мм не підігнати й не закріпити.`);
    if(h>USE)errs.push(`Добірна планка ${nm} ${Math.round(h)} мм довша за лист (${USE} мм).`);
    box('Планка добірна',k==='l'?-w-5:W,10,-T,w+5,h,T,'F',0,code);part('Планка добірна',h,w+20,'F',[2,0,0,0]);label(code,'Планка добірна '+nm,h,w+20,'F',[2,0,0,0],`між шафою і стіною; +20 мм на підгонку`);fillers.push({code,w,h})}
  const legEdge=-PZ; // передній край п'яти від переднього краю дна (п'ята впритул за цоколем)
  const m={REK,RK,legEdge,INS,OFS,INSET,FREE,GB,PL,backs,glassShelves,glassDoors,fillers,RF,RB,RISE,kt,KTS,KP,OFF,PD,kupe,W,H,D,S,Hi,n,SD,IZ,antY,boxes,parts,anims,hw,warn,errs,mods,M,sx,mc,mt,isP,seams,plinth,pj,fan,legFront,sideDefs,sec,doors,lab,push:c.doors==='1'&&c.open==='push'};
  m.SF=SF;m.F=F;m.liftH=SF?sH:H;m.sideGap=SF?10:PL;
  m.dp=drillPlan(m);
  hw.conf=m.dp.conf;hw.tie=m.dp.tie;
  XT.measureOf(m,c);m.cuts=XT.cutsOf(m,c,{fills:[].concat(c.doorFill||[])});hw.mill=m.cuts.filter(z=>!z.hand).length;m.weights=XT.weights(m,c);m.risks=XT.risks(m,c,m.weights);
  m.holes=m.dp.holes;m.cups=m.dp.cups;
  const diag=Math.hypot(SF?sH:H,D+(bigSide?KG.big:0));m.liftD=D+(bigSide?KG.big:0);
  if(KTS&&diag>c.nH-15)warn.push(`Корпус не підніметься з лежачого положення (діагональ ${Math.round(diag)} мм > ${c.nH-15} мм): збирайте стоячи.`);
  else if(diag>c.nH-15){const need=Math.ceil((c.nH-Math.sqrt((c.nH-15)**2-D*D)+(SF?0:-PL))/5)*5;warn.push(`Корпус не підніметься з лежачого положення (діагональ ${Math.round(diag)} мм > ${c.nH-15} мм). ${SF?`Збільште фальшпанель до ${need} мм`:`Збільште фальшпанель до ${Math.max(need,15)} мм`} або збирайте стоячи.`)}
  if((SF?sH:H)>USE)errs.push(`Боковина ${Math.round(SF?sH:H)} мм довша за корисну довжину листа ${USE} мм. По висоті рушій шафу не ділить: ${KTS?`лишіть над корпусом щонайменше ${Math.ceil(ceilOf(c)+sH-USE)} мм (sliding.ceilingGap)`:`збільште фальшпанель topF щонайменше до ${Math.ceil((F||0)+(SF?sH:H)-USE+(F?0:10))} мм`} або зробіть антресоль окремим корпусом (окремий проєкт).`);
  return m;
}
function drillPlan(m){
  const {W,H,D,S,Hi,n,SD,IZ,sec,doors,mods,M,isP,mc,mt,OFF,PD,RF,RB,RISE,INS,INSET}=m;
  const J=[50,Math.round(D/2),D-50], JP=[50,Math.round(PD/2),PD-50]; // JP — вздовж перегородки (у купе вона коротша на зону дверей)
  const A=[40,Math.round(SD/2),SD-40].map(v=>v+10), B=[70,Math.round(SD/2)+30,SD-70].map(v=>v+10);
  const pieces=[], warn=m.warn;
  // петлі: рівномірно, оминаючи полиці, шухляди, дах і дно
  const lp=k=>{const q=mods.find(z=>z.a===k);return q?mc('L',q):'P'+k}, rp=k=>{const q=mods.find(z=>z.b===k);return q?mc('R',q):'P'+(k+1)};
  const panelOf=d=>d.left?lp(d.i):rp(d.i);
  const secsOf=p=>p[0]==='P'?[+p.slice(1)-1,+p.slice(1)]:[mods[(+p.slice(1)||1)-1][p[0]==='L'?'a':'b']];
  const plates={};
  for(const d of doors){
    const p=panelOf(d), bad=[[0,IZ+45],[IZ+Hi-45,1e5]];
    for(const k of secsOf(p)){
      for(const s of sec[k].shelves)bad.push(s.fixed?[s.y-35,s.y+T+35]:[s.y-75,s.y+T+35]);
      if(sec[k].dz)bad.push([sec[k].dz.lo-25,sec[k].dz.hi+25]);
    }
    for(const y of plates[p]||[])bad.push([y-64,y+64]); // планки з двох боків перегородки не навпроти
    const free=y=>!bad.some(b=>y>b[0]&&y<b[1]);
    const ys=[];
    for(let j=0;j<d.hc;j++){
      const t=d.y+100+j*(d.h-200)/(d.hc-1);
      let got=null;
      for(let o=0;o<=600&&got===null;o+=10)for(const yy of [t+o,t-o])if(got===null&&yy>d.y+60&&yy<d.y+d.h-60&&free(yy)&&ys.every(q=>Math.abs(q-yy)>=120))got=yy;
      if(got===null){got=t;warn.push(`Фасад ${d.i+1}: петлю не вдалося відвести від полиць.`)}
      ys.push(got);
    }
    ys.sort((a,b)=>a-b);d.hinges=ys;
    (plates[p]=plates[p]||[]).push(...ys);
  }
  const pushes={};
  if(m.push)for(const d of doors){
    const fp=d.left?rp(d.i):lp(d.i);
    let y=1050;const sh=sec[d.i].shelves.map(x=>x.y+T/2);
    for(let k=0;k<20&&sh.some(sy=>Math.abs(y-sy)<60);k++)y+=30;
    d.push={panel:fp,y};(pushes[fp]=pushes[fp]||[]).push(y);
  }
  m.pushLong=doors.some(d=>d.h>1300);
  // стяжки корпусів: Ø5 наскрізь крізь обидві стінки (Hettich VHS 79660: отвір 5 мм, пакет плит 36–44 мм), 3 рівні × 2 ряди.
  // Точка має бути вільна з обох боків стику: полиці, шухляди, штанги, планки петель, push.
  const ties={}, tieV=[OFF+60,D-60];
  for(let j=1;j<M;j++){
    const a=mc('R',mods[j-1]), b=mc('L',mods[j]), bad=[];
    for(const p of [a,b]){
      for(const k of secsOf(p)){for(const z of sec[k].shelves)bad.push(z.fixed?[z.y-30,z.y+T+30]:[z.y-60,z.y+T+45]);if(sec[k].dz)bad.push([sec[k].dz.lo-30,sec[k].dz.hi+30]);for(const r of sec[k].rails)bad.push([r-25,r+50])}
      for(const y of plates[p]||[])bad.push([y-45,y+45]);for(const y of pushes[p]||[])bad.push([y-40,y+40]);
    }
    const free=y=>y>IZ+50&&y<IZ+Hi-50&&!bad.some(z=>y>z[0]&&y<z[1]), ys=[];
    for(const t of [IZ+140,IZ+Hi/2,IZ+Hi-140]){let got=null;for(let o=0;o<=900&&got===null;o+=5)for(const y of [t+o,t-o])if(got===null&&free(y)&&ys.every(z=>Math.abs(z-y)>=250))got=Math.round(y);if(got!==null)ys.push(got)}
    if(ys.length<3)m.errs.push(`Стик корпусів ${j} і ${j+1}: знайдено лише ${ys.length} вільних рівнів для стяжок із 3 — змініть полиці біля стику.`);
    ys.sort((x,y)=>x-y);ties[a]=ys;ties[b]=ys;
  }
  m.ties=ties;
  const vert=(name,id,len,base,isSide,ex=0)=>{
    const h=[];
    if(isSide)for(const u of [PL+9-base,PL+H-9-base])for(const v of J)h.push(['c7',u,v+ex]);
    if(isSide&&RISE)for(const u of [18,RISE-18])h.push(['c7',PL+H+u-base,RF+112+T/2+ex]);
    const ks=secsOf(id), o=isSide?OFF+ex:0;
    ks.forEach((k,idx)=>{
      const set=isSide?A:(idx===0?A:B);
      for(const s of sec[k].shelves){
        if(s.fixed)for(const v of set)h.push(['c7',s.y+9-base,v+o+INS]);
        else for(const dz of [-32,0,32])for(const v of [40,10+SD-30])h.push(['pin',s.y-8-base+dz,v+o+INS]);
      }
      for(const r of sec[k].rails)h.push(['rail',r+12.5-base,o+Math.round(PD/2)]);
    });
    for(const y of plates[id]||[])for(const dz of [-16,16])h.push(['plate',y-base+dz,INSET?37+T+2:37]);
    for(const y of pushes[id]||[])h.push(['push',y-base,30]);
    for(const y of ties[id]||[])for(const v of tieV)h.push(['tie',y-base,v]);
    const W0=isSide?D+ex:PD, rk=isSide&&m.REK&&base<m.PL; // боковина до підлоги
    if(rk)for(const v of [m.RK.v,W0-m.RK.v])h.push(['rekKey',m.RK.key,v]);
    const edge=isSide?(rk?[m.RK.v,W0-m.RK.v].map(v=>[0,v,'rek12']):[]):[...JP.map(v=>[0,v]),...JP.map(v=>[len,v])];
    return {name,code:id[0]==='P'?'ПР'+id.slice(1):(id[0]==='L'?'БЛ':'БП')+id.slice(1),qty:1,L:len,W:isSide?D+ex:PD,h,edge,uName:'від низу',vName:'від переднього краю'};
  };
  for(const q of mods){
    const sd=l=>{const d=m.sideDefs.find(z=>z.q===q&&z.l===l);pieces.push(vert(`${d.nm}${mt(q)} (вигляд зсередини)`,mc(l?'L':'R',q),d.h,d.y,true,d.ex))};
    sd(true);
    for(let k=q.a+1;k<=q.b;k++)pieces.push(vert(`Перегородка ${k}`,'P'+k,Hi,IZ,false));
    sd(false);
  }
  // дах і дно
  for(const q of mods){
    const tbOf=rc=>{const tb=[];for(let k=1;k<q.n;k++)for(const v of JP)tb.push(['c7',k*(S+T)+9-T,v+OFF-rc]);return tb};
    const L2=q.W-2*T, edOf=rc=>[...J.map(v=>[0,v-rc]),...J.map(v=>[L2,v-rc])];
    pieces.push({name:`Дах${mt(q)} (вигляд знизу)`,code:mc('ДХ',q),qty:1,L:L2,W:D-RF,h:tbOf(RF),edge:edOf(RF),uName:'від лівого торця',vName:'від переднього краю'});
    pieces.push({name:`Дно${mt(q)} (вигляд зверху)`,code:mc('ДН',q),qty:1,L:L2,W:D-RB,h:tbOf(RB),edge:edOf(RB),uName:'від лівого торця',vName:'від переднього краю'});
    if(RISE)pieces.push({name:'Царга верхня',code:'ЦВ',qty:1,L:L2,W:RISE,h:[],edge:[[0,18],[0,RISE-18],[L2,18],[L2,RISE-18]],uName:'від лівого торця',vName:'від низу'});
  }
  // нерухомі полиці
  const shelfGroups={};
  for(let k=0;k<n;k++){
    const first=mods.some(q=>q.a===k), left=(first?A:B).map(v=>v-10), right=A.map(v=>v-10);
    const cnt=sec[k].shelves.filter(s=>s.fixed).length;
    if(!cnt)continue;
    const key=first?'a':'b';
    shelfGroups[key]=shelfGroups[key]||{name:first?(M>1?'Нерухома полиця, перша секція корпусу ('+mods.map(q=>'секція '+(q.a+1)).join(', ')+')':'Нерухома полиця, секція 1'):(M>1?'Нерухома полиця, решта секцій':'Нерухома полиця, секції 2+'),qty:0,L:S,W:SD,h:[],edge:[...left.map(v=>[0,v]),...right.map(v=>[S,v])],uName:'ширина',vName:'від переднього краю'};
    shelfGroups[key].qty+=cnt;
  }
  pieces.push(...Object.values(shelfGroups));
  // проставки й шухляди
  for(let k=0;k<n;k++)if(sec[k].drw.length){
    const z=sec[k].dz, h=[];
    for(const y of sec[k].drw)for(const v of [37,Math.round(SD/2),SD-37])h.push(['slide',y+40+10-z.lo,v]);
    pieces.push({name:`Проставка під шухляди, секція ${k+1}`,qty:2,L:z.hi-z.lo,W:SD,h,edge:[],uName:'від низу',vName:'від переднього краю'});
    pieces.push({name:`Шухляда: бік, секція ${k+1}`,qty:2*sec[k].drw.length,L:sec[k].nom,W:200,h:[9,sec[k].nom-9].flatMap(u=>[40,160].map(v=>['c7',u,v])),edge:[],uName:'довжина',vName:'від низу'});
    const fl=sec[k].bw-2*T;
    pieces.push({name:`Шухляда: перед / зад, секція ${k+1}`,qty:2*sec[k].drw.length,L:fl,W:200,h:[],edge:[[0,40],[0,160],[fl,40],[fl,160]],uName:'довжина',vName:'від низу'});
  }
  // фасади
  for(const d of doors){
    if(d.fill)continue;
    // центр чашки ⌀35 за 22 мм від кромки = Topfabstand C 4,5 мм (у таблиці Hettich C 3–7 мм): «Distanz B 12,5»
    // https://ihnlver43yzmlyywutd270y.blob.core.windows.net/medias/addon/montage/300201_Distanz_B12_5_DE.pdf (з eShop 9071205, 24.12.2026)
    const v=d.left?22:d.w-22;
    pieces.push({name:`Фасад ${d.i+1} (вигляд спереду, чашки з тилу)`,code:'Ф'+(d.i+1),qty:1,L:d.h,W:d.w,h:d.hinges.map(y=>['cup',y-d.y,v]),edge:[],uName:'від низу',vName:'від лівого краю',door:d});
  }
  let holes=0,cups=0,conf=0,tie=0;
  for(const p of pieces){
    for(const x of p.h){if(x[0]==='c7'){holes+=p.qty;conf+=p.qty}else if(x[0]==='pin'||x[0]==='plate')holes+=p.qty;else if(x[0]==='tie'){holes+=p.qty;tie+=p.qty}else if(x[0]==='cup')cups+=p.qty}
    holes+=p.edge.length*p.qty;
  }
  return {pieces,holes,cups,conf,tie:tie/2};
}
const SORTS=[(a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h)||b.w*b.h-a.w*a.h,(a,b)=>b.w*b.h-a.w*a.h,(a,b)=>b.w-a.w||b.h-a.h,(a,b)=>b.h-a.h||b.w-a.w,(a,b)=>(b.w+b.h)-(a.w+a.h)];
function pack(items,rot,rems){
  let best=null;
  for(let si=0;si<SORTS.length;si++)for(const sp of [0,1])for(const rb of rems&&rems.length?[1,0]:[0]){
    const r=packOnce(items,rot,rems,SORTS[si],sp,rb);
    const nw=r.filter(x=>!x.rem), n=nw.length;
    const mf=Math.max(0,...nw.flatMap(x=>x.free.map(f=>f.w*f.h)));
    const key=n*1e9-mf;
    if(!best||key<best.key)best={key,r};
  }
  const uw=SW-2*TRIM, uh=SH-2*TRIM, cnt=()=>best.r.filter(x=>!x.rem).length;
  if(!(rems&&rems.length)&&DEEP){
    const fit=items.filter(p=>(p.sL<=uw&&p.sW<=uh)||(rot&&p.sW<=uw&&p.sL<=uh)), LB=Math.ceil(fit.reduce((a,p)=>a+p.qty*(p.sL+KERF)*(p.sW+KERF),0)/((uw+KERF)*(uh+KERF)));
    let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
    for(let it=0;it<DEEP&&cnt()>LB;it++){
      const w=new Map(items.map(p=>[p,1+(rnd()-.5)*(it%3===0?.15:it%3===1?.5:1)])), b=SORTS[it%SORTS.length], key=o=>(b===SORTS[1]?o.w*o.h:b===SORTS[2]?o.w:b===SORTS[3]?o.h:Math.max(o.w,o.h))*w.get(o.p);
      const r=packOnce(items,rot,rems,(x,y)=>key(y)-key(x),it%2,0);
      if(r.filter(x=>!x.rem).length<cnt()&&r.over.length===best.r.over.length)best={r};
    }
  }
  return best.r;
}
let DEEP=400;
const overOf=sh=>sh.over||[];
function packOnce(items,rot,rems,sortFn,split,remBonus){
  const uw=SW-2*TRIM, uh=SH-2*TRIM, sheets=[], over=[];
  for(const r of rems||[])for(let i=0;i<r.qty;i++)sheets.push({rem:r,w:r.L,h:r.W,trim:0,free:[{x:0,y:0,w:r.L,h:r.W}],placed:[]});
  const list=[];
  for(const p of items)for(let i=0;i<p.qty;i++)list.push({p,w:p.sL,h:p.sW});
  list.sort(sortFn);
  for(const it of list){
    let best=null;
    for(const s of sheets)for(let fi=0;fi<s.free.length;fi++){
      const f=s.free[fi];
      for(const r of rot?[false,true]:[false]){
        const w=(r?it.h:it.w)+KERF, h=(r?it.w:it.h)+KERF;
        if(w<=f.w+KERF&&h<=f.h+KERF){
          const sc=Math.min(f.w-w,f.h-h)-(s.rem&&remBonus?1e6:0);
          if(!best||sc<best.sc)best={s,fi,r,w,h,sc};
        }
      }
    }
    if(!best){
      const fitN=it.w<=uw&&it.h<=uh, fitR=rot&&it.h<=uw&&it.w<=uh;
      if(!fitN&&!fitR){over.push(it.p);continue}
      const s={rem:null,w:SW,h:SH,trim:TRIM,free:[{x:0,y:0,w:uw,h:uh}],placed:[]};sheets.push(s);
      const r=!fitN;
      best={s,fi:0,r,w:(r?it.h:it.w)+KERF,h:(r?it.w:it.h)+KERF};
    }
    const f=best.s.free.splice(best.fi,1)[0];
    best.s.placed.push({x:f.x,y:f.y,w:best.w-KERF,h:best.h-KERF,p:it.p});
    const rw=f.w-best.w, rh=f.h-best.h;
    if(split?rw>=rh:rw<rh){
      if(rw>0)best.s.free.push({x:f.x+best.w,y:f.y,w:rw,h:Math.min(best.h,f.h)});
      if(rh>0)best.s.free.push({x:f.x,y:f.y+best.h,w:f.w,h:rh});
    }else{
      if(rw>0)best.s.free.push({x:f.x+best.w,y:f.y,w:rw,h:f.h});
      if(rh>0)best.s.free.push({x:f.x,y:f.y+best.h,w:Math.min(best.w,f.w),h:rh});
    }
  }
  const res=sheets.filter(s=>!s.rem||s.placed.length);res.over=over;return res;
}
const nNew=sh=>sh.filter(s=>!s.rem).length;
function leftovers(sh){
  const out=[];
  for(const s of sh)for(const f of s.free){const L=Math.max(f.w,f.h),W=Math.min(f.w,f.h);if(L>=cfg.remL&&W>=cfg.remW)out.push({s,f,L:Math.floor(L-KERF),W:Math.floor(W-KERF)})}
  return out;
}
function estimate(c,m){
  KERF=c.kerf||4;
  const HG=c.hinge&&HINGES[c.hinge];
  if(HG&&m.doors.length){
    c.hwPrices=Object.assign({},HG.full!=null?{hinge:HG.full}:{},HG.h!=null?{hingeHalf:HG.h}:{},c.hwPrices||{});
    if(c.open==='push'&&HG.spring)m.errs.push(`Петлі ${HG.name} мають пружину: з push-to-open двері не відкриються. Візьміть ${Object.values(HINGES).filter(x=>!x.spring).map(x=>x.name).join(' або ')}, або ручки.`);
    if(c.open!=='push'&&!HG.spring)m.errs.push(`Петлі ${HG.name} без пружини: з ручками двері не триматимуться зачиненими. Потрібні петлі з пружиною.`);
  }else if(c.hinge&&!HG)m.errs.push(`Петлі «${c.hinge}» немає в каталозі: ${Object.keys(HINGES).join(', ')}.`);
  // «Чи влізе» за паспортом виробника (config.fitData від програми). Немає паспорта для варіанта — 'unknown', а не 'ok'.
  m.fit={hinge:null,slide:null};
  { const F=(c.fitData&&c.fitData.hinge)||{},used=[['full',m.hw.hingeFull,'накладна'],['h',m.hw.hingeHalf,'напівнакладна'],['inset',m.hw.hingeInset,'вкладна']].filter(x=>x[1]);
    if(used.length){let st='ok';for(const [k,,nm] of used){const p=F[k];if(!p||p.doorMin==null||p.doorMax==null){if(st==='ok')st='unknown';continue}
      if(T<p.doorMin||T>p.doorMax){st='bad';m.errs.push(`Петля ${nm}${HG?' '+HG.name:''}: за паспортом для фасаду ${p.doorMin}–${p.doorMax} мм, а фасад ${T} мм.`)}}m.fit.hinge=st} }
  { const ds=m.sec.map((s,k)=>[s,k]).filter(([s])=>s.drw&&s.drw.length),p=c.fitData&&c.fitData.slide;
    // короб шухляди рахується під бокові кулькові 45 мм; у прихованих (є EB у паспорті) інша геометрія — її рушій не перевіряє
    if(ds.length){if(!p||p.kt==null)m.fit.slide='unknown';else if(p.eb!=null){m.fit.slide='unknown';m.warn.push(`Напрямні шухляд приховані (EB ${p.eb}): короб рахується під кулькові 45 мм, тож чи підходить — невідомо.`)}else{let st='ok';
      if(p.kt>m.SD){st='bad';m.errs.push(`Напрямні шухляд: за паспортом потрібна глибина корпусу KT ${p.kt} мм, а глибина секції ${Math.round(m.SD)} мм.`)}
      for(const [s,k] of ds)if(p.length!=null&&p.length!==s.nom){if(st==='ok')st='warn';m.warn.push(`Секція ${k+1}: напрямна ${p.length} мм, а шухляду розраховано на ${s.nom} мм. Візьміть напрямну ${s.nom} мм.`)}
      m.fit.slide=st}} }
  const L=+c.lvl, E={0:0,1:.5,2:2};
  for(const p of m.parts){p.sL=p.L-E[p.e[2]]-E[p.e[3]];p.sW=p.W-E[p.e[0]]-E[p.e[1]]}
  const dC=DECORS.find(d=>d.id===c.decC), dF=DECORS.find(d=>d.id===c.decF);
  const sameDecor=c.decC===c.decF;
  const corp=m.parts.filter(p=>p.mat==='C'||(sameDecor&&p.mat==='F'));
  const k10=m.parts.filter(p=>p.mat==='K'), sK=k10.length?pack(k10,!(DECORS.find(d=>d.id===c.decF)||{}).grain):[];
  const fac=sameDecor?[]:m.parts.filter(p=>p.mat==='F');
  const hdf=m.parts.filter(p=>p.mat==='H');
  const st=id=>c.useStock?stock.filter(x=>x.dec===id):[];
  const sC=pack(corp,!dC.grain,st(dC.id)), sF=fac.length?pack(fac,!dF.grain,st(dF.id)):[], sH=pack(hdf,true);
  const anal=(name,dec,sh,P,items,rot)=>{
    if(!sh.length)return null;
    const nw=sh.filter(s=>!s.rem), last=nw[nw.length-1];
    const base=sh.some(s=>s.rem)?nNew(pack(items,rot,[])):nw.length;
    const use=last?last.placed.reduce((a,r)=>a+r.w*r.h,0)/(SW*SH):0;
    const lo=leftovers(sh), area=lo.reduce((a,r)=>a+r.L*r.W,0);
    return {name,dec,sh,P,n:nw.length,saved:base-nw.length,use,overpay:last?P*(1-use):0,lo,area,val:area/(SW*SH)*P*c.remP/100,plusOne:P*(1-c.remP/100),usedRems:sh.filter(s=>s.rem)};
  };
  const an=[anal('Корпус'+(sameDecor?' і фасади':''),dC,sC,c.pC,corp,!dC.grain),anal('Фасади',dF,sF,c.pF,fac,!dF.grain)].filter(Boolean);
  let cut=0, e2=0, e05=0;
  for(const p of m.parts){
    cut+=p.qty*(p.sL+p.sW)/1000;
    for(let i=0;i<4;i++){const len=(i<2?p.L:p.W)/1000*p.qty;if(p.e[i]===2)e2+=len;else if(p.e[i]===1)e05+=len}
  }
  // штанга продається хлистами 3000 мм: розкладаємо відрізки (S−2 мм) first-fit-decreasing з пропилом 4 мм
  const barsNeeded=m=>{const bars=[];for(const L of [...m.hw.railCuts].sort((a,b)=>b-a)){const i=bars.findIndex(r=>r>=L);if(i<0)bars.push(3000-L-4);else bars[i]-=L+4}return bars.length};
  const hw=m.hw, hwDef=new Set(), NEW=new Set(['hingeInset','hingeAlu','glassFront','glassShelf','railPull','pullShoes','pullTrousers','pullBasket','lift','mill']), pr=k=>{if(c.hwPrices&&c.hwPrices[k]!=null)return +c.hwPrices[k];if(!NEW.has(k)||hw[k]||(k==='glassFront'&&m.glassDoors.length))hwDef.add(k);return HW[k][L]};
  const hwRows=[
    ['Петля накладна'+(HG?' '+HG.name:c.open==='push'?' без пружини':' з доводчиком'),hw.hingeFull,pr('hinge')],
    ['Петля напівнакладна'+(HG?' '+HG.name:c.open==='push'?' без пружини':' з доводчиком'),hw.hingeHalf,pr('hingeHalf')],
    ['Петля вкладна'+(HG?' '+HG.name:' з доводчиком'),hw.hingeInset,pr('hingeInset')],
    ['Петля під алюмінієву рамку (Blum CLIP top 95°, 71T950A або аналог)',hw.hingeAlu,pr('hingeAlu')],
    ['Фасад у рамці зі склом або дзеркалом, м²',+m.glassDoors.reduce((a,d)=>a+d.w*d.h/1e6,0).toFixed(2),pr('glassFront')],
    ['Полиця з гартованого скла 8 мм, шліфований край',hw.glassShelf,pr('glassShelf')],
    ['Штанга висувна торцева',hw.railPull,pr('railPull')],
    ...Object.values(XT.PULLS).map(p=>[p.name,hw[p.key],pr(p.key)]),
    ['Гардеробний ліфт Muller, до 12 кг',hw.lift,pr('lift')],
    ['Фрезерування вирізу в ЛДСП',hw.mill,pr('mill')],
    [m.pushLong?'Push-to-open TIP-ON, довга версія (двері > 1300 мм), з адаптерною планкою':'Push-to-open',hw.push,pr('push')],
    [m.kt?'Ручка врізна або профільна (накладна зачепить сусідні двері)':'Ручка',hw.handle,pr('handle')],
    ['Напрямні кулькові повного висуву 45 мм, пара',hw.slide,pr('slide')],
    ['Штанга 3 м (відрізки: '+hw.rail+' шт., разом '+Math.round(hw.railMM)+' мм)',hw.rail?barsNeeded(m):0,pr('rail')],
    ['Тримач штанги',hw.holder,pr('holder')],
    ['Конфірмат 7×50',Math.ceil(hw.conf*1.1),pr('conf')],
    ['Заглушка конфірмата',Math.ceil(hw.conf*.6),pr('cap')],
    ['Полицетримач',Math.ceil(hw.pin*1.1),pr('pin')],
    ['Ніжка регульована',hw.leg,pr('leg')],
    ['Монтажна пластина опори (Hafele 637.76.333)',hw.legPlate,pr('legPlate')],
    ['Опора торцева REKORD Tech H100 (Italiana Ferramenta)',hw.rekord,pr('rekord')],
    ['Кліпса цоколя PC20 (Italiana Ferramenta)',hw.pc20,pr('pc20')],
    ['Гвинт-тримач кліпси PC20 (Italiana Ferramenta)',hw.pc20,pr('pc20s')],
    ...(hw.iron?[['Прасувальна дошка висувна Häfele Ironfix 568.60.780 (монтажна ширина 520 мм)',hw.iron,pr('iron')]]:[]),
    ...(hw.tie?[['Стяжка міжсекційна Ø5 під пакет 36 мм (Hettich VHS 79660 або аналог)',hw.tie,pr('tie')]]:[])].filter(r=>r[1]>0);
  const hwSum=hwRows.reduce((a,r)=>a+r[1]*r[2],0);
  m.conPrices=c.conPrices;const conRows=consumables(m), conSum=conRows.reduce((a,r)=>a+r[1]*r[2],0);
  let kp=null;
  if(m.kupe){const q=c.sliding||{}, sp=q.prices||{}, H=m.kupe.hw, spr=k=>{if(sp[k]!=null)return +sp[k];hwDef.add('sliding.'+k);return SPR[k][L]};
    const r=q.kitPrice!=null?[['Комплект розсувної системи за розрахунком ViyarPro',1,+q.kitPrice]]:[
      ['Напрямна верхня, м',H.trackTop,spr('trackTop')],['Напрямна нижня, м',H.trackBottom,spr('trackBottom')],['Профіль-ручка вертикальний, м',H.handle,spr('handle')],['Профіль горизонтальний верхній, м',H.horizTop,spr('horizTop')],['Профіль горизонтальний нижній, м',H.horizBottom,spr('horizBottom')],
      ['Комплект роликів на двері ('+(Math.max(...m.kupe.mods.flatMap(z=>z.doors.map(d=>d.kg)))>50?'Преміум, до 80 кг':'Стандарт, до 50 кг')+')',H.rollers,spr('rollers')],...(H.brush?[['Шлегель (щітка), м',H.brush,spr('brush')]]:[]),['Стопор дверей',H.stopper,spr('stopper')],...(H.mirror?[['Дзеркало 4 мм з плівкою, м²',H.mirror,spr('mirror')]]:[])];
    kp={rows:r,sum:r.reduce((a,x)=>a+x[1]*x[2],0)};}
  if(m.kt){const sp=(c.sliding||{}).prices||{}, r=(c.sliding||{}).kitPrice!=null?[['Комплект '+m.kt.name+' за рахунком постачальника',1,+c.sliding.kitPrice]]:m.KTS.items(m.kt.n,m.kt.track_len,m.kt.big).map(x=>[x[0],x[1],sp[x[3]]!=null?+sp[x[3]]:x[2]]);kp={rows:r,sum:r.reduce((a,x)=>a+x[1]*x[2],0)}}
  const rows=[
    ['ЛДСП корпус ('+dC.name.toLowerCase()+')',nNew(sC)+' лист.'+(sC.length>nNew(sC)?' + залишки':''),nNew(sC)*c.pC],
    sF.length?['ЛДСП фасади ('+dF.name.toLowerCase()+')',nNew(sF)+' лист.'+(sF.length>nNew(sF)?' + залишки':''),nNew(sF)*c.pF]:null,
    sK.length?['ЛДСП 10 мм, наповнення дверей ('+dF.name.toLowerCase()+')',nNew(sK)+' лист.',nNew(sK)*(c.pK!=null?+c.pK:(hwDef.add('pK'),2400))]:null,
    ['ДВП 3 мм',sH.length+' лист.',sH.length*c.pH],
    ['Порізка',mm(cut)+' м.п.',cut*c.sCut],
    ['Крайкування',mm(e2+e05)+' м.п.',(e2+e05)*c.sEdge],
    ['Крайка 2 мм / 0,5 мм',mm(e2)+' / '+mm(e05)+' м.п.',e2*c.mE2+e05*c.mE2*.45],
    ['Свердління',m.holes+' отв.',m.holes*c.sDrill],
    ['Чашки петель',m.cups+' шт.',m.cups*c.sCup],
    ['Фурнітура',hwRows.length+' поз.',hwSum],
    kp?['Розсувна система',kp.rows.length+' поз.',kp.sum]:null,
    ['Розхідники',conRows.length+' поз.',conSum],
    ['Доставка','',c.sDel]].filter(Boolean);
  const cost=rows.reduce((a,r)=>a+r[2],0);
  const price=cost*c.coef, asm=price*c.asm/100, profit=price-cost-asm;
  return {sC,sF,sH,sK,kp,an,rows,hwRows,conRows,cost,price,asm,profit,dC,dF,sameDecor,hwDefault:[...hwDef]};
}
// Кліпса цоколя — Hafele AXILO 637.38.054, ВіЯр 25,26 ₴/шт (сторінка товару, 25.12.2026); програма бере ціну з каталогу
const CONP={'Шуруп 4×16':.4,'Шуруп 4×30':.6,'Цвях для ДВП 1,6×25':.15,'Кліпса цоколя':25.26,'Кутик кріплення до стіни':20,'Дюбель-шуруп 6×40':4,'Відбійник самоклейний':2};
function consumables(m){
  const agg={};
  for(const st of plan(m,cfg))for(const it of st.items)if(it[2]==='con')agg[it[0]]=(agg[it[0]]||0)+it[1];
  return Object.entries(agg).map(([k,q])=>[k,/^(Шуруп|Цвях)/.test(k)?Math.ceil(q*1.1):q,(m.conPrices&&m.conPrices[k]!=null?+m.conPrices[k]:CONP[k]||0)]);
}
// Скільки влазить. Норми: сорочки ~30 плічок на метр (IKEA ELVARLI: 24–26 на 80 см), 10 складених футболок = 25 см, стос 35 см завширшки,
// коробка 19 см заввишки. Верхній одяг 12/м, взуття 22 см на пару, коробка 40 см завширшки, стос до 10 речей — припущення.
function capacity(m){
  const T1=T, out=[], tot={hang:0,long:0,folded:0,shoes:0,boxes:0,liters:0};
  m.sec.forEach((s,k)=>{
    const it=[], sh=[...s.shelves].sort((a,b)=>a.y-b.y), top=m.IZ+m.Hi, W=m.S;
    const occ=[...sh.map(x=>[x.y,x.y+T1]),...(s.dz?[[s.dz.lo,s.dz.hi]]:[])].sort((a,b)=>a[0]-b[0]);
    if(s.pull){const p=s.pull;if(p.kind==='shoes')for(const y of p.ys){const n=Math.floor(p.w/220)*2;it.push({kind:'shoes',zone:[y,y+p.h],h:p.h,n,tilt:true,text:`${n} пар взуття на висувній рамці`});tot.shoes+=n}else if(p.kind==='trousers')it.push({kind:'trousers',zone:[s.dz.lo,p.ys[0]+p.h],h:Math.round(p.ys[0]-s.dz.lo),n:8,text:'8 пар штанів'});else{const l=Math.round(440*495*360*.85/1e6);it.push({kind:'basket',zone:[p.ys[0],p.ys[0]+p.h],h:p.h,n:l,text:`кошик для білизни, ${l} л`})}}
    for(const r of [...s.rails,...(s.lift?[s.lift.y]:[])]){const ry=r+12.5, below=Math.max(m.IZ,...occ.filter(o=>o[1]<=ry).map(o=>o[1])), h=Math.round(ry-below);
      const kind=h>=1500?'long':h>=950?'coat':'shirt', n=Math.floor(W/1000*30), o=Math.floor(W/1000*12);
      it.push({kind,zone:[below,ry],h,n,outer:o,text:`${n} сорочок або ${o} курток на плічках`,note:h>=1500?`довгий одяг до ${Math.round(h/10)-10} см`:h>=950?'сорочки, піджаки, куртки':'сорочки, штани навпіл'});tot.hang+=n;if(h>=1500)tot.long+=o}
    const lv=[m.IZ,...sh.map(x=>x.y+T1)], up=[...sh.map(x=>x.y),top];
    lv.forEach((lo,i)=>{const hi=up[i], g=hi-lo;if(g<150)return;if([...s.rails,...(s.valet||[]),...(s.lift?[s.lift.y]:[])].some(r=>r>lo&&r<hi))return;if(s.dz&&s.dz.lo<hi-20&&s.dz.hi>lo+20)return;
      if(i===0){const n=Math.floor(W/220);it.push({kind:'shoes',zone:[lo,hi],h:Math.round(g),n,text:`${n} пар взуття`});tot.shoes+=n}
      else if(i===lv.length-1){const n=Math.floor(W/400)*Math.max(1,Math.min(2,Math.floor((g-20)/190)));it.push({kind:'boxes',zone:[lo,hi],h:Math.round(g),n,text:`${n} коробок`});tot.boxes+=n}
      else{const p=Math.max(1,Math.floor(W/350)), q=Math.min(10,Math.floor((g-40)/25)), n=p*q;it.push({kind:'folded',zone:[lo,hi],h:Math.round(g),n,piles:p,text:`${n} складених речей`});tot.folded+=n}});
    for(const r of s.valet||[]){const ry=r+12.5, below=Math.max(m.IZ,...occ.filter(o=>o[1]<=ry).map(o=>o[1])), h=Math.round(ry-below), n=Math.floor((m.SD-60)/1000*30);it.push({kind:h>=1500?'long':h>=950?'coat':'shirt',zone:[below,ry],h,n,outer:Math.floor((m.SD-60)/1000*12),text:`${n} сорочок на висувній штанзі`,note:'плічка лицем до дверей'});tot.hang+=n}
    s.drw.forEach((y,j)=>{const l=Math.round((s.bw-2*T1)*(s.nom-2*T1)*180/1e6);it.push({kind:'drawer',zone:[y,y+330],h:200,n:l,text:`шухляда ${l} л`});tot.liters+=l});
    if(s.iron)it.push({kind:'iron',zone:[s.iron.y,s.iron.y+s.iron.h],h:140,n:1,text:'прасувальна дошка'});
    out.push({k,w:Math.round(W),items:it.sort((a,b)=>b.zone[0]-a.zone[0])});
  });
  return {sections:out,total:tot};
}
function plan(m,c){
  const n=m.n, nH=c.nH, S=[], L=m.lab, byCode=cd=>L.find(l=>l.code===cd);
  const dStand=Math.hypot(m.liftH+(m.REK?m.sideGap:0),m.liftD||m.D), /* REKORD вставлено до підйому: виступає на зазор під боковиною */ dLegs=Math.hypot(m.kt?m.liftH+10:m.H+PL,m.liftD||m.D), kt=m.kt, bigC=kt&&kt.big?(kt.big==='left'?'БЛ':'БП'):null;
  const hinges=m.doors.reduce((a,d)=>a+d.hc,0);
  const {mods,M,mc,mt}=m, lc=k=>{const q=mods.find(z=>z.a===k);return q?mc('БЛ',q):'ПР'+k}, rc=k=>{const q=mods.find(z=>z.b===k);return q?mc('БП',q):'ПР'+(k+1)};
  const pcode=p=>p[0]==='P'?'ПР'+p.slice(1):(p[0]==='L'?'БЛ':'БП')+p.slice(1);
  const panelOf=d=>d.left?lc(d.i):rc(d.i);
  const pl={};for(const d of m.doors)pl[panelOf(d)]=(pl[panelOf(d)]||0)+d.hc;
  const railPanels=[];m.sec.forEach((s,k)=>{if(s.rails.length)railPanels.push(`секція ${k+1}: ${lc(k)} і ${rc(k)}`)});
  S.push({t:'Розкладіть і промаркуйте деталі',parts:['усі'],items:[],act:[`Звірте ${L.reduce((a,l)=>a+(l.qty||1),0)} деталей зі вкладкою «Маркування».`,`Наклейте на тильний (нелицьовий) бік кожної деталі малярний скотч із кодом. Стрілкою позначте передній край, де крайка 2 мм.`,`Сколи й подряпини сфотографуйте до збирання.`,'Деталі щойно зі складу або з морозу: витримайте 48 годин у кімнаті, лежачи на рівному.',...(m.weights.heavy.length?[`Понад 25 кг, носити вдвох: ${m.weights.heavy.join(', ')}. Усього ${m.weights.total} кг.`]:[])],chk:'Кількість деталей збігається, крайка стоїть на передніх торцях.'});
  S.push({t:'Підготуйте інструмент і місце',parts:[],items:[],act:['Шуруповерт, біта-шестигранник 4 мм під конфірмати, біта PH2, рулетка, рівень 1 м, кутник, гумовий молоток, ножівка по металу для штанг, олівець, малярний скотч.','Застеліть підлогу картоном, щонайменше 3×1,5 м.'],chk:'Інструмент заряджений, біти під конфірмат і PH2 на місці.'});
  if(m.cuts.length)S.push({t:'Вирізи й отвори',parts:[...new Set(m.cuts.map(z=>z.code))],items:[],act:m.cuts.map(z=>`${z.code}: ${z.type==='hole'?`отвір Ø${mm(z.w)} мм`:z.type==='corner'?`виріз кута ${mm(z.w/10)}×${mm(z.h/10)} см`:`вікно ${mm(z.w/10)}×${mm(z.h/10)} см`} — ${z.what[0].toLowerCase()+z.what.slice(1)}; ${z.type==='corner'?'задній нижній кут':z.code.startsWith('ЗС')?`${mm(z.v)} мм від лівого краю, ${mm(z.u)} мм від низу`:z.code.startsWith('ЦК')?`${mm(z.u)} мм від лівого торця, ${mm(z.v)} мм від низу`:z.code.startsWith('С')?`${mm(z.u)} мм від лівого торця, ${mm(z.v)} мм від переднього краю`:`${mm(z.u)} мм від низу, ${mm(z.v)} мм від переднього краю`}${z.hand?' (ДВП ріжемо на місці)':''}.`).concat(['Зріз ЛДСП, який лишається відкритим, заклейте крайкою або силіконом: край плити боїться води.']),chk:'Кожен виріз звірено з розеткою, трубою чи плінтусом на об\'єкті до різання.'});
  if(hinges)S.push({t:'Прикрутіть планки петель до стінок',parts:Object.keys(pl),items:[['Планка петлі',hinges,'hw'],['Шуруп 4×16',hinges*2,'con']],act:[...Object.entries(pl).map(([p,q])=>`${p}: ${q} планок, висоти — на карті цієї деталі.`),'Робіть це до збирання, поки стінки лежать: так легше дістати.'],chk:'Кожна планка за 37 мм від переднього краю, на висотах з карти.'});
  if(m.hw.holder)S.push({t:'Прикрутіть тримачі штанг',parts:railPanels.length?[]:[],items:[['Тримач штанги',m.hw.holder,'hw'],['Шуруп 4×16',m.hw.holder*2,'con']],act:[...railPanels.map(r=>`${r}: по одному тримачу, висоти — на картах деталей.`)],chk:'Тримачі однієї секції на одній висоті: перевірте рівнем.'});
  const legsFirst=dLegs<nH-15;
  if(M>1)S.push({t:`Порядок: ${M} корпуси збираються й піднімаються по черзі`,parts:[],items:[],act:[`Кожен корпус збирайте окремо, повністю, і одразу ставте на місце: ${mods.map(q=>`корпус ${q.j+1} — секції ${q.a+1}${q.b>q.a?'–'+(q.b+1):''}, ${Math.round(q.W)} мм`).join('; ')}.`,'Головки конфірматів на стінках стику закрутіть урівень або глибше: виступ не дасть корпусам зійтися.'],chk:'Деталі розкладено по корпусах: цифра в кінці коду (БЛ1, ДХ2) — номер корпусу.'});
  for(const q of mods){
    const X=M>1?`Корпус ${q.j+1}. `:'', cL=mc('БЛ',q), dx=mc('ДХ',q), dn=mc('ДН',q), nz=mc('НЖ',q);
    const legs=m.boxes.filter(b=>b.code===nz).length;
    const rkN=m.REK?2*((q.j===0?1:0)+(q.j===M-1?1:0)):0;
    if(rkN)S.push({t:X+'Торцеві опори в боковини',parts:[cL,mc('БП',q)].filter((_,i)=>i?q.j===M-1:q.j===0),items:[['Опора торцева REKORD Tech H100 (Italiana Ferramenta)',rkN,'hw']],act:[`Вставте ${rkN} опори REKORD в отвори Ø12 у нижніх торцях боковин (за ${m.RK.v} мм від переднього й заднього краю), до упору. Регулюють уже на місці ключем S4 через отвір Ø8 зсередини, над дном.`],chk:'Опори сидять в отворах до упору, п\'ята вниз.'});
    S.push({t:X+'Зберіть основу: ліва стінка, дах і дно',parts:[cL,dx,dn],items:[['Конфірмат 7×50',6,'hw']],act:[kt?`Збираємо лицем догори: ${cL}, ${dx} і ${dn} стоять на задніх торцях, на картоні. Ззаду все врівень, спереду — ні: ${bigC?`${bigC} довша за другу боковину на ${mm(kt.side_big-kt.side)} мм, `:''}дах коротший за меншу боковину на ${mm(kt.rf)} мм, дно — на ${mm(kt.rb)} мм.`:`Збираємо лицем донизу на картоні: ${cL}, ${dx} і ${dn} стоять на передній крайці, задні торці вгорі.`,`Притисніть ${dx} і ${dn} торцями з отворами Ø5 до внутрішнього боку ${cL}.`,`Збоку, крізь ${cL}, закрутіть по 3 конфірмати в ${dx} і в ${dn}. Другий тримає деталі.`],chk:'Кути 90°: перевірте кутником.'});
    for(let k=q.a;k<=q.b;k++){
      const fx=L.filter(l=>l.sec===k&&l.fixed), right=rc(k), left=lc(k);
      S.push({t:X+`Секція ${k+1}: нерухомі полиці й ${k<q.b?'перегородка '+(k+1):'права стінка'}`,parts:[...fx.map(l=>l.code),right],items:[['Конфірмат 7×50',fx.length*6+6,'hw']],act:[...(k===q.a?[kt?'Під полиці підкладіть обрізки 10 мм: ззаду вони коротші за боковини. Перегородки ззаду врівень.':`Під полиці${m.OFF?' й перегородки':''} підкладіть обрізки: полиця глибше краю боковини на ${mm(m.OFF+10)} мм${m.OFF?`, перегородка — на ${m.OFF} мм`:''}.`]:[]),`Прикрутіть до ${left} нерухомі полиці: ${fx.map(l=>`${l.code} (${l.where.split(', ')[1]})`).join('; ')} — по 3 конфірмати в кожну.`,`Приставте ${right} до торців полиць, ${dx} і ${dn}.`,`Закрутіть крізь ${right} по 3 конфірмати в кожну полицю, у ${dx} і в ${dn}.`],chk:`${right} стоїть паралельно ${left}: виміряйте відстань угорі й унизу, різниця до 1 мм.`});
    }
    if(m.RISE)S.push({t:X+'Царга верхня',parts:['ЦВ'],items:[['Конфірмат 7×50',4,'hw']],act:[`Поставте ЦВ на дах між боковинами, лицем уперед, за ${mm((112+0)/10)} см від переднього краю даху: попереду ходитимуть ролики.`,'Закрутіть по 2 конфірмати крізь кожну боковину.'],chk:'Царга щільно лежить на даху, верх урівень з боковинами.'});
    S.push({t:X+'Перевірте діагоналі',parts:[],items:[],act:[`Виміряйте обидві діагоналі фронту: близько ${Math.round(Math.hypot(q.W,m.H))} мм.`,'Якщо різниця більша за 2 мм, підбийте корпус за довший кут гумовим молотком.'],chk:'Різниця діагоналей не більше 2 мм.'});
    const nails=Math.ceil((2*(q.W+m.H)+(q.n-1)*m.Hi+L.filter(l=>l.fixed&&l.sec>=q.a&&l.sec<=q.b).length*m.S)/110), zs=L.filter(l=>l.code.startsWith('ЗС')&&l.mod===q.j);
    S.push({t:X+'Задня стінка',parts:zs.map(l=>l.code),items:[['Цвях для ДВП 1,6×25',nails,'con']],act:[...(kt?[`Удвох переверніть корпус лицем донизу${bigC?`. Під меншу боковину підкладіть бруски ${mm(kt.side_big-kt.side)} мм`:''}.`]:[]),`Покладіть ${zs.map(l=>`${l.code} ${mm(l.L)}×${mm(l.W)} мм`).join(', ')} на корпус гладким боком усередину${zs.length>1?'; стик частин — посередині перегородки':''}.`,'Прибийте спершу 4 кути, потім по периметру кожні 100–110 мм, далі по перегородках і нерухомих полицях (наметьте їх лінією олівцем).'],chk:'Діагоналі не змінилися після прибивання.'});
    if(dStand>=nH-15)S.push({t:X+'Увага: корпус не підніметься',parts:[],items:[],act:[`Діагональ корпусу ${Math.round(dStand)} мм більша за висоту ${nH} мм. Збирайте корпус стоячи на місці або зменште висоту щонайменше на ${Math.ceil(dStand-nH+20)} мм.`],chk:''});
    const legItems=[['Ніжка регульована',legs,'hw'],['Монтажна пластина опори (Hafele 637.76.333)',legs,'hw'],['Шуруп 4×16',legs*4,'con']];
    const extra=legs>2*(q.n+1)?' Під стиком цоколя спереду — дві ніжки, по одній з кожного боку стику, осі за 50 мм від нього.':'';
    if(legs&&legsFirst)S.push({t:X+'Ніжки',parts:[nz],items:legItems,act:[`Прикрутіть ${legs} монтажних пластин і вставте в них опори: по 2 під кожною стінкою і перегородкою; передні — краєм п'яти Ø78 за ${m.legEdge} мм від переднього краю (тут стане цоколь), задні — за 31 мм від заднього краю.${extra}`],chk:'Усі ніжки викручені на однакову висоту.'});
    S.push({t:X+'Підніміть корпус',parts:[],items:[],act:['Удвох підніміть верхній край і поставте корпус на низ. Тримайте за стінки, не за полиці.',legsFirst?`Діагональ з ніжками ${Math.round(dLegs)} мм менша за висоту ${nH} мм: корпус пройде.`:`З ніжками діагональ ${Math.round(dLegs)} мм більша за висоту ${nH} мм, тож ніжки ставте після підйому.`],chk:'Корпус ніде не зачепив стелю й стіни.'});
    if(legs&&!legsFirst)S.push({t:X+'Ніжки після підйому',parts:[nz],items:legItems,act:[`Нахиліть корпус на один бік і під протилежною стороною прикрутіть монтажні пластини та вставте в них опори, потім навпаки: разом ${legs} шт.; передні — краєм п'яти Ø78 за ${m.legEdge} мм від переднього краю, задні — за 31 мм від заднього.${extra}`],chk:'Корпус стоїть на всіх ніжках.'});
  }
  if(M>1)S.push({t:'Стягніть корпуси між собою',parts:[],items:[['Стяжка міжсекційна Ø5 (пакет 36 мм)',m.hw.tie,'hw']],act:['Виставте перший корпус за рівнем ніжками, присуньте наступний і вирівняйте передні краї та верх урівень.','Стисніть стінки стику двома струбцинами через картон.',...mods.slice(1).map((q,i)=>`${mc('БП',mods[i])} + ${mc('БЛ',q)}: 6 стяжок крізь отвори Ø5 на ${m.ties[mc('R',mods[i])].map(y=>Math.round(y-PL)).join(', ')} мм від низу стінки, по дві на рівень (спереду й ззаду).`),'Гільзу вставте з одного боку, гвинт закрутіть з іншого — викруткою, без шуруповерта.'],chk:'Стик без щілини, передні краї врівень (±0,5 мм), верх обох корпусів на одному рівні.'});
  S.push({t:'Вирівняйте й закріпіть до стіни',parts:[],items:[['Кутик кріплення до стіни',2*M,'con'],['Дюбель-шуруп 6×40',4*M,'con'],['Шуруп 4×16',4*M,'con']],act:['Виставте корпус за рівнем ніжками, з однаковими зазорами по боках ніші.',...(WL.WALLS[c.wallType]?[`Стіна: ${WL.WALLS[c.wallType].name.toLowerCase()}. Замість дюбель-шурупа 6×40 беріть: ${WL.WALLS[c.wallType].korp.toLowerCase()}.`]:[]),M>1?`Прикрутіть по 2 кутики до даху кожного корпусу (${mods.map(q=>mc('ДХ',q)).join(', ')}) і до стіни дюбель-шурупами.`:'Прикрутіть 2 кутики до ДХ і до стіни дюбель-шурупами.'],chk:'Корпус не хитається, верх рівний за рівнем.'});
  S.push({t:'Цоколь',parts:m.plinth.map(z=>z.code),items:[...(m.legFront?[['Кліпса цоколя',m.legFront,'con']]:[]),...(m.hw.pc20?[['Кліпса цоколя PC20 (Italiana Ferramenta)',m.hw.pc20,'hw'],['Гвинт-тримач кліпси PC20 (Italiana Ferramenta)',m.hw.pc20,'hw']]:[])],act:[(m.hw.pc20?`Біля кожної боковини прикрутіть гвинт-тримач у внутрішній бік боковини за цоколем (місце — за кліпсою, примірявши цоколь), кліпсу PC20 закріпіть на тильному боці цоколя: разом ${m.hw.pc20} шт. `:'')+(m.legFront?`Защепніть ${m.legFront} кліпс на передні ніжки, вставте ${m.plinth.map(z=>z.code).join(', ')}.`:`Вставте ${m.plinth.map(z=>z.code).join(', ')} між боковинами, защепнувши кліпси PC20.`)+(m.pj.length?' Кожен кінець на стику тримає своя ніжка з кліпсою; торці зведіть впритул.':'')+(kt?' Попереду цоколя лишається 5,2 см під нижню напрямну: не зсувайте його вперед.':c.toFloor?' Цоколь сховається за фасадами.':'')],chk:'Цоколь рівно по всій довжині.'});
  m.sec.forEach((s,k)=>{if(!s.drw.length)return;const dr=s.drw.length,cd=j=>`С${k+1}-Ш${j}`;
    S.push({t:`Секція ${k+1}: шухляди`,parts:[`С${k+1}-ПСЛ`,`С${k+1}-ПСП`,...Array.from({length:dr},(_,j)=>[cd(j+1)+'-Б',cd(j+1)+'-ПЗ',cd(j+1)+'-ДН',cd(j+1)+'-Ф']).flat()],
      items:[['Шуруп 4×30',12+dr*4,'con'],['Напрямні кулькові 45 мм, '+s.nom+' мм, пара',dr,'hw'],['Шуруп 4×16',dr*12,'con'],['Конфірмат 7×50',dr*8,'hw'],['Цвях для ДВП 1,6×25',Math.ceil(dr*2*(s.nom+s.bw)/90),'con']],
      act:[`Прикрутіть проставки С${k+1}-ПСЛ і С${k+1}-ПСП до стінок секції, по 6 шурупів 4×30 з боку проставки.`,'Прикрутіть напрямні на проставки за лініями з карти проставки, по 6 шурупів 4×16 на кожну.',`Зберіть ${dr} коробів: боки (-Б) і перед/зад (-ПЗ), по 4 конфірмати на кут-пару. Прибийте дно (-ДН), перевіривши діагональ короба.`,'Встановіть короби на напрямні. Фасади (-Ф) прикрутіть зсередини 4 шурупами 4×30, зазор 3–4 мм між ними.'],
      chk:'Шухляди висуваються повністю й не чіпляють петлі.'});});
  if(c.prefab==='split'){ // шухляди: короб збираємо на складі, на об'єкті лише вставляємо
    for(let i=0;i<S.length;i++){const z=S[i], mt2=z.t.match(/^Секція (\d+): шухляди$/);if(!mt2)continue;
      const k=+mt2[1]-1, s=m.sec[k], dr=s.drw.length, P=`С${k+1}-`, box=z.parts.filter(p=>/-Ш\d+-(Б|ПЗ|ДН)$/.test(p));
      S.splice(i,1,{stage:'sklad',t:`Секція ${k+1}: зібрати короби шухляд`,parts:box,items:[['Конфірмат 7×50',dr*8,'hw'],['Цвях для ДВП 1,6×25',Math.ceil(dr*2*(s.nom+s.bw)/90),'con'],['Напрямні кулькові 45 мм, '+s.nom+' мм, пара',dr,'hw'],['Шуруп 4×16',dr*12,'con']],act:[`Зберіть ${dr} коробів: боки (-Б) ззовні, перед і зад (-ПЗ) між ними, по 2 конфірмати на кут.`,'Вирівняйте діагоналі, прибийте дно (-ДН).',`Розніміть напрямні: внутрішню рейку — на короб, зовнішню — на проставки ${P}ПСЛ і ${P}ПСП за лініями з карти.`],chk:'Діагоналі коробів однакові, рейки паралельні.'},
        {t:`Секція ${k+1}: встановити шухляди`,parts:[P+'ПСЛ',P+'ПСП',...z.parts.filter(p=>/-Ш\d+-Ф$/.test(p)),...box],items:[['Шуруп 4×30',12+dr*4,'con']],act:[`Прикрутіть проставки ${P}ПСЛ і ${P}ПСП з рейками до стінок, по 6 шурупів 4×30.`,'Вставте короби в рейки до клацання.','Фасади (-Ф) прикрутіть зсередини 4 шурупами 4×30, зазор 3–4 мм між ними.'],chk:z.chk});i++}
  }
  if(m.hw.rail)S.push({t:'Штанги',parts:m.sec.flatMap((s,k)=>s.rails.length?[`С${k+1}-ШТ`]:[]),items:[['Штанга',m.hw.rail,'hw']],act:[`Відріжте штанги ножівкою: довжина ${Math.round(m.S-7)} мм (ширина секції мінус 7 мм).`,'Вставте в тримачі.'],chk:'Штанга не провертається й не випадає.'});
  m.sec.forEach((s,k)=>{if(!s.iron)return;const q=s.iron;S.push({t:`Секція ${k+1}: прасувальна дошка`,parts:[...(q.spacers?[`С${k+1}-ПДЛ`,`С${k+1}-ПДП`]:[]),`С${k+1}-ПД`],items:[['Прасувальна дошка Ironfix',1,'hw'],['Шуруп 4×30',q.spacers?8:0,'con'],['Шуруп 4×16',8,'con']].filter(x=>x[1]),act:[...(q.spacers?[`Прикрутіть проставки С${k+1}-ПДЛ і С${k+1}-ПДП до стінок між полицями Г і Д, по 4 шурупи 4×30.`]:[]),...(q.rest>2?[`Під кріплення дошки з кожного боку покладіть підкладку ${mm(q.rest/2)} мм, щоб вийшла монтажна ширина 520 мм.`]:[]),`Низ механізму — на полиці С${k+1}-Г, ${mm(q.y/10)} см від підлоги. Кріпіть за інструкцією Häfele з комплекту.`],chk:'Дошка виїжджає повністю, не чіпляє двері й фіксується в розкладеному положенні.'})});
  m.sec.forEach((s,k)=>{const q=s.pull;if(q)S.push({t:`Секція ${k+1}: ${XT.PULLS[q.kind].short}`,parts:[...(q.spacers?[`С${k+1}-ПКЛ`,`С${k+1}-ПКП`]:[]),`С${k+1}-ВС`],items:[[q.name,q.n,'hw'],['Шуруп 4×30',q.spacers?12:0,'con'],['Шуруп 4×16',q.n*12,'con']].filter(x=>x[1]),act:[...(q.spacers?[`Прикрутіть проставки С${k+1}-ПКЛ і С${k+1}-ПКП до стінок, по 6 шурупів 4×30: без них блок зачепить двері й петлі.`]:[]),`Напрямні — ${q.ys.map(y=>mm(y/10)).join(', ')} см від підлоги (низ блока), обидві на одній висоті. Отвори розмітьте за шаблоном з комплекту.`,q.kind==='shoes'?'Рамку нахиліть уперед за паспортом: взуття стоїть підбором до задньої стінки.':q.kind==='basket'?'Раму кошика поставте на напрямні, тканинний мішок одягніть останнім.':'Брючницю кріпіть під полицею К, штани висять складеними навпіл.'],chk:'Блок виїжджає повністю, не чіпляє двері й сам не викочується.'});
    if(s.lift)S.push({t:`Секція ${k+1}: гардеробний ліфт`,parts:[`С${k+1}-ЛФ`],items:[[s.lift.name,1,'hw'],['Шуруп 4×30',12,'con']],act:[`Кріплення — на обидві стінки, штанга вгорі на ${mm(s.lift.y/10)} см від підлоги.`,'Навантаження до 12 кг: лише легкий одяг, без шуб.'],chk:'Штанга опускається й повертається без перекосу, плічка не чіпляють двері.'});
    if((s.valet||[]).length)S.push({t:`Секція ${k+1}: висувна штанга`,parts:[`С${k+1}-ШТ`],items:[['Штанга висувна торцева',s.valet.length,'hw'],['Шуруп 4×16',s.valet.length*4,'con']],act:['Прикрутіть до низу полиці по центру секції, вздовж глибини шафи.'],chk:'Штанга висувається повністю, плічка не чіпляють двері.'})});
  if(m.glassShelves.length)S.push({t:'Скляні полиці',parts:m.glassShelves.map(z=>z.code),items:[['Полицетримач під скло 8 мм з присоскою',m.glassShelves.length*4,'hw']],act:[`Скло ${mm(m.glassShelves[0].w)}×${mm(m.glassShelves[0].d)}×8 мм, гартоване, ${m.glassShelves[0].kg.toFixed(1).replace('.',',')} кг кожне. Беріть у рукавицях.`,'Вставте полицетримачі з гумою, покладіть скло, натисніть до присмоктування.'],chk:'Скло лежить на всіх чотирьох опорах і не дзвенить. Наліпка «гартоване» на місці.'});
  const adj=L.filter(l=>l.code.includes('-П')&&!l.fixed&&l.code.match(/-П\d/));
  if(adj.length)S.push({t:'Знімні полиці',parts:adj.map(l=>l.code),items:[['Полицетримач',adj.length*4,'hw']],act:['Вставте по 4 полицетримачі на потрібній висоті (отвори через 32 мм) і покладіть полиці.'],chk:'Полиця не хитається.'});
  if(kt){const L=kt.track_len, scr=2*(Math.ceil((L-100)/320)+1), gl=kt.system==='glatt', back=kt.doors.filter(d=>!d.front).map(d=>d.code), fr=kt.doors.filter(d=>d.front).map(d=>d.code);
    S.push({t:'Накладні двері: напрямні',parts:[],items:[['Напрямна верхня, відрізок',1,'hw'],['Напрямна нижня, відрізок',1,'hw'],['Шуруп 4×16',scr,'con']],act:[`Відріжте обидві напрямні: ${mm(L/10)} см. Задирки зніміть напилком.`,gl?'Верхню покладіть на дах, передній край урівень з переднім краєм даху.':'Верхню покладіть полицею на дах: сам профіль стає перед дахом, для нього дах і коротший на 1,85 см.','Нижню прикладіть знизу до дна, передній край урівень з краєм дна.',gl?'Шурупи ставте в отвори профілю, крайні за 5 см від торців, далі через 32 см.':`Шурупи: перший до 5 см від торця, далі не рідше ніж через 32 см. Отвір під упор у профілі — за ${mm(kt.drill_C)} мм від торця, другий ще через 160 мм.`],chk:'Напрямні паралельні й не прогинаються; доводчики й упори вставлено до навішування.'});
    S.push({t:'Накладні двері: підготувати полотна',parts:[],items:[['Комплект фурнітури '+kt.name,1,'hw'],...(gl?[['Вирівнювач дверей',2*kt.n,'hw']]:[]),['Ручка врізна',kt.n,'hw']],act:[`Полотна ${mm(kt.doors[0].w/10)}×${mm(kt.doors[0].h/10)} см, ${mm(+kt.doors[0].kg.toFixed(1))} кг кожне. Задні: ${back.join(', ')}; передні: ${fr.join(', ')}.`,'Розмітьте ролики й нижні напрямні за шаблоном з комплекту: у таблиці виробника цих отворів немає.',gl?'Поставте по 2 вирівнювачі на тильний бік кожних дверей, уздовж країв.':'На передні двері — ролики з довгими кронштейнами, на задні — з короткими.','Ручку вріжте врівень: виступ зачепить сусідні двері.'],chk:'Кожне полотно рівне: прикладіть правило 2 м, вигин до 2 мм.'});
    S.push({t:'Накладні двері: навісити',parts:kt.doors.map(d=>d.code),items:[],act:[`Удвох навісьте задні: ${back.join(', ')}. Ролики — на ближню доріжку.`,`Потім передні: ${fr.join(', ')} — на дальню.`,'Заведіть нижні напрямні в профіль, поставте запобіжники від зіскакування.','Гвинтами роликів вирівняйте висоту: низ дверей на 3 см нижче дна корпусу.'],chk:`Перекриття дверей ${mm((kt.doors[0].x+kt.doors[0].w-kt.doors[1].x)/10)} см, щілини однакові зверху й знизу, секції з шухлядами відкриваються повністю.`});
  }
    if(m.kupe){const K=m.kupe, ds=K.mods.flatMap(z=>z.doors), nv=K.mods.map(z=>M>1?'НПВ'+(z.mod+1):'НПВ'), nn=K.mods.map(z=>M>1?'НПН'+(z.mod+1):'НПН');
    const scr=K.mods.reduce((a,z)=>a+2*(Math.ceil(z.track_len/300)+1),0);
    S.push({t:'Купе: напрямні',parts:[...nv,...nn],items:[['Напрямна верхня, відрізок',nv.length,'hw'],['Напрямна нижня, відрізок',nn.length,'hw'],['Шуруп 4×16',scr,'con'],['Стопор дверей',K.hw.stopper,'hw']],act:[`Відріжте напрямні: ${K.mods.map(z=>mm(z.track_len/10)+' см').join(', ')} (проріз мінус 2 мм). Задирки зніміть напилком.`,'Верхню прикрутіть до даху врівень з передніми краями боковин, шурупи через 30 см.','Стопори вставте в нижню напрямну до того, як її прикрутите.','Нижню поки лише покладіть: її точний зсув відносно верхньої — у паспорті системи. Прикручуйте після пробної навіски дверей.'],chk:'Напрямні паралельні: відстань між ними однакова зліва, посередині й справа, різниця до 2 мм.'});
    S.push({t:'Купе: збирання дверей',parts:[],items:[['Комплект роликів',K.hw.rollers,'hw'],['Профіль-ручка',ds.length*2,'hw'],['Профіль горизонтальний',ds.length*2,'hw']],act:[...ds.map(d=>`${d.code}: ${mm(d.w/10)}×${mm(d.h/10)} см, наповнення ${d.fill==='mirror'?'дзеркало':'ЛДСП 10 мм'} ${mm(d.fw/10)}×${mm(d.fh/10)} см.`),'Покладіть наповнення на картон, набийте вертикальні профілі гумовим молотком через брусок, потім верхній і нижній горизонтальні.','Стягніть кути гвинтами комплекту, поставте ролики, наклейте шлегель у паз ручки.'],chk:'Діагоналі кожної рамки однакові, різниця до 2 мм.'});
    S.push({t:'Купе: навісити двері',parts:ds.map(d=>d.code),items:[],act:[`Спершу двері задньої колії: ${ds.filter(d=>d.track).map(d=>d.code).join(', ')}; потім передньої: ${ds.filter(d=>!d.track).map(d=>d.code).join(', ')}.`,'Нахиліть двері верхом до себе, заведіть верх у верхню напрямну, підніміть до упору, натисніть нижні ролики й опустіть на рейку.','Гвинтом нижнього ролика вирівняйте двері: край ручки по всій висоті прилягає до боковини.','Прикрутіть нижню напрямну, виставте стопори.'],chk:`Перекриття дверей ${K.mods.map(z=>mm(z.overlap/10)+' см').join(', ')}, двері ходять без заїдань, секції з шухлядами відкриваються повністю.`});
    if(m.F)S.push({t:'Фальшпанель верхня',parts:[...m.fan.map(z=>z.code),...L.filter(l=>/^ПЛ\d/.test(l.code)).map(l=>l.code)],items:[['Кутик кріплення до стіни',3*m.fan.length,'con'],['Шуруп 4×16',12*m.fan.length,'con'],m.fan.length>1?['Шуруп 4×30',4*(m.fan.length-1),'con']:null].filter(Boolean),act:['Заміряйте відстань від даху до стелі в 3 точках, підріжте панель за найменшим заміром мінус 2 мм.',...(m.fan.length>1?['З\'єднайте частини планкою зсередини: по 2 шурупи 4×30 у кожну.']:[]),'Прикрутіть по 3 кутики на частину до даху, врівень з передніми краями боковин.'],chk:'Панель щільно до стелі, врівень з корпусом.'});
  }
  if(m.fillers.length)S.push({t:'Добірні планки',parts:m.fillers.map(z=>z.code),items:[['Шуруп 4×30',m.fillers.length*4,'con']],act:['Притисніть планку до стіни врівень з фасадом корпусу, проведіть олівцем уздовж стіни через брусок: лінія повторить кривизну.','Зріжте лобзиком з боку стіни (запас 20 мм), стесану крайку зачистіть бруском.','Прикрутіть зсередини крізь боковину, 4 шурупи 4×30 на планку. Щілину до 2 мм закрийте акрилом у тон.'],chk:'Зазор до стіни рівний по всій висоті, планка врівень з корпусом.'});
  if(m.doors.length){const full=m.hw.hingeFull,half=m.hw.hingeHalf,ins=m.hw.hingeInset,alu=m.hw.hingeAlu,wood=m.doors.filter(d=>!d.fill);
    S.push({t:'Фасади',parts:m.doors.map(d=>'Ф'+(d.i+1)),items:[full||!(ins||alu)?['Петля накладна'+(m.push?' без пружини':''),full,'hw']:null,ins?['Петля вкладна',ins,'hw']:null,alu?['Петля під алюмінієву рамку',alu,'hw']:null,half?['Петля напівнакладна'+(m.push?' без пружини':''),half,'hw']:null,['Шуруп 4×16',hinges*2,'con'],m.push?['Push-to-open',m.hw.push,'hw']:['Ручка',m.doors.length,'hw'],m.push?['Шуруп 4×16',m.hw.push*2,'con']:['Відбійник самоклейний',m.doors.length*2,'con']].filter(Boolean),
      act:[...(wood.length?['Вставте петлі в чашки Ø35 і прикрутіть 2 шурупами 4×16 кожну.']:[]),...(alu?['Петлі скляних фасадів прикрутіть до рамки гвинтами з комплекту, скло не чіпайте.']:[]),...m.doors.map(d=>`Ф${d.i+1}: ${d.hc} петель ${d.fill?'під рамку':m.INSET?'вкладних':d.outer?'накладних':'напівнакладних'}, навісити на ${panelOf(d)}.`),'Клацніть петлі на планки (CLIP).',m.push?`TIP-ON (${m.pushLong?'довга версія':'коротка версія'}) на адаптерних планках біля вільного краю дверей: ${m.doors.map(d=>`Ф${d.i+1} — на ${pcode(d.push.panel)}, ${Math.round(d.push.y)} мм від підлоги`).join('; ')}. Blum радить ставити TIP-ON не далі ~300 мм від місця, куди натискають; пробний монтаж обов'язковий.`:'Прикрутіть ручки й наклейте відбійники.'],chk:''});
    if(m.F)S.push({t:'Фальшпанель верхня',parts:[...m.fan.map(z=>z.code),...L.filter(l=>/^ПЛ\d/.test(l.code)).map(l=>l.code)],items:[['Кутик кріплення до стіни',3*m.fan.length,'con'],['Шуруп 4×16',12*m.fan.length,'con'],m.fan.length>1?['Шуруп 4×30',4*(m.fan.length-1),'con']:null].filter(Boolean),act:m.fan.length>1?['Заміряйте відстань від даху до стелі в 3 точках на кожну частину; підріжте всі частини на ОДНУ висоту — за найменшим заміром мінус 2 мм (деталі мають запас +30 мм).',`Складіть ${m.fan.map(z=>z.code).join(' + ')} лицем донизу впритул; на стик зсередини прикрутіть планку (${L.filter(l=>/^ПЛ\d/.test(l.code)).map(l=>l.code).join(', ')}): по 2 шурупи 4×30 у кожну частину.`,'Прикрутіть по 3 кутики на кожну частину до даху і до фальшпанелі зсередини, врівень з фасадами. Стик має стати над зазором між фасадами.']:['Заміряйте відстань від ДХ до стелі в 3 точках; підріжте ФВ по найменшому заміру мінус 2 мм (деталь має запас +30 мм).','Прикрутіть 3 кутики до ДХ і до ФВ зсередини, ФВ — врівень з фасадами.'],chk:'ФВ щільно до стелі, зазори з фасадами 3 мм.'});
    S.push({t:'Регулювання фасадів',parts:[],items:[],act:['Гвинтами петель виставте зазор 3 мм між фасадами й рівний верх.',m.push?'Підкрутіть push-to-open, щоб двері відкривалися легким натисканням і щільно закривалися.':'Перевірте, що двері зачиняються без удару.'],chk:'Зазори однакові по всій висоті.'});}
  if(c.prefab==='split'){
    const i=S.findIndex(z=>z.t==='Фасади');
    if(i>=0){const z=S[i], n=m.doors.reduce((a,d)=>a+d.hc,0);
      S.splice(i,1,{stage:'sklad',t:'Петлі на фасади',parts:z.parts,items:z.items.filter(x=>/^Петля/.test(x[0])).concat([['Шуруп 4×16',n*2,'con']],m.push?[]:z.items.filter(x=>x[0]==='Ручка')),act:['Вставте петлі в чашки Ø35 і прикрутіть 2 шурупами 4×16 кожну.',...(m.push?[]:['Прикрутіть ручки.']),'Складіть фасади парами лицем до лиця, між ними — плівка.'],chk:'Петлі рівно до краю фасаду, шурупи не проходять крізь лице.'},
        {t:'Навісити фасади',parts:z.parts,items:z.items.filter(x=>/^Push|^Відбійник/.test(x[0])).concat(m.push?[['Шуруп 4×16',m.hw.push*2,'con']]:[]),act:z.act.filter(a=>!/^Вставте петлі/.test(a)),chk:z.chk})}
    for(const z of S)if(!z.stage)z.stage=/^(Розкладіть і промаркуйте|Прикрутіть планки|Прикрутіть тримачі|Купе: збирання дверей)/.test(z.t)?'sklad':'obiekt';
    const a=S.filter(z=>z.stage==='sklad'), b=S.filter(z=>z.stage!=='sklad');S.length=0;S.push(...a,...b);
  }
  S.push({stage:c.prefab==='split'?'obiekt':undefined,t:'Фініш',parts:[],items:[['Заглушка конфірмата',Math.ceil(m.hw.conf*.6),'hw']],act:['Вставте заглушки на видимі головки конфірматів.','Зніміть захисну плівку, приберіть стружку, протріть поверхні.','Зніміть малярний скотч із кодами.'],chk:'Всі двері й шухляди ходять вільно, нічого не скрипить.'});
  return S;
}

const LED=require('./led.js'), CUT=require('./cutting.js');
const DEF={nW:1740,nH:2580,nD:600,nS:3,secs:['long','drawers','shelves','long','shelves'],doors:'1',open:'push',decC:'oak',decF:'cash',pC:3300,pF:3300,pH:700,lvl:'1',sCut:29.16,sEdge:61.98,mE2:15,sDrill:8.82,sCup:24.96,sDel:600,coef:1.8,asm:12,usd:42,toFloor:true,sidesF:true,base:'sides',topF:90,tier:'m',kerf:4,doorKgM2:12.6,useStock:false,remL:300,remW:100,remP:40};
function run(spec){
  const c=Object.assign({},DEF,spec.config||spec);
  if(spec.tier_preset&&TIERS[spec.tier_preset]){const t=TIERS[spec.tier_preset];c.tier=spec.tier_preset;for(const k of ['lvl','pC','pF','sEdge','open'])if(!(spec.config&&k in spec.config))c[k]=t[k];}
  cfg=c; stock=(spec.stock||[]);
  const prof=CUT.profile(c), errors=[];
  if(!prof.sheet)errors.push(`Постачальник «${prof.name}»: задайте supplier_profile.sheet [довжина, ширина], trim і kerf.`);
  SW=(prof.sheet||[2800,2070])[0];SH=(prof.sheet||[2800,2070])[1];TRIM=prof.trim!=null?prof.trim:10;
  if(c.kerf==null&&prof.kerf!=null)c.kerf=prof.kerf;
  if(Array.isArray(c.secs)&&c.secs.length<+c.nS)errors.push(`secs описує ${c.secs.length} секцій, а nS = ${c.nS}: задайте тип кожної секції.`);
  const m=build(c), r=estimate(c,m), steps=plan(m,c);
  errors.push(...new Set(m.errs));
  let L=null;
  if(c.led&&c.led.preset){c.led=XT.ledPreset(c,m);errors.push(...m.errs.filter(e=>/^led\.preset/.test(e)))}
  if(c.led){
    const anchors={}, sxk=m.sx, dk=k=>'Дах'+m.mt(m.mods.find(q=>k>=q.a&&k<=q.b)), lpn=k=>{const q=m.mods.find(z=>z.a===k);return q?'Боковина ліва'+m.mt(q):`Перегородка ${k}`}, top=m.IZ+m.Hi;
    m.sec.forEach((s,k)=>{
      anchors[`С${k+1}:top`]={len:m.S,panel:dk(k),cablePanel:dk(k),x:sxk(k)+m.S/2,y:top,z:-m.D/2,label:`секція ${k+1}, під дахом`};
      anchors[`С${k+1}:side`]={len:m.Hi,panel:lpn(k),cablePanel:dk(k),switchPanel:dk(k),x:sxk(k),v:true,y:m.IZ+m.Hi/2,z:-m.OFF-40,label:`секція ${k+1}, вертикально біля лівої стінки`};
      const rpn=k=>{const q=m.mods.find(z=>z.b===k);return q?'Боковина права'+m.mt(q):`Перегородка ${k+1}`}, dr=m.doors.find(d=>d.i===k), cutH=l=>m.Hi-(dr&&dr.left===l?80*dr.hc:0), nt=l=>dr&&dr.left===l?`, розрізати біля ${dr.hc} петель`:'';
      if(m.INS){anchors[`С${k+1}:side`].len=cutH(true);anchors[`С${k+1}:side`].label+=nt(true)}
      anchors[`С${k+1}:sideR`]={len:cutH(false),panel:rpn(k),cablePanel:dk(k),switchPanel:dk(k),x:sxk(k)+m.S,v:true,y:m.IZ+m.Hi/2,z:-m.OFF-15,label:`секція ${k+1}, вертикально біля правої стінки${nt(false)}`};
      s.shelves.forEach((h,i)=>{anchors[`С${k+1}:shelf${i+1}`]={len:m.S,panel:`Полиця С${k+1} на ${Math.round(h.y)} мм`,cablePanel:lpn(k),switchPanel:dk(k),x:sxk(k)+m.S/2,y:h.y,z:-m.OFS-20,label:`секція ${k+1}, під полицею на ${Math.round(h.y)} мм`}});
      if(s.rails.length)anchors[`С${k+1}:rail`]={len:m.S,panel:'Штанга',cablePanel:dk(k),switchPanel:dk(k),x:sxk(k)+m.S/2,y:s.rails[0],z:-m.D/2,label:`секція ${k+1}, штанга`};
    });
    const psuAt=c.led.psuAt||{x:m.W/2,y:m.IZ+m.Hi+T+20,z:-m.D/2};
    const lw=[];L=LED.plan(c.led,anchors,psuAt,lw);m.warn.push(...lw,...L.errors.map(e=>'LED: '+e));
    // отвори під LED — до збирання корпусу, стрічка й блок — до навішування дверей
    {const [h,...rest]=LED.steps(L), at=re=>steps.findIndex(s=>re.test(s.t));
      if(h){const i=at(/^(Зберіть основу|Підготуйте інструмент і місце|Корпус 1)/);steps.splice(i>0?i:1,0,h)}
      const j=at(/^(Фасади|Навісити фасади|Навісіть фасади|Купе: навісити|Накладні двері: навісити)/);steps.splice(j>0?j:steps.length-1,0,...rest)}
    const lp=c.ledPrices||{}, ledDef=new Set(), lpr=(k,d)=>{if(lp[k]!=null)return +lp[k];ledDef.add(k);return d};
    L.items=[
      ['LED-стрічка '+L.voltage+' В, котушка '+(c.led.reelM||5)+' м',L.hw.strip_reels,lpr('reel',600)],
      ['Профіль алюмінієвий, хлист '+L.hw.profile_bar_mm+' мм',L.hw.profile_bars,lpr('profile',250)],
      ['Заглушки профілю (пара)',L.hw.profile_pieces,lpr('plugs',20)],
      ...L.psus.map(p=>['Блок живлення '+p.V+' В '+p.W+' Вт',1,lpr('psu'+p.W,p.W*6)]),
      ...L.switches.map(s=>[s.name,1,lpr('sw_'+s.switch,250)]),
      ['Кабель 2×0,75, м',L.hw.cable_m,lpr('cable',25)],
      ['Розподільник на 6 виходів',L.hw.distributor,lpr('distributor',300)]].filter(x=>x[1]>0);
    L.pricesDefault=[...ledDef];
    const ls=L.items.reduce((a,x)=>a+x[1]*x[2],0);
    if(L.items.length){r.rows.splice(r.rows.length-1,0,['LED-підсвітка',L.items.length+' поз.',ls]);r.cost+=ls;r.price=r.cost*c.coef;r.asm=r.price*c.asm/100;r.profit=r.price-r.cost-r.asm}
  }
  last={m,r,steps,cfg:c};
  const E={0:0,1:.5,2:2};
  const labels=m.lab.map(l=>Object.assign({},l,{saw_L:l.L-E[l.e[2]]-E[l.e[3]],saw_W:l.W-E[l.e[0]]-E[l.e[1]],qty:l.qty||1}));
  const sheetOut=sh=>sh.map(s=>({remnant:!!s.rem,w:s.w,h:s.h,trim:s.trim,placed:s.placed.map(p=>({x:p.x,y:p.y,w:p.w,h:p.h,name:p.p.name})),free:s.free}));
  const csv=mats=>m.parts.filter(p=>mats.includes(p.mat)).map(p=>[p.sL,p.sW,p.qty,...p.e].join(';')).join('\n');
  return {
    config:c,
    errors, led:L?Object.assign({},L,{items:undefined}):null, led_items:L?L.items.map(x=>({name:x[0],qty:x[1],price:x[2]})):[], led_prices_default:L?L.pricesDefault:[],
    geometry:{sheet:[SW,SH],trim:TRIM,W:m.W,H:m.H,D:m.D,S:m.S,Hi:m.Hi,n:m.n,SD:m.SD,IZ:m.IZ,PL,T,F:m.F,sides_to_floor:m.SF,lift_height:m.liftH,...(m.kt?{lift_depth:m.liftD,top_rise:m.RISE}:{}),side_floor_gap:m.sideGap,kerf:c.kerf||4,push_long:!!m.pushLong,partition_depth:m.PD,door_zone:m.OFF,shelf_inset:m.INS,back_gap:m.GB,free_top:m.FREE,fillers:m.fillers,modules:m.mods.map(q=>({first:q.a,last:q.b,x:q.X,W:q.W})),plinth:m.plinth.map(z=>({code:z.code,x:z.x,L:z.L})),top_panel:m.fan.map(z=>({code:z.code,x:z.x,L:z.L}))},
    overlay:m.kt, sliding:m.kupe, sliding_items:r.kp?r.kp.rows.map(x=>({name:x[0],qty:x[1],price:x[2]})):[],
    boxes:[...m.boxes.map(b=>({...(b.door?{door:true}:{}),code:b.code||'',name:b.name,x:b.x,y:b.y,z:b.z,w:b.w,h:b.h,d:b.d,mat:b.mat})),...m.anims.filter(a=>a.type==='drawer').flatMap(a=>a.g.items.map(b=>({code:b.code||'',name:'Шухляда',x:b.x,y:b.y,z:b.z,w:b.w,h:b.h,d:b.d,mat:b.mat}))),...m.doors.map(d=>({code:'Ф'+(d.i+1),name:'Фасад',x:d.x,y:d.y,z:d.z||0,w:d.w,h:d.h,d:T,mat:d.fill?'G':'F',door:true}))],
    sections:m.sec.map((s,k)=>({k,shelves:s.shelves,rails:s.rails,iron:s.iron||null,pull:s.pull||null,lift:s.lift||null,valet:s.valet||[],drawer_zone:s.dz,drawers:s.drw,box_width:s.bw,nominal:s.nom||0})),
    doors:m.doors.map(d=>({i:d.i,x:d.x,y:d.y,w:d.w,h:d.h,left:d.left,hinges_count:d.hc,outer:d.outer,hinges_y:d.hinges,weight_kg:d.kg,push:d.push||null,...(d.fill?{fill:d.fill}:{}),...(d.z?{inset:true}:{})})),
    parts:m.parts.map(p=>({name:p.name,L:p.L,W:p.W,saw_L:p.sL,saw_W:p.sW,qty:p.qty,mat:p.mat,edges:p.e})),
    labels, hardware_counts:m.hw, holes:m.holes, cups:m.cups,
    cuts:m.cuts, glass:{doors:m.glassDoors,shelves:m.glassShelves}, weights:m.weights, risks:m.risks, questions:XT.questions(m,c),
    capacity:capacity(m), fit:m.fit||{hinge:null,slide:null}, hinge:c.hinge?Object.assign({id:c.hinge},HINGES[c.hinge]):null,
    drill:m.dp.pieces.map(p=>({name:p.name,code:p.code||'',qty:p.qty,L:p.L,W:p.W,holes:p.h,edge_holes:p.edge})),
    sheets:{oversize:[...overOf(r.sC),...overOf(r.sF),...overOf(r.sH),...overOf(r.sK)].map(p=>({name:p.name,L:p.sL,W:p.sW})),corpus:sheetOut(r.sC),fronts:sheetOut(r.sF),hdf:sheetOut(r.sH),doors10:sheetOut(r.sK),new_corpus:nNew(r.sC),new_fronts:nNew(r.sF)},
    remnants:r.an.map(a=>({name:a.name,decor:a.dec.id,new_sheets:a.n,last_use:a.use,overpay:a.overpay,usable:a.lo.map(x=>({L:x.L,W:x.W})),usable_value:a.val,plus_one_loss:a.plusOne,saved_sheets:a.saved})),
    hardware_prices_default:r.hwDefault,
    hardware:r.hwRows.map(x=>({name:x[0],qty:x[1],price:x[2]})),
    consumables:r.conRows.map(x=>({name:x[0],qty:x[1],price:x[2]})),
    steps:steps.map(s=>({title:s.t,stage:s.stage||(c.prefab==='split'?'obiekt':null),parts:s.parts,items:s.items.map(i=>({name:i[0],qty:i[1],kind:i[2]})),actions:s.act,check:s.chk})),
    cost:{rows:r.rows.map(x=>({name:x[0],amount:x[1],uah:x[2]})),total:r.cost,client_price:r.price,assembly:r.asm,profit:r.profit,usd_rate:c.usd},
    cutting:CUT.build(m.parts.map(p=>({code:'',name:p.name,L:p.L,W:p.W,saw_L:p.sL,saw_W:p.sW,qty:p.qty,mat:p.mat,edges:p.e})),c,{C:r.dC.name,F:r.dF.name,K:r.dF.name,H:'ДВП'}),
    viyar_csv:{corpus:csv(r.sameDecor?['C','F']:['C']),fronts:r.sameDecor?'':csv(['F']),hdf:csv(['H'])},
    warnings:m.warn
  };
}
let last=null;
function getLast(){return last}
function setDeep(v){DEEP=v}
function setCut(o){if(o.sheet){SW=o.sheet[0];SH=o.sheet[1]}if(o.trim!=null)TRIM=o.trim;if(o.kerf!=null)KERF=o.kerf;if(o.cfg)cfg=o.cfg;stock=o.stock||[]}
module.exports={getLast,HINGES,SLIDE,TOPRUN,capacity,build,estimate,plan,setDeep,run,DEF,TIERS,DECORS,pack,nNew,leftovers,overOf,setCut,HW};
if(require.main===module){
  const fs=require('fs');const spec=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const out=run(spec);const dst=process.argv[3];
  if(dst)fs.writeFileSync(dst,JSON.stringify(out,null,1));else process.stdout.write(JSON.stringify(out,null,1));
}

},
'./scene.js':function(module,exports,require,window){// Спільне для тумб і шаф: розкладає результат рушія на окремі плити з ролями — для 3D, скелета й гайду.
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

},
'./entourage.js':function(module,exports,require,window){// Стаффаж креслень: одяг, взуття, речі, люди. Власні контури, одиниці — мм, вісь y вниз.
// Кожна функція повертає SVG-групу; t — колір заливки (щоб ближче перекривало дальше).
(function(root){
const g=(x,y,s,flip,body)=>`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(flip?-s:s).toFixed(3)} ${s.toFixed(3)})">${body}</g>`;
const P=(d,f)=>`<path d="${d}" fill="${f||'none'}"/>`;
const HANGER='M0 6C-2 -12 20 -16 22 0C24 16 3 18 3 40';
const btn=(xs)=>xs.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4.5" fill="none"/>`).join('');
const C={
 shirt:(t,L)=>P(HANGER)+P(`M-26 62C-58 72 -96 82 -114 104C-134 132 -148 300 -152 440C-153 500 -150 560 -147 616L-110 620C-108 520 -100 400 -88 296C-90 420 -99 560 -98 ${L-34}C-74 ${L-6} -44 ${L+8} -12 ${L-4}C18 ${L-14} 56 ${L-2} 84 ${L-36}C88 600 84 430 80 296C90 390 100 510 104 604L136 594C138 500 128 280 112 150C106 116 92 98 78 90C58 80 40 72 26 62C12 82 -12 82 -26 62Z`,t)
  +P('M-26 62L-38 96L-8 112L4 82M26 62L34 94L10 112L4 82')+P(`M-4 112C2 300 -2 520 2 ${L-8}M12 112C18 300 14 520 16 ${L-10}`)+btn([[7,170],[9,260],[8,350],[7,440],[8,530]])+P(`M-62 176C-70 320 -58 470 -68 ${L-90}M54 168C62 300 48 450 58 ${L-120}M-34 420C-40 520 -30 600 -36 ${L-50}M-124 200C-118 300 -128 380 -122 480M112 220C116 320 110 420 118 520M-150 574L-110 580M101 562L137 552M30 180h34v44q-17 14 -34 0z`),
 jacket:(t,L)=>P(HANGER)+P(`M-28 60C-66 68 -108 80 -126 104C-148 140 -160 330 -162 470C-163 540 -160 600 -156 652L-112 656C-108 540 -100 420 -92 310C-92 450 -104 600 -106 ${L-10}C-70 ${L+6} -40 ${L+4} 0 ${L-2}C40 ${L+6} 70 ${L-4} 98 ${L-22}C98 600 92 440 88 306C98 420 106 540 110 638L148 628C150 520 138 280 122 146C116 114 100 94 82 86C60 76 44 68 28 60C12 74 -12 74 -28 60Z`,t)
  +P(`M-28 60C-44 90 -52 120 -56 150L-34 164L-46 182C-32 240 -10 300 6 352C16 300 34 240 44 178L32 162L52 146C48 118 40 88 28 60`)+P(`M6 352C10 500 4 640 8 ${L-4}`)+btn([[-10,392],[-9,470]])+P(`M-86 520L-34 528L-35 552L-87 544ZM40 526L86 516L87 540L41 550ZM-72 240C-80 380 -66 520 -78 ${L-80}M64 230C72 380 58 480 70 500M-134 210C-128 330 -138 440 -132 560M124 240C130 340 122 460 130 560`)+btn([[-150,628],[-138,630],[132,618]]),
 coat:(t,L)=>P(HANGER)+P(`M-30 58C-70 66 -114 78 -132 106C-154 150 -168 340 -170 500C-171 570 -168 640 -164 690L-116 694C-112 560 -104 430 -96 320C-96 520 -118 800 -124 ${L-14}C-80 ${L+8} -44 ${L-6} -4 ${L}C40 ${L+8} 82 ${L-6} 116 ${L-28}C112 800 98 520 92 316C102 440 112 570 116 676L156 666C158 540 144 290 128 150C120 112 104 92 86 84C62 72 46 66 30 58C12 72 -12 72 -30 58Z`,t)
  +P(`M-30 58C-56 90 -70 130 -72 176L-40 196L-52 218C-36 280 -14 330 4 372C18 320 36 270 50 212L38 192L66 170C62 128 50 88 30 58`)+P(`M4 372C10 620 0 860 4 ${L-2}`)+btn([[-20,420],[-20,520],[-21,620],[28,416],[29,516],[30,616]])+P(`M-94 600L-40 612L-42 640L-96 628ZM-80 260C-90 480 -84 760 -104 ${L-70}M70 250C80 460 74 740 92 ${L-90}M-50 700C-56 860 -50 980 -62 ${L-40}M48 690C52 840 46 960 56 ${L-60}M-142 230C-134 360 -146 480 -138 600M132 250C138 360 130 480 138 600`),
 dress:(t,L)=>P(HANGER)+P(`M-30 60L-96 92C-100 104 -100 116 -94 128C-78 150 -72 200 -72 250C-74 320 -80 360 -74 410C-104 620 -140 900 -156 ${L-20}C-120 ${L+10} -90 ${L-16} -58 ${L}C-24 ${L+16} 6 ${L-12} 40 ${L}C74 ${L+12} 106 ${L-14} 142 ${L-34}C126 880 92 620 66 408C72 350 64 310 64 246C64 196 70 148 84 124C90 112 90 102 84 90L30 60C20 104 -20 104 -30 60Z`,t)
  +P(`M-74 410C-30 424 24 422 66 408M-73 392C-30 406 24 404 65 390M-40 424C-60 640 -92 900 -104 ${L-24}M-14 424C-22 640 -44 900 -46 ${L-20}M14 424C16 640 10 900 14 ${L-18}M42 418C58 640 76 880 90 ${L-30}M-50 150C-44 220 -50 300 -46 380M40 146C36 220 42 300 38 380M-34 100C-20 126 22 126 34 100`),
 trousers:(t,L)=>P(HANGER)+P('M3 40L-92 112H98Z')+P(`M-80 112C-84 300 -78 500 -82 ${L}C-60 ${L+6} -40 ${L-4} -18 ${L+2}C-12 500 -4 300 2 150C6 300 12 500 16 ${L-8}C38 ${L-2} 60 ${L-12} 82 ${L-10}C84 480 86 300 84 112Z`,t)+P(`M-52 118C-56 300 -46 480 -50 ${L-6}M50 118C54 300 44 480 50 ${L-20}M-80 128H84M2 150C0 135 2 128 2 112`),
 hoodie:(t,L)=>P(HANGER)+P(`M-34 58C-70 70 -110 86 -128 112C-150 150 -164 320 -164 450C-164 510 -160 570 -154 620C-140 628 -124 628 -112 622C-108 510 -104 410 -94 310C-94 420 -100 540 -98 ${L-50}C-98 ${L-20} -92 ${L} -84 ${L+4}C-30 ${L+14} 30 ${L+12} 78 ${L-4}C86 ${L-12} 88 ${L-40} 88 ${L-60}C90 540 88 420 84 306C94 400 104 510 108 606C120 612 134 608 146 600C148 480 138 280 122 150C114 116 96 96 78 88C60 78 48 66 34 58Z`,t)
  +P(`M-34 58C-62 30 -56 -2 -20 6C-4 12 6 14 18 8C56 -4 62 34 34 58C26 100 -22 104 -34 58ZM-30 56C-20 76 20 76 30 56M-10 98C-14 140 -10 170 -14 196M12 98C16 136 12 160 14 184M-98 ${L-46}C-40 ${L-32} 40 ${L-36} 88 ${L-56}M-62 430L-44 370H40L58 424V520H-62ZM-156 586C-142 594 -124 594 -112 588M106 572C120 576 136 572 146 566M-66 180C-74 260 -64 320 -70 366M64 176C72 250 60 310 66 360`)};
const LEN={shirt:740,jacket:790,coat:1130,dress:1230,trousers:700,hoodie:680};
function garment(k,x,y,s,flip,t,len){return g(x,y,s,flip,C[k](t,len||LEN[k]))}
// ряд одягу на штанзі: w — ширина секції, h — вільна висота
function hung(x,y,w,h,t,seed){
  const sets=h>=1450?['coat','dress','jacket','dress','shirt','coat','jacket']:h>=1000?['jacket','shirt','hoodie','jacket','shirt','trousers','shirt']:['shirt','trousers','hoodie','shirt','jacket','trousers','shirt'];
  const n=Math.max(3,Math.round((w-300)/58)), o=[];for(let i=0;i<n;i++){const k=sets[(i+seed)%sets.length], s=.9+((i*7+seed*3)%5)*.022, max=(h-60)/s;o.push(garment(k,x+172+i*(w-332)/(n-1),y,s,false,t,Math.min(LEN[k]+((i*37+seed*11)%60)-30,max)))}return o.join('')}
function stack(x,yb,w,n,hmax,t,seed){let y=yb,o='';const th=Math.min(29,(hmax-14)/n);for(let i=0;i<n;i++){const h=th*(.86+((i*5+seed)%4)*.09), a=((i*13+seed*7)%5)*4, b=((i*11+seed*3)%4)*5, X=x+a, W=w-a-b;y-=h;const r=h*.48;
  o+=P(`M${(X+r).toFixed(1)} ${y.toFixed(1)}C${(X+W*.35).toFixed(1)} ${(y-2.5).toFixed(1)} ${(X+W*.7).toFixed(1)} ${(y+2).toFixed(1)} ${(X+W-6).toFixed(1)} ${y.toFixed(1)}q6 1 6 6V${(y+h-5).toFixed(1)}q0 5 -6 5H${(X+r).toFixed(1)}c${(-r*1.35).toFixed(1)} 0 ${(-r*1.35).toFixed(1)} ${(-h).toFixed(1)} 0 ${(-h).toFixed(1)}Z`,t)+P(`M${(X+W).toFixed(1)} ${(y+h*.5).toFixed(1)}C${(X+W*.7).toFixed(1)} ${(y+h*.44).toFixed(1)} ${(X+W*.4).toFixed(1)} ${(y+h*.6).toFixed(1)} ${(X+r*.9).toFixed(1)} ${(y+h*.5).toFixed(1)}`)}return o}
function box(x,yb,w,h,t){const l=h*.22;return P(`M${x+7} ${yb}V${yb-h+l}H${x+w-7}V${yb}Z`,t)+P(`M${x} ${yb-h}H${x+w}V${yb-h+l}H${x}Z`,t)+P(`M${x+w/2-42} ${yb-h*.5}h84v34h-84zM${x+w/2-26} ${yb-h*.5+34}q26 20 52 0`)}
const SH={
 sneaker:t=>P('M4 -20C-4 -58 4 -92 12 -108C32 -98 60 -98 78 -110C94 -86 132 -64 178 -56C228 -48 268 -42 272 -20Z',t)+P('M0 -20C40 -14 200 -14 274 -20C278 -8 272 0 262 0H12C0 0 -4 -10 0 -20Z',t)+P('M86 -100L112 -112M100 -88L128 -100M116 -78L144 -90M134 -70L160 -80M212 -50C202 -40 202 -28 208 -18M14 -72C40 -62 60 -60 82 -40C100 -28 130 -24 150 -20M12 -108C8 -116 18 -122 24 -116'),
 boot:t=>P('M10 -20C2 -90 14 -160 6 -236C38 -228 78 -230 108 -240C106 -190 104 -150 120 -124C150 -96 232 -98 246 -20Z',t)+P('M2 -20H250V-4Q248 0 240 0H96L88 -8H70V0H10Q2 0 2 -8Z',t)+P('M106 -206L74 -196M104 -180L74 -170M108 -154L76 -144M118 -130L88 -116M136 -112L108 -96M74 -230C72 -180 70 -130 92 -96C120 -72 150 -70 176 -84M20 -236V-256H40V-234M190 -88C180 -66 182 -40 190 -20'),
 pump:t=>P('M8 0H20C22 -34 28 -62 38 -76C66 -52 96 -18 140 -8C180 0 226 0 240 -6C250 -22 214 -36 182 -42C132 -52 86 -96 28 -118C10 -112 4 -84 8 -60Z',t)+P('M28 -118C40 -104 40 -90 38 -76M182 -42C150 -40 120 -52 96 -70')};
function pair(k,x,yb,t,flip){const s=k==='boot'?.86:.8;return g(x+(flip?250*s:0)+26,yb-7,s*.97,flip,SH[k](t))+g(x+(flip?250*s:0),yb,s,flip,SH[k](t))}
function iron(x,yb,w,t){return P(`M${x+20} ${yb-52}H${x+w-120}C${x+w-50} ${yb-52} ${x+w-10} ${yb-44} ${x+w-10} ${yb-34}C${x+w-10} ${yb-24} ${x+w-60} ${yb-20} ${x+w-120} ${yb-20}H${x+20}Z`,t)+P(`M${x+20} ${yb-34}H${x+w-14}M${x+50} ${yb-20}V${yb}M${x+w-170} ${yb-20}V${yb}M${x+30} ${yb-8}H${x+w-150}`)}
const FIG={
 // вага на одній нозі, коліно другої розслаблене; обличчя без рис — як у стафажі архітектурних креслень
 woman:t=>P('M-66 -1060C-96 -980 -112 -900 -110 -800C-108 -640 -104 -460 -118 -250C-122 -180 -128 -110 -132 -44C-104 -34 -64 -34 -34 -42C-26 -180 -14 -320 -2 -460C4 -560 8 -680 6 -800Z',t)
  +P('M-2 -830C16 -690 34 -560 42 -440C54 -300 70 -170 86 -46C114 -36 150 -38 176 -48C164 -200 146 -330 132 -480C122 -620 118 -760 108 -890C102 -960 90 -1010 72 -1060C20 -1050 -30 -1050 -66 -1060Z',t)
  +P('M-126 -44C-140 -30 -152 -18 -156 -8C-156 -2 -150 0 -144 0H-62C-54 -2 -52 -20 -52 -38ZM96 -42C94 -24 96 -8 104 0H196C204 -4 200 -12 190 -18C178 -26 170 -34 168 -46Z',t)
  +P('M-102 -1344C-134 -1322 -148 -1262 -152 -1196C-160 -1120 -164 -1050 -156 -980C-152 -930 -150 -890 -146 -852C-150 -828 -148 -800 -140 -780C-134 -768 -126 -772 -126 -784C-122 -776 -116 -780 -118 -794C-112 -790 -108 -798 -112 -814C-114 -836 -120 -850 -118 -870C-116 -930 -116 -990 -112 -1050C-104 -1120 -96 -1170 -84 -1220Z',t)
  +P('M-44 -1392C-72 -1380 -98 -1372 -108 -1344C-104 -1300 -92 -1262 -84 -1216C-74 -1160 -70 -1110 -70 -1052C-28 -1040 26 -1040 74 -1052C76 -1110 80 -1160 90 -1212C98 -1260 110 -1300 118 -1340C108 -1372 84 -1382 56 -1392C36 -1362 -22 -1360 -44 -1392Z',t)
  +P('M116 -1342C148 -1314 176 -1262 204 -1206C246 -1206 292 -1232 336 -1270C348 -1290 362 -1306 376 -1312C382 -1308 378 -1300 372 -1292C384 -1298 396 -1300 400 -1294C402 -1288 392 -1284 386 -1280C392 -1278 392 -1270 384 -1268C372 -1262 358 -1258 350 -1250C306 -1202 252 -1162 206 -1156C186 -1158 150 -1204 108 -1254Z',t)
  +P('M-22 -1478C-20 -1440 -24 -1408 -46 -1392C-20 -1364 34 -1364 58 -1392C38 -1404 32 -1424 32 -1452Z',t)
  +P('M-28 -1510C-28 -1476 -4 -1444 22 -1442C44 -1442 62 -1462 68 -1488C74 -1502 76 -1518 72 -1534C74 -1580 48 -1606 14 -1606C-24 -1604 -40 -1568 -34 -1532Z',t)
  +P('M-30 -1500C-52 -1492 -70 -1510 -72 -1546C-74 -1610 -32 -1652 22 -1650C70 -1646 92 -1606 78 -1560C56 -1562 38 -1580 24 -1604C10 -1572 -10 -1552 -26 -1546C-32 -1532 -30 -1516 -30 -1500Z',t)
  +P('M-58 -1614C-96 -1612 -112 -1576 -96 -1548C-84 -1530 -66 -1534 -70 -1560',t)
  +P('M-70 -1052C-28 -1034 26 -1034 74 -1052M-68 -1078C-26 -1064 28 -1064 74 -1078M-40 -1040C-60 -860 -70 -600 -78 -60M50 -1040C74 -860 96 -560 130 -60M6 -1040C10 -980 8 -900 2 -830M-84 -1216C-76 -1204 -62 -1200 -48 -1204M90 -1212C78 -1202 64 -1200 54 -1204M-60 -1390C-66 -1360 -78 -1350 -96 -1340M70 -1388C78 -1360 92 -1350 110 -1338M204 -1206C200 -1194 200 -1180 204 -1160'),
 man:t=>P('M-94 -930C-112 -780 -112 -620 -100 -470C-96 -340 -104 -190 -112 -58C-82 -48 -48 -48 -22 -58C-10 -200 -4 -330 0 -460C6 -600 10 -740 8 -880Z',t)
  +P('M4 -880C16 -730 36 -590 48 -470C66 -330 82 -190 96 -56C122 -46 158 -48 182 -60C172 -200 158 -340 148 -470C142 -640 134 -800 112 -930Z',t)
  +P('M-108 -58C-116 -38 -136 -24 -152 -14C-156 -4 -148 0 -138 0H-34C-24 -4 -24 -28 -26 -56ZM100 -54C98 -30 100 -8 108 0H212C222 -4 218 -14 206 -20C190 -28 178 -40 174 -58Z',t)
  +P('M142 -1462C176 -1440 192 -1370 198 -1290C206 -1200 206 -1110 196 -1030C192 -980 190 -930 190 -890C194 -862 190 -828 180 -806C172 -798 166 -806 168 -820C160 -810 154 -816 156 -834C148 -830 146 -842 150 -862C154 -940 152 -1010 150 -1080C146 -1160 140 -1220 132 -1270Z',t)
  +P('M-56 -1520C-98 -1508 -136 -1498 -150 -1462C-144 -1380 -130 -1300 -118 -1220C-112 -1130 -110 -1020 -112 -900C-54 -880 64 -880 126 -900C126 -1010 128 -1120 136 -1210C146 -1290 156 -1370 154 -1456C142 -1494 106 -1508 66 -1520C40 -1490 -28 -1490 -56 -1520Z',t)
  +P('M-146 -1464C-182 -1440 -198 -1370 -206 -1290C-214 -1230 -224 -1180 -226 -1140C-206 -1090 -170 -1044 -128 -1004C-116 -984 -98 -972 -82 -974C-78 -980 -88 -988 -92 -996C-80 -990 -68 -990 -66 -998C-68 -1006 -84 -1012 -92 -1022C-106 -1040 -128 -1070 -150 -1100C-164 -1120 -170 -1138 -170 -1150C-158 -1200 -140 -1250 -128 -1310Z',t)
  +P('M-32 -1598C-30 -1560 -36 -1534 -58 -1520C-28 -1490 40 -1490 68 -1520C48 -1532 42 -1550 42 -1574Z',t)
  +P('M-38 -1660C-40 -1610 -26 -1574 0 -1560C20 -1550 42 -1556 56 -1578C68 -1598 72 -1628 72 -1656C78 -1710 56 -1746 16 -1748C-26 -1746 -46 -1710 -38 -1660Z',t)
  +P('M-40 -1644C-56 -1700 -44 -1766 6 -1778C54 -1788 92 -1762 84 -1712C74 -1700 62 -1710 44 -1714C20 -1718 0 -1712 -14 -1698C-22 -1684 -24 -1668 -26 -1652C-34 -1666 -44 -1660 -40 -1644Z',t)
  +P('M-58 -1520C-38 -1478 40 -1476 68 -1520M-112 -900C-54 -880 64 -880 126 -900M-110 -926C-54 -908 64 -908 126 -926M-150 -1380C-132 -1370 -128 -1340 -124 -1300M148 -1390C136 -1376 134 -1340 136 -1300M-46 -880C-56 -720 -62 -560 -62 -90M70 -880C92 -720 112 -560 136 -90M2 -880C6 -860 6 -840 4 -820M-206 -1300C-190 -1292 -160 -1290 -138 -1300M136 -1284C156 -1276 182 -1278 198 -1290M-98 -1180C-84 -1168 -66 -1164 -52 -1168M118 -1180C106 -1168 90 -1164 78 -1168')};
function person(k,x,yb,h,t,flip){const H=k==='woman'?1650:1784;return g(x,yb,h/H,flip,FIG[k](t))}
root.Entourage={hung,garment,stack,box,pair,iron,person};
if(typeof module!=='undefined')module.exports=root.Entourage;
})(typeof window!=='undefined'?window:globalThis);

},
'./closet-view.js':function(module,exports,require,window){// «Що влазить»: архітектурна розгортка шафи — колір фасаду, контури, пунктир прихованих меж, розмірні ланцюжки, позначки висот.
// Працює в Node і в браузері. Вхід — результат рушія. Речі намальовано умовно, цифри — з capacity.
(function(root){
const E=root.Entourage||(typeof require!=='undefined'?require('./entourage.js'):null);
const TINT={white:'#f6f4ef',cash:'#e2d9cc',graph:'#d3d3d4',olive:'#d9dbc6',oak:'#e6d5b8',walnut:'#d9c3a9'};
const K='#1c1c1c', GR='#6d6d6d', f1=v=>(+v).toFixed(1), F="font-family=\"Draft,'Advent Pro',Arial Narrow,sans-serif\"";
const pl=(n,a,b,c)=>{const d=n%10,h=n%100;return n+' '+(d===1&&h!==11?a:d>=2&&d<=4&&(h<12||h>14)?b:c)};
const LBL={trousers:i=>pl(i.n,'пара штанів','пари штанів','пар штанів'),basket:i=>pl(i.n,'літр','літри','літрів')+' білизни',shirt:i=>pl(i.n,'сорочка','сорочки','сорочок'),coat:i=>pl(i.n,'річ','речі','речей')+' на плічках',long:i=>pl(i.outer,'довга річ','довгі речі','довгих речей'),folded:i=>pl(i.n,'складена річ','складені речі','складених речей'),shoes:i=>pl(i.n,'пара взуття','пари взуття','пар взуття'),boxes:i=>pl(i.n,'коробка','коробки','коробок'),drawer:i=>'шухляда, '+i.n+' л',iron:()=>'прасувальна дошка'};
function pen(){const o=[];return {o,
  raw:x=>o.push(x),
  rect:(x,y,w,h,f='none',s=5,c=K,d='')=>o.push(`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(w,0))}" height="${f1(Math.max(h,0))}" fill="${f}" stroke="${c}" stroke-width="${s}"${d?` stroke-dasharray="${d}"`:''}/>`),
  line:(a,b,c,d,s=5,k=K,da='')=>o.push(`<path d="M${f1(a)} ${f1(b)}L${f1(c)} ${f1(d)}" fill="none" stroke="${k}" stroke-width="${s}"${da?` stroke-dasharray="${da}"`:''}/>`),
  text:(x,y,t,z,a='middle',rot,c=K,w=500)=>o.push(`<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(z)}" text-anchor="${a}" font-weight="${w}" fill="${c}"${rot?` transform="rotate(${rot} ${f1(x)} ${f1(y)})"`:''}>${t}</text>`)}}
// розмірний ланцюжок з косими зарубками
function chain(p,at,pts,z,vert,s=4){const t=z*.28;
  for(const v of pts)vert?(p.line(at-t*1.6,v,at+t*1.6,v,s*.8),p.line(at-t,v+t,at+t,v-t,s*1.8)):(p.line(v,at-t*1.6,v,at+t*1.6,s*.8),p.line(v-t,at+t,v+t,at-t,s*1.8));
  const A=Math.min(...pts),B=Math.max(...pts);vert?p.line(at,A-t,at,B+t,s*.8):p.line(A-t,at,B+t,at,s*.8);
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.round(Math.abs(b-a)),m=(a+b)/2;if(L<z*.9)continue;vert?p.text(at-z*.3,m,L,z,'middle',-90):p.text(m,at-z*.3,L,z)}}
function level(p,x,y,v,z){p.line(x-z*.5,y,x+z*2.7,y,3);p.raw(`<path d="M${f1(x)} ${f1(y)}l${f1(-z*.26)} ${f1(-z*.4)}h${f1(z*.52)}Z" fill="${K}"/>`);p.text(x+z*.5,y-z*.18,(v/1000).toFixed(3).replace('.',','),z,'start')}
const kindsShoe=['sneaker','boot','pump'];
function contents(p,r,k,x,Y,t){
  const S=r.geometry.S;p.raw(`<g fill="none" stroke="${GR}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">`);
  for(const i of r.capacity.sections[k].items){const [lo,hi]=i.zone,yb=Y(lo),h=hi-lo;
    if(['long','coat','shirt'].includes(i.kind))p.raw(E.hung(x,Y(hi),S,h-20,t,k*3+1));
    else if(i.kind==='folded'){const n=i.n/i.piles;for(let q=0;q<i.piles;q++)p.raw(E.stack(x+S*(q+.5)/i.piles-165,yb,330,n,h-20,t,k*2+q+Math.round(lo/100)))}
    else if(i.kind==='trousers'){const n=i.n,w=(S-80)/n;for(let q=0;q<n;q++){const a=x+40+w*q+4,b=w-8,top=Y(hi)+40,bt=Math.min(yb-30,top+620);p.raw(`<path d="M${f1(a)} ${f1(top)}H${f1(a+b)}V${f1(bt)}H${f1(a)}ZM${f1(a+b*.5)} ${f1(top+60)}V${f1(bt)}" fill="${t}"/>`)}}
    else if(i.kind==='basket'){const w=440,a=x+(S-w)/2;p.raw(`<path d="M${f1(a)} ${f1(yb-h)}H${f1(a+w)}L${f1(a+w-24)} ${f1(yb)}H${f1(a+24)}ZM${f1(a-14)} ${f1(yb-h)}H${f1(a+w+14)}" fill="${t}"/>`);for(let q=1;q<9;q++)p.line(a+w*q/9,yb-h+26,a+24+(w-48)*q/9,yb-14,3,GR);for(let q=1;q<5;q++)p.line(a+8+q*3,yb-h+h*q/5,a+w-8-q*3,yb-h+h*q/5,3,GR)}
    else if(i.kind==='shoes'&&i.tilt){const c=i.n/2,gap=(S-60)/c;p.line(x+30,yb-20,x+S-30,yb-20,8);p.line(x+30,yb-96,x+S-30,yb-96,8);for(let q=0;q<c;q++){p.raw(E.pair(q%2?'pump':'sneaker',x+30+gap*(q+.5)-125,yb-96,t,q%2===1));p.raw(E.pair(q%2?'sneaker':'pump',x+30+gap*(q+.5)-125,yb-20,t,q%2===0))}}
    else if(i.kind==='shoes'){const gap=S/i.n;for(let q=0;q<i.n;q++)p.raw(E.pair(kindsShoe[(q+k*2)%3],x+gap*(q+.5)-125,yb,t,q%2===1))}
    else if(i.kind==='boxes'){const c=Math.floor(S/400),rows=Math.max(1,Math.round(i.n/c));for(let a=0;a<c;a++)for(let b=0;b<rows;b++)p.raw(E.box(x+S*(a+.5)/c-190+(b%2?14:-8),yb-b*190,b%2?356:380,188,t))}
    else if(i.kind==='iron')p.raw(E.iron(x+S/2-170,yb,340,t))}
  p.raw('</g>')}
const secX=(r,k)=>{const m=r.geometry.modules.find(q=>k>=q.first&&k<=q.last);return m.x+r.geometry.T+(k-m.first)*(r.geometry.S+r.geometry.T)};
const tint=(r,d)=>(r.tints&&r.tints[d])||TINT[r.config[d]]||'#e6d5b8';
// корпус однієї секції або всієї шафи: дошки контуром, вміст сірим, шухляди з ручками
function carcass(p,r,k,x,Y,t){const g=r.geometry,s=r.sections[k],S=g.S,T=g.T;
  contents(p,r,k,x,Y,t);
  for(const q of s.shelves){q.glass?p.rect(x,Y(q.y+8),S,8,'#dfeaec',3):p.rect(x,Y(q.y+T),S,T,t,4)}
  for(const y of s.rails){p.rect(x,Y(y+25),S,25,'#4a4a4a',2);}
  if(s.lift){p.rect(x+12,Y(s.lift.y+25),S-24,25,'#4a4a4a',2);for(const a of [x+12,x+S-36])p.rect(a,Y(s.lift.y),24,560,'#f7f7f7',3)}
  for(const y of s.drawers){p.rect(x+20,Y(y+330),S-40,326,t,4);p.raw(`<rect x="${f1(x+S/2-75)}" y="${f1(Y(y+296))}" width="150" height="20" rx="10" fill="none" stroke="${K}" stroke-width="4"/>`)}}
function overview(r,o={}){
  const g=r.geometry,H=g.PL+g.H,tot=H+(g.F||0)+(g.top_rise||0),nH=r.config.nH,t=tint(r,'decC'),tf=tint(r,'decF'),p=pen(),z=Math.max(92,g.W/21),L=z*3.2+560,W=L+g.W+560+z*3.6,top=z*1.2,Y=v=>top+nH-v,X=L;
  p.rect(X,Y(tot),g.W,tot-10,tf,6);p.rect(X+g.T,Y(g.PL+g.H-g.T),g.W-2*g.T,g.H-2*g.T,t,4);if(g.F||g.top_rise)p.line(X,Y(H),X+g.W,Y(H),4);p.line(X,Y(g.PL),X+g.W,Y(g.PL),3,GR,'26 16');
  for(let k=0;k<g.n;k++)carcass(p,r,k,X+secX(r,k),Y,t);
  for(let k=0;k<g.n-1;k++){const x=X+secX(r,k)+g.S,j=g.modules.some(m=>m.last===k);p.rect(x,Y(g.PL+g.H-g.T),j?2*g.T:g.T,g.H-2*g.T,t,4);if(j)p.line(x+g.T,Y(g.PL+g.H),x+g.T,Y(g.PL),4)}
  p.raw(`<g fill="none" stroke="#3a3a3a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${E.person('woman',X-250,Y(0),o.woman||1650,'#fff')}${E.person('man',X+g.W+290,Y(0),o.man||1800,'#fff',true)}</g>`);
  p.line(z*2.4,Y(0),W-z*.2,Y(0),14);p.line(z*2.4,Y(nH),W-z*.2,Y(nH),8);
  chain(p,z*1.5,[Y(0),Y(nH)],z,true);const m0=[X];for(let k=0;k<g.n-1;k++)m0.push(X+secX(r,k)+g.S+g.T/2);m0.push(X+g.W);
  const yb=Y(0)+z*1.9;m0.forEach((v,i)=>p.line(v,Y(0)+z*.3,v,i&&i<m0.length-1?yb+z*.2:yb+z*1.7,2.5,GR,'30 14 6 14'));if(g.n<=8)chain(p,yb,m0,z*.92,false);chain(p,yb+z*1.5,[X,X+g.W],z,false);
  p.text(X-250,yb-z*.35,Math.round((o.woman||1650)/10)+' см',z*.8,'middle',0,GR);p.text(X+g.W+290,yb-z*.35,Math.round((o.man||1800)/10)+' см',z*.8,'middle',0,GR);
  const a=r.sections.flatMap(s=>s.shelves.map(q=>q.y+g.T)).filter(v=>v>1500), lv=[tot,a.length?Math.max(...a):0,0].filter((v,i)=>i!==1||v);for(const v of lv)level(p,X+g.W+560+z*.4,Y(v),v,z*.86);
  return `<svg ${F} viewBox="0 0 ${f1(W)} ${f1(yb+z*2.1)}" xmlns="http://www.w3.org/2000/svg">${p.o.join('')}</svg>`}
function section(r,k){
  const g=r.geometry,H=g.PL+g.H,t=tint(r,'decC'),p=pen(),z=62,X=z*3.4,Y=v=>H-v+50,S=g.S,T=g.T,W=X+S+2*T+800;
  p.rect(X,Y(H),S+2*T,H-10,t,6);p.rect(X+T,Y(H-T),S,g.H-2*T,t,4);p.line(X,Y(g.PL),X+S+2*T,Y(g.PL),3,GR,'26 16');carcass(p,r,k,X+T,Y,t);
  p.line(z*2,Y(0),W,Y(0),12);
  const cuts=[...new Set([0,g.PL,...r.sections[k].shelves.flatMap(q=>[q.y+T/2]),H].map(Math.round))].sort((a,b)=>a-b).map(Y);chain(p,X-z*.9,cuts,z*.86,true);chain(p,z*.95,[Y(0),Y(H)],z,true);chain(p,Y(0)+z*1.7,[X+T,X+T+S],z,false);
  let last=-1e9;const LX=X+S+2*T;for(const i of r.capacity.sections[k].items){const m=(i.zone[0]+i.zone[1])/2,y=Math.max(Y(m),last+150);last=y;const a=LBL[i.kind](i),c=a.match(/^(\d+) (.+)$/);
    p.raw(`<path d="M${f1(LX-S*.16)} ${f1(Y(m))}L${f1(LX+44)} ${f1(y)}H${f1(W)}" fill="none" stroke="${K}" stroke-width="3"/><circle cx="${f1(LX-S*.16)}" cy="${f1(Y(m))}" r="9" fill="${K}"/>`);
    if(c){p.text(LX+60,y-16,c[1],108,'start',0,K,600);p.text(LX+60+c[1].length*54+22,y-16,c[2],62,'start')}else p.text(LX+60,y-16,a,66,'start');
    if(i.kind==='long'||i.kind==='shirt'||i.kind==='coat')p.text(LX+60,y+58,`довжина до ${Math.round(i.h/10)-10} см`,52,'start',0,GR)}
  return `<svg ${F} viewBox="0 0 ${f1(W)} ${f1(Y(0)+z*2.2)}" xmlns="http://www.w3.org/2000/svg">${p.o.join('')}</svg>`}
function totals(r){const a={hang:0,folded:0,shoes:0,boxes:0,liters:0},t=r.capacity.total;for(const k in a)a[k]=t[k];
  return [[a.hang,'речей на плічках'],[a.folded,'складених речей'],[a.shoes,'пар взуття'],[a.boxes,'коробок'],[a.liters,'літрів у шухлядах']].filter(x=>x[0])}
const NOTE='Розміри на кресленні — мм. Норми: 30 сорочок на метр штанги (IKEA ELVARLI: 24–26 на 80 см), 10 складених футболок — 25 см. Взуття, коробки, штани, кошик і довгий одяг (12 на метр) — наша оцінка.';
root.ClosetView={overview,section,totals,NOTE};
if(typeof module!=='undefined')module.exports=root.ClosetView;
})(typeof window!=='undefined'?window:globalThis);

}};
const q=n=>{if(!M[n]){M[n]={exports:{}};F[n](M[n],M[n].exports,q,undefined)}return M[n].exports};q.main=null;
export const shafa=q('./shafa-engine.js');export const scene=q('./scene.js');export const systems=q('./systems.js');export const walls=q('./walls.js');export const extras=q('./extras.js');export const closet=q('./closet-view.js');
