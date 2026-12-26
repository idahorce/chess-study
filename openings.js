// The Openings tab: learn a line move by move, then play it from memory. Known lines come back for review.
import { Chess } from './vendor/chess.js';
import { parse, cells, mark, arrows } from './board.js';
import { OPENINGS } from './repertoire.js';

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
const store = () => { try { localStorage.setItem('bp-open', JSON.stringify(S)); } catch { /* not kept */ } };
const state = l => { const s = S[l.key]; return !s ? 'new' : s.due <= today() ? 'due' : s.s > 0 ? 'ok' : 'due'; };
const due = () => ALL.filter(l => state(l) === 'due');

// My record from a position, leaving bullet out.
const starts = m => games().filter(g => g.tc !== 'bullet' && (g.m.replace(/[+#]/g, '') + ' ').startsWith(m + ' '));
const mineIn = (m, white) => starts(m).filter(g => !!g.w === white);
const rate = gs => pct(gs.reduce((a, g) => a + g.r, 0) / gs.length);
function record(o) { const gs = mineIn(o.at, o.white).filter(g => !(o.skip || []).some(k => (g.m.replace(/[+#]/g, '') + ' ').startsWith(k + ' '))); return gs.length ? `${plural(gs.length, 'game')}, you score ${rate(gs)}` : 'Not played yet'; }

export const openingProgress = () => S;
export function addOpeningProgress(o) {
  for (const l of ALL) { const n = o?.[l.key]; if (n && Number.isInteger(n.s) && Number.isInteger(n.due) && (!S[l.key] || n.s > S[l.key].s)) S[l.key] = { s: Math.max(0, Math.min(DAYS.length, n.s)), due: n.due }; }
  store(); if (view !== 'line') draw();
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
<div class="row" style="margin:14px 0 6px"><button id="oall" class="main">Practice all from memory</button></div>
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
  $('open').innerHTML = `<button id="obk" class="back">&#8592; ${O.name}</button><h3>${quiz ? O.name : l.name}</h3><div id="ob" class="board" role="group" aria-label="Opening board"></div><div id="ot" aria-live="polite"></div><div class="row" id="oa"></div>`;
  paint(); if (test) reply();
}
const mineAt = i => (i % 2 === 0) === O.white;
const note = i => line.n[Math.floor(i / 2)];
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
      : yours ? `<h3>Play ${no(at)}${pos[at + 1].san}</h3><p>${note(at)}</p>${h ? `<p class="dim">${h}</p>` : ''}` : `<h3>They play ${no(at)}${pos[at + 1].san}</h3><p>${at ? '' : 'White moves first.'}</p>`;
    $('oa').innerHTML = `<button id="opv" ${at ? '' : 'disabled'}>Back</button>${end ? '' : '<button id="ofw" class="main">Next move</button>'}<button id="oqz" class="${end ? 'main' : ''}">From memory</button>`;
  }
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
    if (!shown) slips++; shown = true; msg = `The line plays <strong>${want.san}</strong> here. ${note(at)} Play it to go on.`; sel = null;
  } else sel = x && x.color === g.turn() && sel !== sq ? sq : null;
  paint();
}
function draw() { clearTimeout(timer); view === 'list' ? list() : view === 'detail' ? detail() : paint(); }
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

export const refreshOpenings = () => { if (view !== 'line') draw(); };
export function setupOpenings(mine) {
  games = mine; try { S = JSON.parse(localStorage.getItem('bp-open')) || {}; } catch { S = {}; }
  list();
  $('open').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) return tap(b.dataset.s);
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
