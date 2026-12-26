import {G,X,T,O,SN,WK} from './content.js';
import {parse,white,mark,cells,play,pic} from './board.js';
import {setupOpponents} from './opponents.js';
import {explain} from './analyze.js';
import {engine} from './engine.js';
import {ME} from './store.js';
import {openingProgress,addOpeningProgress} from './openings.js';
const $=i=>document.getElementById(i),TOP=()=>document.querySelector('header').offsetHeight;
let D=[],S={},C={},i=0,st=0,sel=null,done=false,used=false,wait=0,ln=0,tick=0,LV=[],LB={},name='',W={},B={},hl={},view='practice',F=-1,M=0,xs=0,at=G.map(()=>0);
const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
S=get('bp1')||{};C=get('bp-plan')||{};const save=()=>put('bp1',S);
const cur=()=>D[i].s[st],num=j=>D.slice(0,j+1).filter(d=>d.set==D[j].set&&d.o==D[j].o).length;
const inF=d=>typeof F=='string'?'o:'+d.o==F:!d.o&&(F<0||d.t==F),inM=d=>M==2||(M?S[d.k]==2:!S[d.k]);
function say(t,c){const p=document.createElement('p');p.textContent=t;if(c)p.className=c;$('msg').append(p)}
function draw(){const w=white(D[i].s[0].f),g=done||ln?[]:cur().g;
 $('board').innerHTML=cells(B,w,(s,p)=>[hl[s]||'',sel==s?'sel':'',sel&&g.some(m=>m.startsWith(sel+s))?'to'+(p?' cap':''):''].join(' '),'button')}
function menu(){document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==M));
 $('sk').innerHTML=[...O,...Object.keys(theirs).filter(k=>theirs[k]).map(k=>'o:'+k)].map(t=>{const a=typeof t=='string'?D.filter(d=>'o:'+d.o==t):D.filter(d=>!d.o&&(t<0||d.t==t)),c=a.filter(d=>S[d.k]==1).length,h=a.filter(d=>S[d.k]==2).length;return `<button data-t="${t}" aria-pressed="${t==F}"><span>${typeof t=='string'?(t=='o:'+ME?'From your games':'Against '+theirs[t.slice(2)]):t<0?'Everything':T[t]}</span><span>${c+h} of ${a.length}</span><i><b style="width:${100*c/a.length}%"></b><u style="width:${100*h/a.length}%"></u></i></button>`}).join('');
 $('lists').innerHTML=[0,2,1,undefined].map(n=>{const a=D.map((d,j)=>[d,j]).filter(([d])=>d.set==n&&inF(d)&&inM(d));return a.length?`<h3>${nameOf(a[0][0])}</h3><div class="list">${a.map(([d,j])=>`<button data-i="${j}" class="${j==i?'cur ':''}${S[d.k]?'s'+S[d.k]:''}" aria-label="Puzzle ${num(j)}${S[d.k]==1?', solved':S[d.k]?', with help':''}">${num(j)}</button>`).join('')}</div>`:''}).join('')||'<p class="dim">Nothing here right now.</p>'}
function halt(){clearInterval(tick);tick=0;$('lg').textContent=!ln?name:ln<LV.length?'Keep playing':'Play again'}
function line(n){const q=$('board').getBoundingClientRect();if(q.top<TOP())scrollBy(0,q.top-TOP()-8);ln=Math.max(0,Math.min(n,LV.length));const c=LV[ln-1];sel=null;B=c?c.b:LB.b;hl=mark(c?c.u:LB.u,'last');draw();
 $('lb').disabled=!ln;$('lf').disabled=ln==LV.length;$('lc').textContent=c?`${c.n} (${ln} of ${LV.length})`+(done?'':'. Tap the board to try again.'):'Starting position'}
