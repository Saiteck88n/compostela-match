import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"; import { createRequire } from "module"; import { execFileSync, spawn } from "child_process"; import { join, dirname } from "path"; import { fileURLToPath } from "url";
const S=dirname(fileURLToPath(import.meta.url)); const require=createRequire("C:/Personal/Claude/Yagora/package.json"); const {PNG}=require("pngjs");
const Z=12,N=2**Z,T=join(S,"tiles"); mkdirSync(T,{recursive:true});
const px=(la,lo)=>[(lo+180)/360*N*256,(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*N*256];
const d=(a,b)=>{const r=Math.PI/180;return 6371*Math.hypot((b[1]-a[1])*r*Math.cos((a[0]+b[0])/2*r),(b[0]-a[0])*r)};
const E=JSON.parse(readFileSync(join(S,"etapas.json"),"utf8")); const rutas=[...new Set(E.map(e=>e.rutaId))]; const P=0.05;
const todo=[]; const fuera=[];
for(const r of rutas){const c=JSON.parse(readFileSync(join(S,`c-${r}.json`),"utf8"));const hechas=new Set();
 for(const k in c){const {etapas,km,L,p}=c[k];const tot=km.reduce((a,b)=>a+b,0);let mal=Math.abs(L/tot-1)>.15;etapas.forEach(o=>hechas.add(o)); if(mal){fuera.push([r,etapas.join("+"),+(L/tot).toFixed(2)]);continue}
  const n=Math.round(L/P),pts=[];let i=0,ac=0,seg=d(p[0],p[1]);for(let j=0;j<=n;j++){const x=Math.min(L*j/n,L-1e-9);while(ac+seg<x&&i<p.length-2){ac+=seg;i++;seg=d(p[i],p[i+1])}const f=seg?Math.min(1,(x-ac)/seg):0;pts.push([p[i][0]+(p[i+1][0]-p[i][0])*f,p[i][1]+(p[i+1][1]-p[i][1])*f])}
  let ini=0;etapas.forEach((o,q)=>{const fin=ini+km[q]/tot;todo.push({r,o,pts:pts.slice(Math.round(ini*n),Math.round(fin*n)+1),L:L*km[q]/tot});ini=fin})}
 E.filter(e=>e.rutaId===r&&!hechas.has(e.orden)).forEach(e=>fuera.push([r,e.orden,"sin trazado"]))}
const ne=new Set();for(const t of todo)for(const q of t.pts){const [x,y]=px(...q);for(const a of[-.5,.5])for(const b of[-.5,.5])ne.add(`${Math.floor((x+a)/256)}-${Math.floor((y+b)/256)}`)}
const falta=[...ne].filter(k=>!existsSync(join(T,k+".png")));console.log("etapas",todo.length,"fuera",JSON.stringify(fuera),"mosaicos",ne.size,"faltan",falta.length);
if(falta.length){writeFileSync(join(S,"curl.txt"),falta.map(k=>`url="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k.replace("-","/")}.png"\noutput="${join(T,k+".png").replaceAll("\\","/")}"`).join("\n"));execFileSync("curl",["-s","-f","--ssl-no-revoke","-Z","--parallel-max","16","--max-time","95","-K",join(S,"curl.txt")],{stdio:"inherit"})}
const M=new Map();const tile=k=>{if(!M.has(k)){const g=PNG.sync.read(readFileSync(join(T,k+".png")));const a=new Float32Array(65536);for(let i=0;i<65536;i++)a[i]=g.data[i*4]*256+g.data[i*4+1]+g.data[i*4+2]/256-32768;M.set(k,a)}return M.get(k)};
const en=(X,Y)=>tile(`${Math.floor(X/256)}-${Math.floor(Y/256)}`)[(Y&255)*256+(X&255)];
const alt=q=>{let [x,y]=px(...q);x-=.5;y-=.5;const X=Math.floor(x),Y=Math.floor(y),f=x-X,g=y-Y;return (en(X,Y)*(1-f)+en(X+1,Y)*f)*(1-g)+(en(X,Y+1)*(1-f)+en(X+1,Y+1)*f)*g};
const out={};for(const t of todo){const h=t.pts.map(alt);const s=h.map((_,i)=>{let a=0,n=0;for(let j=Math.max(0,i-2);j<=Math.min(h.length-1,i+2);j++){a+=h[j];n++}return a/n});
 let su=0,ba=0,ref=s[0];for(const v of s){if(v-ref>=10){su+=v-ref;ref=v}else if(ref-v>=10){ba+=ref-v;ref=v}}
 const K=60,a=[];for(let i=0;i<=K;i++){const x=i/K*(s.length-1),l=Math.floor(x);a.push(Math.max(0,Math.round(s[l]+((s[l+1]??s[l])-s[l])*(x-l))))}
 (out[t.r]??={})[t.o]={sube:Math.round(su/10)*10,baja:Math.round(ba/10)*10,min:Math.max(0,Math.round(Math.min(...s))),max:Math.round(Math.max(...s)),alturas:a}}
writeFileSync(join(S,"perfiles.json"),JSON.stringify(out));console.log(JSON.stringify(out).length);
for(const [r,o] of [["frances",1],["frances",2],["frances",24],["frances",25],["frances",26],["frances",27],["frances",28],["primitivo",6],["portugues",19],["finisterre",5],["frances",33]]){const e=E.find(e=>e.rutaId===r&&e.orden===o),x=out[r]?.[o];console.log(r,o,e?.from,"->",e?.to,x&&[x.sube,x.baja,x.min,x.max])}
