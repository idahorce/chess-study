// A practice game against a stand-in for the selected opponent.
import { Chess } from './vendor/chess.js';
import { parse, cells, mark } from './board.js';
import { kitFor, botMove } from './bot.js';
import { engine } from './engine.js';

const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

export function setupPlay(who, review, run) {
  const box = $('game');
  let c = null, white = true, p = null, kit = null, sel = null, turn = 0, ended = '', src = '', told = '', hard = false;
  const slot = () => 'bot-' + p.key;
  const keep = () => { try { localStorage.setItem(slot(), JSON.stringify({ white, hard, m: c.history() })); } catch { /* not resumed later */ } };
  const mineNow = () => (c.turn() === 'w') === white;

  function result() {
    if (ended) return ended;
    if (!c.isGameOver()) return '';
    if (c.isCheckmate()) return mineNow() ? `Checkmate. ${p.user}'s bot wins.` : 'Checkmate. You win.';
    return c.isStalemate() ? 'Stalemate. The game is a draw.' : 'The game is a draw.';
  }
  function paint() {
    const h = c.history({ verbose: true }), l = h[h.length - 1], over = result(), hl = mark(l && l.from + l.to, 'last');
    const to = sel ? c.moves({ square: sel, verbose: true }).map(m => m.to) : [];
    $('gb').innerHTML = cells(parse(c.fen()), white, (s, x) => `${hl[s] || ''} ${sel === s ? 'sel' : ''} ${to.includes(s) ? 'to' + (x ? ' cap' : '') : ''}`, 'button');
    $('gt').textContent = over || (mineNow() ? (c.inCheck() ? 'You are in check' : 'Your move') : `${p.user}'s bot is thinking`);
    $('gs').textContent = told || src; $('gu').disabled = h.length < (white ? 1 : 2) || !!ended; $('gr').hidden = !!over; $('gv').hidden = !over || h.length < 10;
    $('gm').textContent = h.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '.') + m.san).join(' ');
  }
  const level = () => box.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.h === '1') === hard));
  async function reply() {
    const id = ++turn; paint();
    if (result() || mineNow()) return;
    const t = Date.now(), mv = await botMove(c, kit, engine(), hard ? 0.5 : 0);
    await new Promise(ok => setTimeout(ok, (mv.known || mv.quick ? 500 : 900 + Math.random() * 1300) - (Date.now() - t)));
    if (id !== turn) return;
    c.move(mv.san); src = mv.known ? `${p.user} has played ${mv.san} in this position.` : ''; keep(); paint();
  }
  function fresh(w, moves = []) {
    turn++; c = new Chess(); white = w; sel = null; ended = src = told = '';
    for (const m of moves) try { c.move(m); } catch { break; }
    keep(); reply();
  }
  box.addEventListener('start', () => {
    p = who(); kit = kitFor(p.games);
    const name = esc(p.user);
    box.innerHTML = `<button id="gx" style="background:none;padding-left:0">&#8592; Back to ${name}</button><h2 style="overflow-wrap:anywhere">${name}'s bot</h2>
<p class="dim">Plays the openings ${name} plays, then picks moves the way real players near that level do, with about as many mistakes as ${name} makes.</p>
<div class="seg" role="group" aria-label="Strength"><button data-h="0">Like ${name}</button><button data-h="1">Harder</button></div>
<div id="gb" class="board" role="group" aria-label="Practice game"></div><h3 id="gt" aria-live="polite" style="margin-top:12px"></h3><p id="gs" class="dim" aria-live="polite" style="min-height:24px"></p>
<div class="row"><button id="gv" class="main">Make puzzles from my mistakes</button><button id="gu">Take back</button><button id="gr">Resign</button><button id="gw">New game as White</button><button id="gk">New game as Black</button></div>
<p id="gm" class="dim" style="margin-top:14px"></p>`;
    let o; try { o = JSON.parse(localStorage.getItem(slot())); } catch { /* start over */ }
    hard = !!o?.hard; level();
    fresh(o?.white ?? true, Array.isArray(o?.m) ? o.m : []);
  });
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'gx') { turn++; box.hidden = true; $('rep').hidden = false; scrollTo(0, 0); return; }
    if (b.dataset.h) { hard = b.dataset.h === '1'; level(); return keep(); }
    if (b.id === 'gw' || b.id === 'gk') return fresh(b.id === 'gw');
    if (b.id === 'gr') { turn++; ended = `You resigned. ${p.user}'s bot wins.`; sel = null; return paint(); }
    if (b.id === 'gu') { turn++; told = src = ''; do c.undo(); while (c.history().length && !mineNow()); sel = null; keep(); return reply(); }
    if (b.id === 'gv') {
      b.disabled = true; told = 'Looking for your mistakes'; paint();
      const g = { id: 'bot-' + Date.now().toString(36), d: new Date().toISOString().slice(0, 10), o: p.user, w: white ? 1 : 0, m: c.history().join(' ') };
      return run(async () => { const n = await review(g); told = n ? `Added ${n} puzzle${n === 1 ? '' : 's'} to From your games in Practice.` : 'No clear mistakes to practice. Well played.'; paint(); }, 'gs').then(() => { b.disabled = false; });
    }
    const s = b.dataset.s; if (!s || result() || !mineNow()) return;
    const m = sel && c.moves({ square: sel, verbose: true }).find(x => x.to === s), x = c.get(s);
    if (m) { c.move({ from: sel, to: s, promotion: 'q' }); sel = null; src = ''; keep(); reply(); }
    else { sel = x && x.color === c.turn() && sel !== s ? s : null; paint(); }
  };
}
