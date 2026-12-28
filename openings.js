// The Openings tab: learn a line move by move, then play it from memory. Known lines come back for review.
import { Chess } from './vendor/chess.js';
import { parse, cells, mark, arrows } from './board.js';
import { OPENINGS, WHY, ALSO } from './repertoire.js';

const $ = i => document.getElementById(i);
const pct = v => Math.round(v * 100) + '%';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const DAYS = [1, 3, 7, 16, 35]; // wait after each clean run
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);

const ALL = OPENINGS.flatMap(o => o.lines.map(l => ({ ...l, o, key: o.id + ':' + l.m.replace(/ /g, '') , moves: l.m.split(' ') })));
// The first reply that belongs to this line alone, used to count how often I have met it.
for (const l of ALL) {
  const near = Math.max(...ALL.filter(x => x.o === l.o && x !== l).map(x => { let i = 0; while (i < l.moves.length && l.moves[i] === x.moves[i]) i++; return i; }));
  let p = near + 1; if ((p % 2 === 0) !== l.o.white) p++;
  l.branch = l.moves.slice(0, p).join(' ');
}

let S = {}, games = () => [], view = 'list', O = null, line = null, pos = [], at = 0, test = false, slips = 0, sel = null, msg = '', shown = false, queue = [], timer = 0;
let PUN = {}, K = {}, slip = null, way = 0, step = 0, quiz = null, all = false; // mistakes by position, ones I have punished, and the one on the board
const store = () => { try { localStorage.setItem('bp-open', JSON.stringify(S)); localStorage.setItem('bp-pun', JSON.stringify(K)); } catch { /* not kept */ } };
const state = l => { const s = S[l.key]; return !s ? 'new' : s.due <= today() ? 'due' : s.s > 0 ? 'ok' : 'due'; };
const due = () => ALL.filter(l => state(l) === 'due');

