// Вигляд спереду тумб і обшивки: спільне для сторінки й друку
'use strict';
const e=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
const FL={P:'#e2d9cc',Q:'#8a6248',B:'#f4f1ea',W:'#cda97a',C:'#cfc3b2',H:'#eee'}, K='#1c1c1c',n=v=>(Math.round(v*10)/10).toString().replace('.',',');
function chain(o,at,p,v,z){const t=z*.28;p=[...new Set(p.map(x=>Math.round(x)))].sort((a,b)=>a-b);for(const q of p)o.push(v?`<path d="M${at-t*1.5} ${q}H${at+t*1.5}M${at-t} ${q+t}L${at+t} ${q-t}"/>`:`<path d="M${q} ${at-t*1.5}V${at+t*1.5}M${q-t} ${at+t}L${q+t} ${at-t}"/>`);o.push(v?`<path d="M${at} ${p[0]-t}V${p.at(-1)+t}"/>`:`<path d="M${p[0]-t} ${at}H${p.at(-1)+t}"/>`);for(let i=1;i<p.length;i++){const l=p[i]-p[i-1],m=(p[i]+p[i-1])/2;if(l<z*1.1)continue;o.push(v?`<text x="${at-z*.35}" y="${m}" transform="rotate(-90 ${at-z*.35} ${m})">${l}</text>`:`<text x="${m}" y="${at-z*.35}">${l}</text>`)}}
function view(r,w,front){const N0=(r.config.walls||{})[w]||{w:0,h:0},bs=r.boxes.filter(b=>b.wall===w),mx=Math.max(...bs.map(b=>b.y+b.h)),cut=mx<N0.h*.55,N={w:N0.w,h:cut?mx+160:N0.h},z=66,X=z*4.6,top=60,Y=y=>top+N.h-y,o=[],xs=[0,N.w],ys=cut?[Y(0)]:[top,Y(0)];
  const dr=(b,f,s,d)=>o.push(`<rect x="${X+b.x}" y="${Y(b.y+b.h)}" width="${b.w}" height="${b.h}" fill="${f}" stroke-width="${s}"${d?` stroke-dasharray="${d}"`:''}/>`);
  o.push(`<path d="M${X-40} ${Y(0)}H${X+N.w+40}" stroke-width="12"/><path d="${cut?'':`M${X-40} ${top}H${X+N.w+40}`}M${X} ${top}V${Y(0)}M${X+N.w} ${top}V${Y(0)}" stroke-width="6"/>`);
  const show=front?bs.filter(b=>b.front||b.top):bs.filter(b=>!b.front&&b.name!=='Задня стінка'&&b.mat!=='H');
  for(const b of show)dr(b,FL[b.mat],b.drawer?3:5,b.drawer?'14 9':'');
  if(front)for(const b of show){if(b.front==='door'){const a=b.hinge==='L'?b.x:b.x+b.w,c=b.hinge==='L'?b.x+b.w:b.x;o.push(`<path d="M${X+a} ${Y(b.y+b.h)}L${X+c} ${Y(b.y+b.h/2)}L${X+a} ${Y(b.y)}" fill="none" stroke="#8b8b8b" stroke-width="3" stroke-dasharray="26 14"/>`)}
    if(b.w>200&&b.h>150)o.push(`<text class="p" x="${X+b.x+b.w/2}" y="${Y(b.y+b.h/2)+18}" style="fill:${b.mat==='Q'?'#fff':K}">${n(b.w)}×${n(b.h)}</text>`)}
  else for(const q of (r.config.objects||[]).filter(q=>(q.wall||'A')===w)){o.push(`<rect x="${X+q.x}" y="${Y(q.y+q.h)}" width="${q.w}" height="${q.h}" fill="none" stroke="#777" stroke-dasharray="30 16" stroke-width="4"/><text class="p" x="${X+q.x+q.w/2}" y="${Y(q.y+q.h/2)}" fill="#555">${e(q.name.split(" ")[0].toLowerCase())}</text>`)}
  for(const b of show){if(b.h>40||b.top)ys.push(Y(b.y),Y(b.y+b.h));if(front?b.y<800:b.name==='Боковина'||b.name==='Стійка')xs.push(b.x,b.x+b.w)}
  const yy=[...new Set(ys.map(Math.round))].sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>12);
  chain(o,z*3.1,yy,true,z*.8);if(!cut)chain(o,z*1.3,[top,Y(0)],true,z);const xx=[...new Set(xs.map(Math.round))].sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>12);chain(o,Y(0)+z*1.6,xx.map(v=>v+X),false,z*.8);chain(o,Y(0)+z*3.2,[X,X+N.w],false,z);
  return `<svg style="max-width:${Math.min(560,Math.round((X+N.w+70)*.3))}px" viewBox="0 0 ${X+N.w+70} ${Y(0)+z*3.8}" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="${K}" stroke-width="5">${o.join('')}</svg>`}
module.exports={view,n,e};
