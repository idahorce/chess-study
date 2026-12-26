// Board drawing shared by the puzzles, the guide and the opponent section.
const N={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
export const parse=f=>{const o={};f.split(' ')[0].split('/').forEach((r,y)=>{let x=0;for(const c of r)if(+c)x+=+c;else o['abcdefgh'[x++]+(8-y)]=c});return o};
export const white=f=>f.split(' ')[1]=='w';
export const mark=(u,c)=>u?{[u.slice(0,2)]:c,[u.slice(2,4)]:c}:{};
export function cells(P,w,cls,tag){let h='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const f='abcdefgh'[w?x:7-x],r=w?8-y:y+1,s=f+r,p=P[s];
 h+=`<${tag} ${tag=='button'?`data-s="${s}" aria-label="${s}${p?' '+(p<'a'?'white ':'black ')+N[p.toLowerCase()]:''}"`:''} class="q ${(x+y)%2?'d':'l'} ${cls(s,p)}">${p?`<svg><use href="#${(p<'a'?'w':'b')+p.toLowerCase()}"/></svg>`:''}${x?'':`<small class="r">${r}</small>`}${y<7?'':`<small class="f">${f}</small>`}</${tag}>`}return h}
export function arrows(a,w){const c=s=>{const x='abcdefgh'.indexOf(s[0]),y=8-s[1];return w?[x+.5,y+.5]:[7.5-x,7.5-y]};
 return `<svg class="arr" viewBox="0 0 8 8">${a.map(z=>{const [x,y]=c(z),[X,Y]=c(z.slice(2)),l=Math.hypot(X-x,Y-y),u=(X-x)/l,v=(Y-y)/l,e=X-u*.42,f=Y-v*.42,k=z[4]?'#e0503c':'#f0a020';return `<g opacity=".85"><path d="M${x+u*.3} ${y+v*.3}L${e} ${f}" stroke="${k}" stroke-width=".17"/><path d="M${X-u*.05} ${Y-v*.05}L${e-v*.24} ${f+u*.24}L${e+v*.24} ${f-u*.24}Z" fill="${k}"/></g>`}).join('')}</svg>`}
export const play=(P,u)=>{const o={...P},a=u.slice(0,2),b=u.slice(2,4),p=o[a];if(/k/i.test(p)&&Math.abs(a.charCodeAt()-b.charCodeAt())==2){const h=b[0]=='g'?'h':'a',t=b[0]=='g'?'f':'d';o[t+a[1]]=o[h+a[1]];delete o[h+a[1]]}
 if(/p/i.test(p)&&a[0]!=b[0]&&!o[b])delete o[b[0]+a[1]];o[b]=u[4]?(p<'a'?u[4].toUpperCase():u[4]):p;delete o[a];return o};
export const pic=(f,flip)=>{const h=mark(f.m,'last');return cells(parse(f.f),!flip,s=>h[s]||'','span')+(f.a?.length?arrows(f.a,!flip):'')};