// My record from a position, leaving bullet out.
const starts = m => games().filter(g => g.tc !== 'bullet' && (g.m.replace(/[+#]/g, '') + ' ').startsWith(m + ' '));
const mineIn = (m, white) => starts(m).filter(g => !!g.w === white);
const rate = gs => pct(gs.reduce((a, g) => a + g.r, 0) / gs.length);
function record(o) { const gs = mineIn(o.at, o.white).filter(g => !(o.skip || []).some(k => (g.m.replace(/[+#]/g, '') + ' ').startsWith(k + ' '))); return gs.length ? `${plural(gs.length, 'game')}, you score ${rate(gs)}` : 'Not played yet'; }

export const openingProgress = () => ({ ...S, punished: K });
export function addOpeningProgress(o) {
  for (const l of ALL) { const n = o?.[l.key]; if (n && Number.isInteger(n.s) && Number.isInteger(n.due) && (!S[l.key] || n.s > S[l.key].s)) S[l.key] = { s: Math.max(0, Math.min(DAYS.length, n.s)), due: n.due }; }
  for (const [k, v] of Object.entries(o?.punished || {})) if (v === 1) K[k] = 1;
  store(); if (!BUSY.includes(view)) draw();
}

function list() {
  const d = due(), group = w => OPENINGS.filter(o => o.white === w).map(o => {
    const ls = ALL.filter(l => l.o === o), ok = ls.filter(l => state(l) === 'ok').length, again = ls.filter(l => state(l) === 'due').length;
    return `<button data-o="${o.id}"><span>${o.name}</span><span>${ok} of ${ls.length} known</span><i><b style="width:${100 * ok / ls.length}%"></b><u style="width:${100 * again / ls.length}%"></u></i><small>${o.tag}. ${record(o)}.</small></button>`;
  }).join('');
  $('open').innerHTML = `<h2>Openings</h2><p>Learn a line, then play it from memory. Lines you know come back for review after 1, 3, 7, 16 and 35 days.</p>
${d.length ? `<button id="orv" class="main" style="width:100%;margin:4px 0 6px">Review ${plural(d.length, 'line')}</button>` : ''}
<h3 style="margin-top:20px">When you have White</h3><div class="ops">${group(true)}</div><h3 style="margin-top:24px">When you have Black</h3><div class="ops">${group(false)}</div>`;
}
function detail() {
  const ls = ALL.filter(l => l.o === O), T = { new: 'New', due: 'Review', ok: 'Known' };
  $('open').innerHTML = `<button id="obk" class="back">&#8592; All openings</button><h2>${O.name}</h2><p class="dim">${O.white ? 'You have White' : 'You have Black'}. ${record(O)}.</p><p>${O.why}</p>
<div class="row" style="margin:14px 0 6px"><button id="oall" class="main">Practice all from memory</button>${spots(O).length ? '<button id="opun">Punish their mistakes</button>' : ''}</div>
${spots(O).length ? `<p class="dim">You have punished ${spots(O).filter(x => K[x.id]).length} of ${spots(O).length} mistakes in the quiz.</p>` : ''}
<div class="ops">${ls.map(l => { return `<button data-l="${ALL.indexOf(l)}"><span>${l.name}</span><span class="${state(l)}">${T[state(l)]}</span><small>${number(l.moves)}</small><small>${met(l)}</small></button>`; }).join('')}</div>`;
}
// How far my own games follow this line, counted at the last reply of theirs that I have really faced.
function met(l) {
  for (let ms = l.branch.split(' '); ms.length > l.o.at.split(' ').length; ms = ms.slice(0, -2)) {
    const gs = mineIn(ms.join(' '), l.o.white), i = ms.length - 1;
    if (gs.length) return `You have faced ${(i >> 1) + 1}${i % 2 ? '...' : '.'}${ms[i]} ${plural(gs.length, 'time')} and scored ${rate(gs)}.`;
  }
  return 'You have not met this yet.';
}
const number = ms => ms.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '.') + s).join(' ');

function begin(l, quiz) {
  clearTimeout(timer); line = l; O = l.o; test = quiz; at = 0; slips = 0; sel = null; msg = ''; shown = false; view = 'line';
  const c = new Chess(); pos = [{ f: c.fen() }];
  for (const s of l.moves) { const m = c.move(s); pos.push({ f: c.fen(), u: m.from + m.to, san: m.san }); }
  $('open').innerHTML = `<button id="obk" class="back">&#8592; ${O.name}</button><h3>${quiz ? O.name : l.name}</h3><div id="ob" class="board" role="group" aria-label="Opening board"></div><div id="ot" aria-live="polite"></div><div class="row" id="oa"></div><div id="px"></div>`;
  all = false; paint(); if (test) reply();
}
const mineAt = i => (i % 2 === 0) === O.white;
const upTo = i => line.moves.slice(0, i + 1).join(' ');
const note = i => WHY[upTo(i)] || '';
const also = i => (ALSO[upTo(i)] || '').split(' ').filter(Boolean); // moves that are as good as the one in the line
const no = i => `${(i >> 1) + 1}${i % 2 ? '...' : '.'} `;
// What I have played here before, when it was something else.
function habit(i) {
  const pre = line.moves.slice(0, i).join(' '), by = {};
  for (const g of (pre ? mineIn(pre, O.white) : games().filter(g => g.tc !== 'bullet' && !!g.w === O.white))) { const s = g.m.split(' ')[i]?.replace(/[+#]/g, ''); if (s) (by[s] ||= []).push(g); }
  const top = Object.entries(by).sort((a, b) => b[1].length - a[1].length)[0];
  return top && top[0] !== line.moves[i] && top[1].length >= 2 ? `You usually play ${top[0]} here: ${plural(top[1].length, 'game')}, ${rate(top[1])}.` : '';
}
function paint() {
  const p = pos[at], end = at === pos.length - 1, yours = !end && mineAt(at), hl = mark(p.u, 'last');
  const to = test && sel ? new Chess(p.f).moves({ square: sel, verbose: true }).map(m => m.to) : [];
  $('ob').innerHTML = cells(parse(p.f), O.white, (s, x) => `${hl[s] || ''} ${sel === s ? 'sel' : ''} ${to.includes(s) ? 'to' + (x ? ' cap' : '') : ''}`, 'button') + (test ? (shown && yours ? arrows([pos[at + 1].u], O.white) : '') : yours ? arrows([pos[at + 1].u], O.white) : '');
  if (test) {
    $('ot').innerHTML = end ? `<h3 class="${slips ? 'no' : 'ok'}">${slips ? `${plural(slips, 'slip')}. This line comes back today.` : 'You know this line'}</h3><p>${line.name}. ${slips ? 'Go through it once more, then try again.' : `Next review in ${plural(DAYS[S[line.key].s - 1], 'day')}.`}</p>`
      : `<h3>${yours ? 'Your move' : 'Their move'}</h3><p>${msg || (at ? '' : 'Play the line from memory.')}</p>`;
    $('oa').innerHTML = end ? `${queue.length ? '<button id="onx" class="main">Next line</button>' : '<button id="obk2" class="main">Done</button>'}<button id="oag">Try again</button><button id="oln">Go through it</button>` : `<button id="osh">Show the move</button>${queue.length ? `<span class="dim" style="align-self:center">${plural(queue.length, 'more line')} after this</span>` : ''}`;
  } else {
    const h = yours && habit(at);
    $('ot').innerHTML = end ? `<h3>That is the whole line</h3><p>${note(at - 1)}</p><p>Now play it from memory.</p>`
      : yours ? `<h3>Play ${no(at)}${pos[at + 1].san}</h3><p>${note(at)}</p>${also(at).length ? `<p class="dim">Also good here: ${also(at).join(', ')}.</p>` : ''}${h ? `<p class="dim">${h}</p>` : ''}` : `<h3>They play ${no(at)}${pos[at + 1].san}</h3><p>${at ? '' : 'White moves first.'}</p>`;
    $('oa').innerHTML = `<button id="opv" ${at ? '' : 'disabled'}>Back</button>${end ? '' : '<button id="ofw" class="main">Next move</button>'}<button id="oqz" class="${end ? 'main' : ''}">From memory</button>`;
  }
  $('px').innerHTML = !test && (end || !yours) ? mistakes() : '';
}
function reply() {
  if (at < pos.length - 1 && !mineAt(at)) timer = setTimeout(() => { at++; paint(); }, 600);
}
function finish() {
  const s = S[line.key]?.s || 0;
  S[line.key] = slips ? { s: 0, due: today() } : state(line) === 'ok' ? S[line.key] : { s: Math.min(DAYS.length, s + 1), due: today() + DAYS[Math.min(DAYS.length, s + 1) - 1] };
  store();
}
function tap(sq) {
  if (!test || at >= pos.length - 1 || !mineAt(at)) return;
  const g = new Chess(pos[at].f), x = g.get(sq), want = pos[at + 1];
  if (sel && g.moves({ square: sel, verbose: true }).some(m => m.to === sq)) {
    if (want.u === sel + sq) { msg = `<strong>${want.san}</strong> is right. ${note(at)}`; at++; shown = false; if (at === pos.length - 1) finish(); sel = null; paint(); return reply(); }
    const tried = g.move({ from: sel, to: sq, promotion: 'q' }).san; sel = null;
    if (!shown && also(at).includes(tried)) { msg = `<strong>${tried}</strong> is a good move here too, so it does not count as a slip. This line plays something else. Can you find it?`; return paint(); }
    if (!shown) slips++; shown = true; msg = `The line plays <strong>${want.san}</strong> here. ${note(at)} Play it to go on.`;
  } else sel = x && x.color === g.turn() && sel !== sq ? sq : null;
  paint();
}
// --- punishing mistakes ----------------------------------------------------------
// data/punish.json: position -> their bad replies { s: SAN, u, d: chance of winning given up, q: how likely
// a club player is to play it, p: my good answers, best first { s, c: centipawns, t: why, v: line } }
const keyOf = f => f.split(' ', 4).join(' ');
const SPOTS = new Map();
const bare = s => s.replace(/[+#]/g, '');
function spot(path, fen, m) { return { path, fen, m, id: keyOf(fen) + ' ' + m.u }; }
// Every mistake in an opening, once each.
function spots(o) {
  if (SPOTS.has(o)) return SPOTS.get(o);
  const by = new Map();
  for (const l of o.lines) {
    const c = new Chess(), ms = l.m.split(' ');
    for (let i = 0; i <= ms.length; i++) {
      if ((i % 2 === 0) !== o.white) for (const m of PUN[keyOf(c.fen())] || []) { const x = spot(ms.slice(0, i), c.fen(), m); if (!by.has(x.id)) by.set(x.id, x); }
      if (i < ms.length) c.move(ms[i]);
    }
  }
  SPOTS.set(o, [...by.values()]); return SPOTS.get(o);
}
const here = () => (PUN[keyOf(pos[at].f)] || []).map(m => spot(line.moves.slice(0, at), pos[at].f, m));
function faced(x) {
  const gs = mineIn([...x.path, bare(x.m.s)].join(' '), O.white), i = x.path.length + 1, good = x.m.p.map(p => bare(p.s));
  return gs.length ? { n: gs.length, ok: gs.filter(g => good.includes(bare(g.m.split(' ')[i] || ''))).length } : null;
}
const facedText = f => f ? `You have faced this ${plural(f.n, 'time')} and punished it ${f.ok ? plural(f.ok, 'time') : '0 times'}.` : '';
const kind = m => m.d >= 0.2 ? 'Blunder' : 'Mistake';
const answers = x => x.m.p.map(p => no(x.path.length + 1) + p.s).join(' or ');
function mistakes() {
  const xs = here(); if (!xs.length) return '';
  const show = all ? xs : xs.slice(0, 5);
  return `<h3 style="margin-top:22px">If they go wrong here</h3><p class="dim">${xs.length} ${xs.length === 1 ? 'reply' : 'replies'} you can punish, most likely first.</p><div class="ops">${show.map((x, i) => `<button data-p="${i}"><span>${no(at)}${x.m.s}</span><span class="${x.m.d >= 0.2 ? 'bl' : 'due'}">${kind(x.m)}</span><small>Punish with ${answers(x)}</small>${faced(x) ? `<small>${facedText(faced(x))}</small>` : ''}</button>`).join('')}</div>${show.length < xs.length ? `<button id="pall">Show all ${xs.length}</button>` : ''}`;
}
// Ten at a time: ones not solved yet, with the most likely mistakes coming up most.
const pickQuiz = () => spots(O).map(x => [Math.random() ** (1 / (x.m.q + 0.02 + (faced(x) ? 0.3 : 0))) - (K[x.id] ? 1 : 0), x]).sort((a, b) => b[0] - a[0]).slice(0, 10).map(x => x[1]);
function openSlip(x, ask = false) {
  clearTimeout(timer); slip = { ...x, ask, done: !ask, bad: false }; way = step = 0; sel = null; shown = false; msg = ''; view = 'slip';
  const c = new Chess(x.fen), m = c.move(x.m.s); slip.after = { f: c.fen(), u: m.from + m.to };
  $('open').innerHTML = `<button id="pbk" class="back">&#8592; ${ask ? O.name : 'Back to the line'}</button><h3>${ask ? 'Punish the mistake' : `${kind(x.m)}: ${no(x.path.length)}${x.m.s}`}</h3><div id="ob" class="board" role="group" aria-label="Opening board"></div><div id="ot" aria-live="polite"></div><div class="row" id="oa"></div><div id="px"></div>`;
  paintSlip(); scrollTo(0, 0);
}
function leaveSlip() { quiz = null; if (slip.ask) { view = 'detail'; draw(); scrollTo(0, 0); } else { const i = at, a = all; begin(line, false); at = i; all = a; paint(); } }
function paintSlip() {
  const x = slip, w = x.m.p[way], c = new Chess(x.after.f), ply = x.path.length + 1; let last = x.after.u;
  if (x.done) for (const z of w.v.slice(0, step)) { const [u] = z.split(' '); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); last = u; }
  const hl = mark(last, 'last'), to = sel ? c.moves({ square: sel, verbose: true }).map(m => m.to) : [], tip = x.done ? step === 0 : shown;
  $('ob').innerHTML = cells(parse(c.fen()), O.white, (s, p) => `${hl[s] || ''} ${sel === s ? 'sel' : ''} ${to.includes(s) ? 'to' + (p ? ' cap' : '') : ''}`, 'button') + (tip ? arrows([w.v[0].slice(0, 4)], O.white) : '');
  if (!x.done) {
    $('ot').innerHTML = `<h3>They played ${no(ply - 1)}${x.m.s}</h3><p>${msg || (shown ? `Play <strong>${w.s}</strong>. ${w.t}` : `It is a ${kind(x.m).toLowerCase()}. Find the best way to punish it.`)}</p>`;
    $('oa').innerHTML = `${shown ? '' : '<button id="psh">Show the move</button>'}${quiz.length ? `<span class="dim" style="align-self:center">${quiz.length} more after this</span>` : ''}`; $('px').innerHTML = ''; return;
  }
  const f = faced(x);
  $('ot').innerHTML = `<h3${x.ask ? ` class="${x.bad ? 'no' : 'ok'}"` : ''}>${x.ask ? (x.bad ? `The answer was ${w.s}` : `${w.s} is right`) : `Punish with ${no(ply)}${w.s}`}</h3><p>${w.t}</p><p class="dim">${no(ply)}${w.v.map((z, i) => ((ply + i) % 2 || !i ? '' : no(ply + i)) + z.split(' ')[1]).map((s, i) => i === step - 1 ? `<strong>${s}</strong>` : s).join(' ')}</p>${f ? `<p class="dim">${facedText(f)}</p>` : ''}`;
  $('oa').innerHTML = `<button id="ppv" ${step ? '' : 'disabled'}>Back</button><button id="pfw" ${step < w.v.length ? '' : 'disabled'} class="${x.ask ? '' : 'main'}">Next move</button>${x.ask ? `<button id="pnx" class="main">${quiz.length ? 'Next mistake' : 'Done'}</button>` : ''}`;
  $('px').innerHTML = x.m.p.length > 1 ? `<h3 style="margin-top:20px">All the ways to punish it</h3><div class="ops">${x.m.p.map((p, i) => `<button data-w="${i}" aria-pressed="${i === way}"><span>${no(ply)}${p.s}</span><span>${i ? 'Also good' : 'Best'}</span><small>${p.t}</small></button>`).join('')}</div>` : '';
}
function tapSlip(sq) {
  if (slip.done) return;
  const c = new Chess(slip.after.f), x = c.get(sq);
  if (sel && c.moves({ square: sel, verbose: true }).some(m => m.to === sq)) {
    const i = slip.m.p.findIndex(p => p.v[0].startsWith(sel + sq)), tried = c.move({ from: sel, to: sq, promotion: 'q' }).san; sel = null;
    if (i >= 0) { slip.done = true; way = i; step = 1; if (!slip.bad) { K[slip.id] = 1; store(); } }
    else { slip.bad = shown = true; msg = `${tried} is not one of the best answers here. Play <strong>${slip.m.p[0].s}</strong>. ${slip.m.p[0].t}`; }
  } else sel = x && x.color === c.turn() && sel !== sq ? sq : null;
  paintSlip();
}
function draw() { clearTimeout(timer); view === 'list' ? list() : view === 'detail' ? detail() : view === 'slip' ? paintSlip() : paint(); }
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

const BUSY = ['line', 'slip'];
export const refreshOpenings = () => { if (!BUSY.includes(view)) draw(); };
export function setupOpenings(mine, json) {
  games = mine; try { S = JSON.parse(localStorage.getItem('bp-open')) || {}; K = JSON.parse(localStorage.getItem('bp-pun')) || {}; } catch { S = {}; }
  json('punish.json').then(j => { PUN = j; SPOTS.clear(); if (!BUSY.includes(view)) draw(); else if (view === 'line') paint(); }).catch(() => {});
  list();
  $('open').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) return view === 'slip' ? tapSlip(b.dataset.s) : tap(b.dataset.s);
    if (b.dataset.p) { quiz = null; return openSlip(here()[+b.dataset.p]); }
    if (b.dataset.w) { way = +b.dataset.w; step = 0; return paintSlip(); }
    if (b.id === 'pall') { all = true; return paint(); }
    if (b.id === 'opun') { quiz = pickQuiz(); return openSlip(quiz.shift(), true); }
    if (b.id === 'pnx') return quiz.length ? openSlip(quiz.shift(), true) : leaveSlip();
    if (b.id === 'pbk') return leaveSlip();
    if (b.id === 'pfw' || b.id === 'ppv') { step += b.id === 'pfw' ? 1 : -1; return paintSlip(); }
    if (b.id === 'psh') { slip.bad = shown = true; return paintSlip(); }
    const go = q => { queue = q; begin(queue.shift(), true); scrollTo(0, 0); };
    if (b.dataset.o) { O = OPENINGS.find(o => o.id === b.dataset.o); view = 'detail'; draw(); scrollTo(0, 0); }
    else if (b.dataset.l) { queue = []; begin(ALL[+b.dataset.l], false); scrollTo(0, 0); }
    else if (b.id === 'orv') go(shuffle(due()));
    else if (b.id === 'oall') go(shuffle(ALL.filter(l => l.o === O)));
    else if (b.id === 'obk' || b.id === 'obk2') { queue = []; view = view === 'line' ? 'detail' : 'list'; draw(); scrollTo(0, 0); }
    else if (b.id === 'onx') go(queue);
    else if (b.id === 'oag' || b.id === 'oqz') begin(line, true);
    else if (b.id === 'oln') begin(line, false);
    else if (b.id === 'ofw') { at++; paint(); }
    else if (b.id === 'opv') { at--; paint(); }
    else if (b.id === 'osh' && mineAt(at)) { if (!shown) slips++; shown = true; msg = note(at); paint(); }
  };
}
