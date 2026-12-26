// Opponent section: get a player's games, compare them with mine, and rehearse the best lines.
import { Chess } from './vendor/chess.js';
import { parse, white, cells, mark } from './board.js';
import { ME, Problem, ready, players, player, save, remove, sync, addGames, addPuzzles } from './store.js';
import { make, refresh, study } from './train.js';
import { setupPlay } from './play.js';
import { setupOpenings, refreshOpenings } from './openings.js';
import { parsePGN, gameFor, mainPlayer, numbers, openings, comparable, matchup, findings, engineNumbers, score } from './scout.js';
import { judgeWith } from './analyze.js';
import { engine } from './engine.js';

const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const pct = v => v === null ? '-' : Math.round(v * 100) + '%';
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : w.endsWith('s') ? 'es' : 's'}`;
const NAMES = { all: 'All', rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', daily: 'Daily' };

// --- page ------------------------------------------------------------------
const mine = () => player(ME)?.games || [];
let cur = null, tc = 'all', when = 'all', busy = false, stop = false, lines = [], L = null, at = 0, drill = false, sel = null, note = '', hooks = {};
const BATCH = 25; // games checked per tap on the phone

const frame = `<div id="find"><h2>Know your opponent</h2><p>Enter a chess.com username. The app gets every game they have played and compares it with yours.</p>
<form class="field" id="of"><input id="on" aria-label="chess.com username" placeholder="chess.com username" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="search"><button class="main" id="og">Get games</button></form>
<label class="file">Open a file instead<input type="file" id="fp" accept=".pgn,.json,text/plain,application/json,application/x-chess-pgn"></label>
<p id="os" class="dim" aria-live="polite"></p><div id="saved"></div></div><div id="rep" hidden></div><div id="game" hidden></div>`;

function list() {
  $('saved').innerHTML = players().filter(p => p.key !== ME).sort((a, b) => b.at - a.at).map(p => `<button data-k="${esc(p.key)}"><span>${esc(p.user)}</span><span>${plural(p.games.length, 'game')}</span></button>`).join('');
}
async function run(job, box) {
  if (busy) return; busy = true; $('og').disabled = $('myup').disabled = true;
  try { await job(t => { if ($(box)) $(box).textContent = t; }); }
  catch (e) { if ($(box)) $(box).textContent = e instanceof Problem ? e.message : 'Something went wrong while reading those games. Try again.'; if (!(e instanceof Problem)) console.error(e); }
  busy = false; $('og').disabled = $('myup').disabled = false;
}
async function fetchOpponent(name, say) {
  const key = name.toLowerCase();
  if (key === ME) throw new Problem('That is you. Your games are in Settings.');
  say('Looking up ' + name);
  const p = player(key) || { key, user: name, games: [], puzzles: [], lines: {}, month: null, at: 0 };
  await sync(p, say);
  if (!p.games.length) throw new Problem(`${name} has no standard games on chess.com yet.`);
  await save(p); say(''); $('on').value = ''; list(); hooks.puzzles(p); open(p);
}
async function fromFile(file, say) {
  say('Reading ' + file.name);
  const body = await file.text();
  if (/^\s*\{/.test(body)) return fromPack(body, say);
  const parsed = parsePGN(body);
  if (!parsed.length) throw new Problem('No standard chess games found in that file.');
  const allMine = parsed.every(g => [g.h.White, g.h.Black].some(n => n.toLowerCase() === ME)), user = mainPlayer(parsed);
  if (!user) throw new Problem("Can't tell whose games these are. Use a file where one player is in every game.");
  const games = parsed.map(g => gameFor(g, user)).filter(Boolean), key = user.toLowerCase();
  if (key === ME && allMine) { const p = player(ME); addGames(p, games); await save(p); showMine(); say(`These are your games. You now have ${plural(p.games.length, 'game')} saved.`); return; }
  const p = player(key) || { key, user, games: [], puzzles: [], lines: {}, month: null };
  addGames(p, games); p.at = Date.now();
  await save(p); say(''); list(); hooks.puzzles(p); open(p);
}
// A finished report made elsewhere: games, engine results, puzzles and lines in one file.
async function fromPack(body, say) {
  let q; try { const o = JSON.parse(body); if (o.chess === 2) q = o.player; } catch { /* reported below */ }
  const okGame = g => g && ['id', 'm', 'd', 'o'].every(k => typeof g[k] === 'string');
  if (!q || !/^[\w-]{2,40}$/.test(q.user) || !Array.isArray(q.games) || !q.games.every(okGame)) throw new Problem("That file isn't an opponent report or a PGN.");
  const key = q.user.toLowerCase(), p = player(key) || { key, user: q.user, games: [], puzzles: [], lines: {}, month: null };
  addGames(p, q.games); addPuzzles(p, q.puzzles || []); p.lines = { ...p.lines, ...q.lines };
  if (q.month && (!p.month || q.month > p.month)) p.month = q.month;
  p.at = Date.now(); await save(p); say(''); list(); hooks.puzzles(p); open(p);
}
function showMine() { const g = mine(); refreshOpenings(); $('myg').textContent = g.length ? `${plural(g.length, 'game')} from ${ME}, newest ${g[0].d}. Opponents are compared with these.` : ''; }

function open(p) {
  cur = p; const c = {}; for (const g of p.games) c[g.tc] = (c[g.tc] || 0) + 1;
  // Rivals I meet often are shown whole, since we may not play at their usual speed.
  tc = (c.rapid || 0) >= 30 && p.games.filter(g => g.o.toLowerCase() === ME).length < 5 ? 'rapid' : 'all';
  when = pick(p.games, 'year').length >= 60 ? 'year' : 'all';
  $('find').hidden = $('game').hidden = true; $('rep').hidden = false; report(); scrollTo(0, 0);
}
const yearAgo = () => new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
const pick = (gs, w = when) => gs.filter(g => (tc === 'all' || g.tc === tc) && (w === 'all' || g.d >= yearAgo()));

function report() {
  const their = pick(cur.games), own = comparable(pick(mine(), 'all'), their), t = numbers(their), m = numbers(own);
  const c = { all: cur.games.length }; for (const g of cur.games) c[g.tc] = (c[g.tc] || 0) + 1;
  const kinds = Object.keys(NAMES).filter(k => c[k]);
  const rate = their.find(g => g.e)?.e, f = findings(their, own), h2h = cur.games.filter(g => g.o.toLowerCase() === ME);
  const row = (name, a, b, unit) => `<tr><td>${name}</td>${[a, b].map(x => `<td>${x.n ? pct(x.v) : '-'}<small>${plural(x.n, unit)}</small></td>`).join('')}</tr>`;
  const ops = w => { const o = openings(their, w).slice(0, 6); return o.length ? `<table><thead><tr><th>As ${w ? 'White' : 'Black'}</th><th>Games</th><th>Score</th></tr></thead><tbody>${o.map(x => `<tr><td>${esc(x.name)}</td><td>${x.n}</td><td>${pct(x.s)}</td></tr>`).join('')}</tbody></table>` : ''; };
  lines = cur.lines?.[tc] || cur.lines?.all || [];
  const e = engineNumbers(their), o = engineNumbers(own), left = their.length - e.games, pz = (cur.puzzles || []).length;
  const num = x => x.v === null ? '-' : x.v.toFixed(1);
  const erow = (name, a, b, f, unit) => `<tr><td>${name}</td>${[a, b].map(x => `<td>${x.n ? f(x) : '-'}<small>${plural(x.n, unit)}</small></td>`).join('')}</tr>`;
  $('rep').innerHTML = `<button id="back" style="background:none;padding-left:0">&#8592; All opponents</button>