function panel(b,u,v,t,c){clearInterval(tick);tick=0;LB={b,u};LV=v;name=t;ln=0;halt();$('lp').hidden=false;$('lb').disabled=true;$('lf').disabled=false;$('lc').textContent=c}
const shut=()=>{clearInterval(tick);tick=0;ln=0;$('lp').hidden=true},prev=()=>st?D[i].s[st-1].r:D[i].last;
$('lb').onclick=()=>{line(ln-1);halt()};$('lf').onclick=()=>{line(ln+1);halt()};
$('lg').onclick=()=>{if(tick)return halt();line(ln==LV.length?0:ln);$('lg').textContent='Pause';tick=setInterval(()=>{line(ln+1);if(ln==LV.length)halt()},1100)};
function load(j){shut();$('hint').hidden=$('show').hidden=false;clearTimeout(wait);wait=0;i=j;st=0;sel=null;done=used=false;const d=D[i];B=parse(d.s[0].f);hl=mark(d.last,'last');
 keep();$('turn').textContent=(white(d.s[0].f)?'White':'Black')+' to move';$('meta').textContent=`${nameOf(d)}, puzzle ${num(j)}`;
 $('msg').textContent='';say((d.o==ME?'You went wrong here. Find a better move.':d.t==6?'Your opponent wants something. Find the move that deals with it.':'Find the best move.')+(d.s.length>1?` There are ${d.s.length} moves to find.`:''));draw();menu()}
function finish(ok){clearTimeout(wait);wait=0;const d=D[i],c=cur();done=true;sel=null;B=parse(c.a);hl=mark(c.b,'last');if(!S[d.k]||(ok&&!used))S[d.k]=ok&&!used?1:2;save();$('msg').textContent='';
 say(ok?`${d.san} is right`:`The answer is ${d.san}`,ok?'ok':'no');say(d.why);say(`${d.me?'You played':d.o?'In the game, the other player chose':'Your opponent played'} ${d.played}${d.o?` on ${d.when}`:` here on ${d.when}`}. Skill: ${T[d.t].toLowerCase()}.`,'dim');
 $('hint').hidden=$('show').hidden=true;panel(parse(d.s[0].f),d.last,d.v.map(c=>({b:parse(c.f),u:c.u,n:c.n})),'Play the line',d.line);draw();menu()}
$('board').onclick=e=>{const s=e.target.closest('button')?.dataset.s;if(!s||done||wait||!D.length)return;if(ln){line(0);halt();return}const c=cur(),w=white(c.f),p=B[s];
 if(sel&&c.g.some(m=>m.startsWith(sel+s))){const u=sel+s;sel=null;shut();const o=W[D[i].k+'/'+st],y=o?.[u]||o?.[u+'q'];if(y?.[2])return finish(true);
  if(c.b.startsWith(u)){if(st==D[i].s.length-1)return finish(true);
   B=parse(c.a);hl=mark(c.b,'last');$('msg').textContent='';say('Right, now follow it up','ok');draw();
   wait=setTimeout(()=>{wait=0;B=parse(c.ra);hl=mark(c.r,'last');st++;draw()},700);return}
  if(D[i].o&&!y)return live(u);
  tell(u,y)}
 else sel=p&&(p<'a')==w&&sel!=s?s:null;
 draw();$('board').querySelector(`[data-s="${s}"]`)?.focus({preventScroll:true})};
function tell(u,y){const c=cur();used=true;hl=mark(u,'bad');$('msg').textContent='';const sn=y?y[1][0].split(' ')[1]:'That',was=!st&&D[i].pu.startsWith(u);
  say(was?`${sn} is the mistake from the game`:`${sn} isn't the best move`,'no');if(y){say(y[0]);let P=parse(c.f);panel(P,prev(),y[1].map(z=>{const [q,n]=z.split(' ');P=play(P,q);return{b:P,u:q,n}}),'Show me why','Or tap the board to try again.')}else say('Try again.');draw()}
// Opponent puzzles have no stored explanations, so Stockfish looks at the try.
function live(u){const d=D[i],n=d.s[st].g.find(m=>m==u+'q')||u;sel=null;wait=-1;hl=mark(u,'last');B=play(parse(cur().f),n);$('msg').textContent='';say('Checking your move','dim');draw();
 const back=y=>{if(D[i]!=d||wait!=-1)return;wait=0;B=parse(cur().f);if(y?.[2])return finish(true);if(y)(W[d.k+'/'+st]||={})[u]=y;tell(u,y)};
 explain(cur().f,n,cur().b,engine()).then(back).catch(()=>back(null))}
