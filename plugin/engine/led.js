// LED-підсвітка меблів: розрахунок стрічок/світильників, блоків живлення, вимикачів, отворів і кроків монтажу.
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