<h2>${esc(cur.user)}</h2><p class="dim">${plural(their.length, tc === 'all' ? 'game' : NAMES[tc].toLowerCase() + ' game')}${rate && tc !== 'all' ? `, rated ${rate}` : ''}. They score ${pct(score(their))}.${h2h.length ? ` You have played ${plural(h2h.length, 'time')} and scored ${pct(1 - score(h2h))}.` : ''}</p>
<div class="seg" role="group" aria-label="Time control">${kinds.map(k => `<button data-tc="${k}" aria-pressed="${k === tc}">${NAMES[k]}</button>`).join('')}</div>
<div class="seg" role="group" aria-label="Period">${[['year', 'Last 12 months'], ['all', 'All time']].map(([k, n]) => `<button data-w="${k}" aria-pressed="${k === when}">${n}</button>`).join('')}</div>
${pz ? `<button id="pz" class="main" style="width:100%;margin:6px 0 0">Practice ${plural(pz, 'puzzle')} from their mistakes</button>` : ''}
<button id="bot" style="width:100%;margin:8px 0 0">Play a practice game against their bot</button>
${left ? `<div class="note" style="margin-top:14px"><p>${e.games ? `Stockfish has checked ${e.games} of these ${their.length} games.` : 'These games have not been checked by Stockfish yet. The check finds their blunders and makes puzzles from them.'}</p><div class="row"><button id="chk">Check ${plural(Math.min(BATCH, left), 'recent game')}</button></div><p id="cks" class="dim" aria-live="polite">Runs on your phone and takes a few minutes. Keep the app open.</p></div>` : ''}
<h2>How to beat them</h2>${f.length ? `<ul class="fx">${f.map(x => `<li><h3>${esc(x.h)}</h3><p>${esc(x.p)}</p></li>`).join('')}</ul>` : '<p>No clear weakness in these results. That needs at least 15 games with each color, so try All or start with the lines below.</p>'}
<h2>Lines to play</h2>${lines.length ? `<p class="dim">Built from what they play and what works for you. Stockfish checked each of your moves.</p><div class="lines" id="ls"></div><div id="mu"><div id="mb" class="board" role="group" aria-label="Opening line"></div><div><div class="row"><button id="mp" aria-label="Previous move">Back</button><button id="mn" class="main">Next move</button><button id="md">Test me</button></div><div id="mc" aria-live="polite" style="margin-top:12px"></div></div></div>` : '<p>Stockfish can build these from their openings and yours. It takes about a minute.</p><button id="mkl">Find my lines</button><p id="lks" class="dim" aria-live="polite" style="margin-top:8px"></p>'}
<h2>You and them</h2><table><thead><tr><th></th><th>Them</th><th>You</th></tr></thead><tbody>
${row('Score as White', t.white, m.white, 'game')}${row('Score as Black', t.black, m.black, 'game')}${row('Score in games of 40+ moves', t.long, m.long, 'game')}${row('Losses on time', t.time, m.time, 'loss')}${row('Losses by checkmate', t.mate, m.mate, 'loss')}${row('Losses before move 25', t.quick, m.quick, 'loss')}${tc === 'daily' ? '' : row('Clock left in a loss', t.left, m.left, 'loss')}</tbody></table>
${e.games ? `<h3 style="margin-top:22px">Checked by Stockfish</h3><table><thead><tr><th>Blunders per 100 moves</th><th>Them</th><th>You</th></tr></thead><tbody>${erow('Opening', e.opening, o.opening, num, 'move')}${erow('Middlegame', e.middle, o.middle, num, 'move')}${erow('Endgame', e.end, o.end, num, 'move')}${erow('Blunders by the other side let go', e.missed, o.missed, x => pct(x.v), 'chance')}${erow('Score when level after move 10', e.level, o.level, x => pct(x.v), 'game')}${erow('Score when 2+ pawns ahead', e.ahead, o.ahead, x => pct(x.v), 'game')}${erow('Score when 2+ pawns behind', e.behind, o.behind, x => pct(x.v), 'game')}</tbody></table>` : ''}
<h2>What they play</h2>${ops(true)}${ops(false)}
<div class="row" style="margin-top:26px"><button id="upd">Get new games</button>${lines.length ? '<button id="mkl">Rebuild lines</button>' : ''}<button id="del">Remove</button></div><p id="rs" class="dim" aria-live="polite" style="margin-top:10px"></p>${lines.length ? '<p id="lks" class="dim" aria-live="polite"></p>' : ''}`;
  if (lines.length) choose(0);
}

// --- opening lines -----------------------------------------------------------
// How far into the line the count l.n was taken: their first move against my White, their second against my Black.
const reached = l => { const t = l.line.map((x, i) => x.mine ? 0 : i + 1).filter(Boolean); return t[Math.min(t.length, l.white ? 1 : 2) - 1]; };
const text = l => l.line.map((x, i) => (i % 2 ? '' : i / 2 + 1 + '.') + x.san).join(' ');
function choose(i) {
  const c = new Chess(); L = { ...lines[i], i, pos: [{ f: c.fen() }] };
  for (const x of L.line) { let mv; try { mv = c.move(x.san); } catch { break; } L.pos.push({ f: c.fen(), u: mv.from + mv.to, san: mv.san, ...x }); }
  $('ls').innerHTML = lines.map((l, k) => `<button data-l="${k}" aria-pressed="${k === i}">${text(l)}<small>You are ${l.white ? 'White' : 'Black'}. They have played ${text({ line: l.line.slice(0, reached(l)) })} ${plural(l.n, 'time')}.</small></button>`).join('');
  at = 0; drill = false; note = ''; paint();
}
function paint() {
  const p = L.pos[at], yours = at < L.pos.length - 1 && L.pos[at + 1].mine;
  const legal = drill && yours && sel ? new Chess(p.f).moves({ square: sel, verbose: true }).map(m => m.to) : [];
  const h = mark(p.u, 'last');
  $('mb').innerHTML = cells(parse(p.f), L.white, (s, x) => `${h[s] || ''} ${sel === s ? 'sel' : ''} ${legal.includes(s) ? 'to' + (x ? ' cap' : '') : ''}`, 'button');
  $('mp').disabled = !at || drill; $('mn').disabled = drill; $('mn').textContent = at === L.pos.length - 1 ? 'Start over' : 'Next move'; $('md').textContent = drill ? 'Stop' : 'Test me';
  const no = n => Math.ceil(n / 2) + (n % 2 ? '. ' : '... ');
  const r = (x, w) => x.n ? `${w} ${pct(x.s)} over ${plural(x.n, 'game')}.` : '';
  $('mc').innerHTML = note ? `<p>${note}</p>` : drill ? `<p>${yours ? 'Play your move.' : ''}</p>`
    : !at ? `<p>${L.white ? 'You have White.' : 'You have Black.'} Tap Next move to go through the line, or Test me to play it from memory.</p>`
    : p.mine ? `<p><strong>${no(at)}${esc(p.san)}</strong> is your move.</p><p>${p.pick ? "Stockfish's choice. " : ''}${r(p.me, 'You score') || 'You have not played this yet.'}</p><p>${r(p.them, 'They score') ? r(p.them, 'They score').replace('over', 'against it over') : 'They have not faced this yet.'}</p>`
    : `<p><strong>${no(at)}${esc(p.san)}</strong> is what they usually play here, ${pct(p.share)} of the time over ${plural(p.them.n, 'game')}.</p>`;
}
function reply() { while (at < L.pos.length - 1 && !L.pos[at + 1].mine) at++; }
function tap(s) {
  if (!drill || at >= L.pos.length - 1) return;
  const p = L.pos[at], want = L.pos[at + 1], g = new Chess(p.f), piece = g.get(s);
  if (sel && g.moves({ square: sel, verbose: true }).some(m => m.to === s)) {
    if (want.u === sel + s) {
      at++; reply(); note = at >= L.pos.length - 1 ? 'You know this line. <strong>Well done.</strong>' : 'Right. Now your next move.';
      if (at >= L.pos.length - 1) drill = false;
    } else note = `The line plays <strong>${esc(want.san)}</strong> here. Try it.`;
    sel = null;
  } else sel = piece && piece.color === (white(p.f) ? 'w' : 'b') && sel !== s ? s : null;
  paint();
}

// --- the engine check on this device -------------------------------------------
async function check(say) {
  const p = cur, todo = pick(p.games).filter(g => !g.a).slice(0, BATCH); let made = 0;
  $('chk').disabled = false; $('chk').textContent = 'Stop'; stop = false;
  for (const [i, g] of todo.entries()) {
    if (stop) break;
    say(`Checking game ${i + 1} of ${todo.length}${made ? `, ${plural(made, 'puzzle')} so far` : ''}`);
    made += await study(p, g); await save(p);
  }
  hooks.puzzles(p); if (cur === p) report();
}
async function findLines(say) {
  const p = cur, k = tc; say('Working out your lines');
  const judge = judgeWith(engine(), 60000), b = pick(p.games, 'all'), a = comparable(pick(mine(), 'all'), b);
  const found = [...await matchup(a, b, true, judge), ...await matchup(a, b, false, judge)];
  if (!found.length) throw new Problem('There are too few games here to build a line. Try All.');
  (p.lines ||= {})[k] = found; await save(p); if (cur === p) report();
}
// The Make more button in Practice. key is a player; the built-in groups use my own games.
async function more(key, say) {
  const p = player(key || ME); if (!p?.games.length) throw new Problem('There are no saved games to use yet.');
  stop = false; $('more').disabled = false; $('more').textContent = 'Stop';
  let n = 0; try { n = await make(p, 10, say, () => stop); } finally { $('more').textContent = 'Make 10 more puzzles'; }
  hooks.puzzles(p); say(n ? `Added ${plural(n, 'puzzle')} to ${p.key === ME ? 'From your games' : 'Against ' + p.user}.` : 'Stopped.');
}
function news(r, p) {
  const n = r.games[ME] || 0, others = Object.entries(r.games).filter(([k]) => k !== ME);
  const line = [n && `${plural(n, 'new game')} of yours`, ...others.map(([k, x]) => `${plural(x, 'new game')} from ${player(k)?.user || k}`)].filter(Boolean).join(', ');
  $('mys').textContent = r.offline ? 'You are offline. The app checks for new games the next time it opens.' : r.failed ? "Couldn't reach chess.com when the app opened. Try Get my latest games." : 'Checked for new games when the app opened.';
  $('news').hidden = !line; $('news').textContent = line ? `Found ${line}.${r.puzzles ? ` Made ${plural(r.puzzles, 'new puzzle')} from them.` : ''}` : '';
  showMine(); list(); if (p?.puzzles?.length) hooks.puzzles(p);
}

export function setupOpponents(json, h) {
  hooks = h; $('opp').innerHTML = frame; setupOpenings(mine, json);
  setupPlay(() => cur, async (g, say) => { // a finished practice game becomes puzzles from my mistakes
    const p = player(ME), n = await study(p, { ...g }); await save(p); hooks.puzzles(p); return n;
  }, run);
  ready().then(async () => {
    if (!player(ME)) try { const games = await json('my-games.json'); await save({ key: ME, user: ME, games, puzzles: [], month: games[0].d.slice(0, 7).replace('-', '/'), at: Date.now() }); } catch { /* no comparison data yet */ }
    players().forEach(p => p.puzzles?.length && hooks.puzzles(p)); showMine(); list();
    refresh(news, () => busy).catch(() => {});
  });
  $('more').onclick = () => { if ($('more').textContent === 'Stop') { stop = true; $('more').disabled = true; return; } run(say => more(hooks.group(), say), 'mos').then(() => { $('more').disabled = false; }); };
  $('of').onsubmit = e => {
    e.preventDefault(); const n = $('on').value.trim().replace(/^.*\//, '').replace(/^@/, '');
    if (!/^[\w-]{2,40}$/.test(n)) { $('os').textContent = 'Enter a chess.com username.'; return; }
    $('on').blur(); run(say => fetchOpponent(n, say), 'os');
  };
  $('fp').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) run(say => fromFile(f, say), 'os'); };
  $('saved').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) open(player(k)); };
  $('myup').onclick = () => run(async say => { const p = player(ME), n = await sync(p, say); await save(p); showMine(); say(n ? `Added ${plural(n, 'game')}.` : 'Up to date.'); }, 'mys');
  let sure = 0;
  $('rep').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) return tap(b.dataset.s);
    if (b.dataset.tc) { tc = b.dataset.tc; const y = scrollY; report(); scrollTo(0, y); return; }
    if (b.dataset.w) { when = b.dataset.w; const y = scrollY; report(); scrollTo(0, y); return; }
    if (b.id === 'pz') return hooks.practice(cur.key);
    if (b.id === 'chk') { if (b.textContent === 'Stop') { stop = true; b.disabled = true; return; } return run(check, 'cks'); }
    if (b.id === 'mkl') { b.disabled = true; return run(findLines, 'lks').then(() => { b.disabled = false; }); }
    if (b.dataset.l) return sel = null, choose(+b.dataset.l);
    if (b.id === 'back') { $('rep').hidden = true; $('find').hidden = false; scrollTo(0, 0); }
    if (b.id === 'mn') { note = ''; at = at === L.pos.length - 1 ? 0 : at + 1; paint(); }
    if (b.id === 'mp') { note = ''; at--; paint(); }
    if (b.id === 'md') { drill = !drill; sel = null; note = ''; at = 0; if (drill) reply(); paint(); }
    if (b.id === 'upd') run(async say => { const p = cur, n = await sync(p, say); await save(p); list(); report(); $('rs').textContent = n ? `Added ${plural(n, 'game')}.` : 'No new games.'; }, 'rs');
    if (b.id === 'bot') { $('rep').hidden = true; $('game').hidden = false; $('game').dispatchEvent(new Event('start')); scrollTo(0, 0); return; }
    if (b.id === 'del') {
      if (sure !== cur.key) { sure = cur.key; b.textContent = 'Tap again to remove'; return; }
      sure = 0; await remove(cur.key); hooks.gone(cur.key); list(); $('rep').hidden = true; $('find').hidden = false; scrollTo(0, 0);
    }
  };
}
