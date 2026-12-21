// «Що влазить»: архітектурна розгортка шафи — колір фасаду, контури, пунктир прихованих меж, розмірні ланцюжки, позначки висот.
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
