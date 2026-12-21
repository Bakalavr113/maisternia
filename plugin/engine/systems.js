// Системи шухляд і ручки. Джерела — docs/drawers-handles.md.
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