$('hint').onclick=()=>{if(done||wait||!D.length)return;used=true;shut();B=parse(cur().f);sel=null;hl=st?{[cur().b.slice(0,2)]:'hint'}:{};$('msg').textContent='';if(!st&&hinted==i)hl={[cur().b.slice(0,2)]:'hint'};say(st?'Finish what the first move started.':D[i].hint);if(!st&&hinted!=i)say('Tap Hint again to see which piece moves.','dim');hinted=i;draw()};
let hinted=-1;
$('show').onclick=()=>{if(!done&&D.length){used=true;finish(false)}};
function next(from){const n=D.length;for(let k=1;k<=n;k++){const j=(from+k)%n;if(inF(D[j])&&inM(D[j])&&(j!=i||from<0)){load(j);return true}}$('msg').textContent='';say(M?'Nothing left to retry here.':'You finished this group.','ok');say('Choose another skill below, or switch to All.');return false}
$('next').onclick=()=>{hinted=-1;next(i)};
const up=()=>{const q=$('board').getBoundingClientRect();if(q.top<TOP())scrollBy(0,q.top-TOP()-8)};
$('sk').onclick=e=>{const b=e.target.closest('button');if(b){F=b.dataset.t.startsWith('o:')?b.dataset.t:+b.dataset.t;menu();if(next(-1))up()}};
document.querySelector('.seg').onclick=e=>{const m=e.target.dataset.m;if(m){M=+m;menu()}};
$('lists').onclick=e=>{const j=e.target.closest('button')?.dataset.i;if(j){load(+j);up()}};
$('copy').onclick=async()=>{const t=T.map((x,n)=>{const a=D.filter(d=>!d.o&&d.t==n),f=v=>a.filter(d=>S[d.k]==v),h=f(2).map(d=>SN[d.set]+' '+num(D.indexOf(d)));return `${x}: ${f(1).length} clean, ${h.length} with help${h.length?' ('+h.join(', ')+')':''}, ${a.length-f(1).length-h.length} left`}).join('\n');try{await navigator.clipboard.writeText(t);$('cp').textContent='Copied. Paste it into the chat.'}catch{$('cp').textContent=t}};
$('les').innerHTML=G.map((g,n)=>`<article><h3>${g.h}</h3><p style="margin-top:6px">${g.p}</p><div class="board" id="b${n}" role="img" aria-label="${g.h}, chess diagram"></div><p class="cap" id="c${n}" aria-live="polite"></p><div class="row"><button data-n="${n}" data-d="-1" aria-label="Previous move">Back</button><button class="main" data-n="${n}" data-d="1">Next move</button><span class="dim" style="font-size:14px">${g.s}</span></div></article>`).join('');
function step(n){const g=G[n],f=g.fr[at[n]];$('b'+n).innerHTML=pic(f,g.flip);$('c'+n).textContent=(f.n?f.n+'. ':'')+f.c;
 const [a,b]=$('b'+n).parentNode.querySelectorAll('.row button');a.disabled=!at[n];b.textContent=at[n]==g.fr.length-1?'Start over':'Next move'}
