// The engine check, shared by the phone and by Node. `engine.look(fen, { nodes, lines })` returns
// [{ cp, mate, pv }] from the side to move's view, best first.
import { Chess } from './vendor/chess.js';

export const win = cp => 1 / (1 + Math.exp(-0.00368 * Math.max(-1500, Math.min(1500, cp))));
const BLUNDER = 0.2; // chance of winning lost in one move
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const uci = m => m.from + m.to + (m.promotion || '');
const obj = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

export function material(c, side) {
  let t = 0; for (const row of c.board()) for (const p of row) if (p) t += p.color === side ? VAL[p.type] : -VAL[p.type];
  return t;
}
export function phase(c, ply) {
  if (ply < 20) return 0;
  let n = 0; for (const row of c.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') n++;
  return n <= 6 ? 2 : 1;
}
// Moves of a line as { f: position after, u, san, cap }
export function walk(fen, pv, max = 5) {
  const c = new Chess(fen), out = [];
  for (const u of pv.slice(0, max)) { let m; try { m = c.move(obj(u)); } catch { break; } out.push({ f: c.fen(), u, san: m.san, cap: m.captured }); }
  return out;
}
const mated = x => x.mate !== null && x.mate !== undefined;

// Check one game. Returns the summary kept with the game, and positions that could be puzzles.
export async function checkGame(g, engine, nodes) {
  const c = new Chess(), fens = [c.fen()], mv = [], ph = [];
  for (const san of g.m.split(' ')) { ph.push(phase(c, mv.length)); let m; try { m = c.move(san); } catch { break; } mv.push(m); fens.push(c.fen()); }
  const cps = [];
  for (let i = 0; i < fens.length; i++) {
    const e = new Chess(fens[i]);
    if (e.isCheckmate()) { cps.push(-10000); continue; }
    if (e.isGameOver()) { cps.push(0); continue; }
    cps.push((await engine.look(fens[i], { nodes }))[0].cp);
  }
  const a = { bl: [0, 0, 0], mv: [0, 0, 0], ch: 0, mi: 0, at: null }, spots = [], own = [], bad = [];
  for (let i = 0; i < mv.length; i++) {
    const them = (i % 2 === 0) === !!g.w, drop = win(cps[i]) - win(-cps[i + 1]);
    bad.push(drop >= BLUNDER);
    if (them) {
      a.mv[ph[i]]++; if (bad[i]) a.bl[ph[i]]++;
      if (i && bad[i - 1]) { a.ch++; if (drop >= 0.1) a.mi++; }
    }
    // The move this player should have found.
    if (them && bad[i] && i > 3 && cps[i] > -150) own.push({ id: g.id, d: g.d, i, fen: fens[i], last: uci(mv[i - 1]), lastSan: mv[i - 1].san, pu: uci(mv[i]), played: mv[i].san, drop, mine: true });
    // Their mistake, and the reply is the puzzle.
    if (them && bad[i] && cps[i + 1] >= 150 && cps[i] > -500 && i + 1 < mv.length) spots.push({ id: g.id, d: g.d, o: g.o, i: i + 1, fen: fens[i + 1], last: uci(mv[i]), lastSan: mv[i].san, pu: uci(mv[i + 1]), played: mv[i + 1].san, drop });
  }
  if (mv.length > 20) a.at = Math.max(-2000, Math.min(2000, g.w ? cps[20] : -cps[20]));
  return { a, spots, own };
}

const list = n => n >= 9 ? 'a queen' : n >= 5 ? 'a rook' : n >= 3 ? 'a piece' : n === 2 ? 'two pawns' : 'a pawn';
const about = cp => Math.abs(cp) >= 9000 ? (cp > 0 ? 'winning by force' : 'getting checkmated') : Math.abs(cp) < 60 ? 'about level' : `about ${Math.max(1, Math.round(Math.abs(cp) / 100))} pawn${Math.round(Math.abs(cp) / 100) > 1 ? 's' : ''} ${cp > 0 ? 'ahead' : 'behind'}`;
// Material won by the side to move once a line has settled.
function gain(fen, line) {
  const c0 = new Chess(fen), side = c0.turn(), start = material(c0, side);
  const q = line.length % 2 === 1 && line[line.length - 1]?.cap ? line.slice(0, -1) : line;
  return q.length ? material(new Chess(q[q.length - 1].f), side) - start : 0;
}

// What a strong move does, in words. x is a search result, v its line from walk().
export function idea(fen, x, v) {
  const c = new Chess(fen), first = v[0], m = c.moves({ verbose: true }).find(z => uci(z) === first.u), after = new Chess(first.f), us = c.turn();
  const hit = []; // valuable pieces the moved piece now attacks
  for (const row of after.board()) for (const p of row) if (p && p.color !== us && (VAL[p.type] > VAL[m.piece] || p.type === 'k' || !after.isAttacked(p.square, p.color)) && p.type !== 'p' && after.attackers(p.square, us).includes(m.to)) hit.push(p.type);
  const got = gain(fen, v), check = after.inCheck(), free = m.captured && !c.isAttacked(m.to, us === 'w' ? 'b' : 'w');
  const text = mated(x) ? (x.mate === 1 ? 'It is checkmate.' : `It forces checkmate in ${x.mate}.`)
    : (free ? `The ${NAME[m.captured]} on ${m.to} had no protection.` : hit.length > 1 ? `It attacks the ${hit.map(h => h === 'k' ? 'king' : NAME[h]).slice(0, 2).join(' and the ')} at the same time.` : check ? 'The check leaves them no time to fix their position.' : m.captured ? 'The capture works because of what follows.' : x.cp >= 200 ? 'A quiet move, and they are already in serious trouble.' : 'The strongest move here, and it keeps your advantage.')
      + (got >= 1 ? ` The line wins ${list(got)}.` : '') + ` You end up ${about(x.cp)}.`;
  return { m, hit, got, check, free, text };
}

// Turn a spot into a puzzle for the trainer, or null when there isn't one clear answer.
export async function makePuzzle(s, engine, nodes, key, my = '') {
  const [x, y] = await engine.look(s.fen, { nodes, lines: 2 });
  if (!x || !y || x.cp < (s.mine ? -100 : 200) || win(x.cp) - win(y.cp) < 0.15 || (mated(x) && mated(y) && y.mate > 0)) return null;
  const v = walk(s.fen, x.pv, mated(x) ? Math.min(9, 2 * x.mate - 1) : 5);
  if (!v.length) return null;
  const first = v[0], legal = new Chess(s.fen).moves({ verbose: true }), { m, hit, check, text: why } = idea(s.fen, x, v);
  const t = mated(x) ? 4 : hit.length > 1 ? 3 : m.captured || check ? 5 : 0;
  const no = s.i >> 1, text = v.map((z, n) => { const p = s.i + n; return (p % 2 === 0 ? `${(p >> 1) + 1}. ` : n ? '' : `${(p >> 1) + 1}... `) + z.san; }).join(' ');
  return { k: `o-${key}-${s.id.split('/').pop()}-${s.i}`, o: key, t, v: v.map((z, n) => ({ f: z.f, u: z.u, n: `${((s.i + n) >> 1) + 1}${(s.i + n) % 2 ? '...' : '.'} ${z.san}` })),
    s: [{ f: s.fen, g: legal.map(uci), b: first.u, a: first.f }], san: first.san, line: text, why: `They had just played ${s.lastSan}. ${why}`,
    hint: mated(x) ? 'There is a forced checkmate.' : check ? 'Start with a check.' : m.captured ? 'Something can be taken.' : 'Look for a quiet move that makes a threat.',
    played: s.played, pu: s.pu, last: s.last, when: s.d, no: no + 1, x: Math.round(x.cp), me: s.mine || (my && s.o?.toLowerCase() === my) ? 1 : 0 };
}

// Why a try is wrong, worked out on the spot. Same shape as the entries in data/wrong.json.
export async function explain(fen, move, best, engine) {
  const c = new Chess(fen), m = c.move(obj(move)), at = c.fen();
  const [b] = await engine.look(fen, { nodes: 60000 });
  if (c.isGameOver()) return [c.isCheckmate() ? 'That is checkmate too.' : 'That ends the game in a draw. You were winning.', [`${uci(m)} ${m.san}`], c.isCheckmate() ? 1 : 0];
  const [r] = await engine.look(at, { nodes: 60000 }), cp = -r.cp;
  if (win(b.cp) - win(cp) < 0.04) return ['', [`${uci(m)} ${m.san}`], 1];
  const v = walk(at, r.pv, mated(r) && r.mate > 0 ? Math.min(5, 2 * r.mate - 1) : 4), lost = gain(at, v), one = v[0];
  const head = mated(r) && r.mate > 0 ? (r.mate === 1 ? `${one.san} is checkmate.` : `${one.san} starts a forced checkmate.`)
    : lost >= 1 ? `They answer ${one.san} and win ${list(lost)}.` : `They answer ${one.san}, and your chance is gone.`;
  return [`${head} You go from ${about(b.cp)} to ${about(cp)}.`, [`${uci(m)} ${m.san}`, ...v.map(z => `${z.u} ${z.san}`)], 0];
}

// Judge for scout.matchup, with a memory so shared positions are looked at once.
export function judgeWith(engine, nodes) {
  const seen = new Map();
  return async path => {
    const c = new Chess(); try { for (const s of path) c.move(s); } catch { return null; }
    const f = c.fen(); if (seen.has(f)) return seen.get(f);
    const [x] = await engine.look(f, { nodes }), r = x && { win: win(x.cp), best: walk(f, x.pv, 1)[0]?.san.replace(/[+#]$/, '') };
    seen.set(f, r); return r;
  };
}

// One UCI line of search output -> { i, cp, mate, pv }
export function readInfo(l) {
  const s = / score (cp|mate) (-?\d+)/.exec(l), pv = / pv (.+)$/.exec(l);
  if (!s || !pv || /(upper|lower)bound/.test(l)) return null;
  const v = +s[2], mate = s[1] === 'mate' ? v : null;
  return { i: +(/ multipv (\d+)/.exec(l)?.[1] || 1) - 1, mate, cp: mate === null ? v : (v > 0 ? 10000 : -10000) - v, pv: pv[1].trim().split(' ') };
}
// Any UCI engine: send(text), and feed(line) is called with each line of output.
export function uciEngine(send) {
  let out = [], done = null, lines = 1, queue = Promise.resolve();
  send('uci'); send('isready');
  return {
    feed(l) { if (l.startsWith('info')) { const r = readInfo(l); if (r) out[r.i] = r; } else if (l.startsWith('bestmove') && done) { const d = done; done = null; d(out.filter(Boolean)); } },
    look(fen, { nodes, lines: n = 1 }) {
      return queue = queue.then(() => new Promise(ok => { out = []; done = ok; if (n !== lines) send(`setoption name MultiPV value ${lines = n}`); send('position fen ' + fen); send('go nodes ' + nodes); }));
    }
  };
}