$('les').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=+b.dataset.n,l=G[n].fr.length;at[n]=(at[n]+ +b.dataset.d+l)%l;step(n)};
G.forEach((g,n)=>step(n));
function ask(n){xs=n;$('exb').innerHTML=pic(X.fr[n],X.flip);$('exc').textContent=X.fr[n].c;$('q5').innerHTML=X.fr.map((f,k)=>`<li><button data-q="${k}" aria-pressed="${k==n}">${k+1}. ${f.h}</button></li>`).join('')}
$('q5').onclick=e=>{const q=e.target.closest('button')?.dataset.q;if(q)ask(+q)};ask(0);
$('weeks').innerHTML=WK.map(([w,h,p,t,a],n)=>`<div class="w"><span class="dim">${w}</span><h3>${h}</h3><p class="dim">${p}</p>${a.map((x,k)=>`<label><input type="checkbox" id="k${n}${k}" ${C[n+'-'+k]?'checked':''}><span>${x}</span></label>`).join('')}<button data-go="${t}">Practice ${T[t].toLowerCase()}</button></div>`).join('');
$('weeks').onchange=e=>{const d=e.target.id;C[d[1]+'-'+d[2]]=e.target.checked;put('bp-plan',C)};
$('weeks').onclick=e=>{const t=e.target.dataset.go;if(t){F=+t;M=0;show('practice');menu();next(-1);scrollTo(0,0)}};
const app=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const V={practice:'prac',guide:'guide',plan:'plan',openings:'open',opponents:'opp',settings:'set'};
function show(v){view=v;for(const k in V)$(V[k]).hidden=v!=k;$('inst').hidden=app||v!='practice';document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==v));keep()}
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{chose=true;show(b.dataset.v);scrollTo(0,0)});
// iPhone closes home screen apps in the background, so remember where we were.
const keep=()=>{if(D.length)put('bp-at',{k:D[i].k,v:view,F,M})},nameOf=d=>d.o==ME?'From your games':d.o?`From ${theirs[d.o]||d.o}'s games`:SN[d.set];
let chose=false; // true once a tab was tapped, so loading doesn't switch it back
let held=null; // a place in an opponent's puzzles, kept until those have loaded
function go(){let a=get('bp-at')||{};if(String(a.k).startsWith('o-')||typeof a.F=='string'){held=a;a={v:a.v}}F=a.F??-1;M=a.M??0;const j=D.findIndex(d=>d.k==a.k);if(j>=0&&S[D[j].k]!=1)load(j);else if(!next(-1))load(0);if(!chose)show(V[a.v]?a.v:'practice')}
$('board').innerHTML=cells({},true,()=>'','button');
const json=f=>fetch('data/'+f).then(r=>{if(!r.ok)throw 0;return r.json()});
const ready=json('puzzles.json').then(j=>{D=j;go()});
ready.catch(()=>{$('turn').textContent="The puzzles didn't load";$('meta').textContent='Close the app and open it again.'});
for(const f of ['wrong.json','wrong2.json'])json(f).then(j=>Object.assign(W,j)).catch(()=>{});
// Puzzles made from an opponent's games sit beside the built-in ones as their own group.
const theirs={},own=()=>D.filter(d=>!d.o);
const gone=key=>{const was=D[i];theirs[key]=null;D=D.filter(d=>d.o!=key);i=D.indexOf(was);if(F==='o:'+key)F=-1;if(i<0){i=0;if(D.length&&!next(-1))load(0)}else menu()};
setupOpponents(json,{gone,group:()=>typeof F=='string'?F.slice(2):null,
 puzzles(p){ready.then(()=>{theirs[p.key]=p.user;const at=z=>z.s[0].f.split(' ',2).join(' '),had=new Set(D.map(at));D.push(...(p.puzzles||[]).filter(z=>!had.has(at(z))));const j=held?D.findIndex(d=>d.k==held.k):-1;if(j>=0){F=held.F;M=held.M||0;held=null;if(S[D[j].k]!=1)load(j);else next(-1)}menu()})},
 practice(key){F='o:'+key;M=0;show('practice');if(!next(-1)){M=2;next(-1)}scrollTo(0,0)}});

// Moving progress between the old trainer, this app and backups.
const best=(a,b)=>!a?b:!b?a:Math.min(a,b);
$('exp').onclick=async()=>{const t=JSON.stringify({chess:1,s:S,c:C,o:openingProgress()});try{await navigator.clipboard.writeText(t);$('mv').textContent='Copied. Paste it somewhere safe, such as Notes.'}catch{$('code').value=t;$('code').select();$('mv').textContent='Select the code above and copy it.'}};
$('imp').onclick=()=>{let o;try{o=JSON.parse($('code').value.trim())}catch{}
 if(o?.chess!==1||typeof o.s!='object'||!o.s){$('mv').textContent="That doesn't look like a progress code. Copy the whole code and try again.";return}
 const known=new Set(D.map(d=>String(d.k)));let n=0;for(const [k,v] of Object.entries(o.s))if((known.has(k)||/^o-[\w-]+$/.test(k))&&(v===1||v===2)){S[k]=best(S[k],v);n++}
 for(const [k,v] of Object.entries(o.c||{}))if(v===true&&/^\d-\d$/.test(k)){C[k]=true;const e=$('k'+k.replace('-',''));if(e)e.checked=true}
 addOpeningProgress(o.o);save();put('bp-plan',C);$('code').value='';$('mv').textContent=`Added progress for ${n} puzzles.`;menu()};
$('inst2').hidden=app;
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.ready.then(()=>{$('off').textContent='Saved on this device. Everything except getting new games works offline.'})}
