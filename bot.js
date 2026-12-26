// A stand-in for a real player. It repeats the moves they have played in the same position, then
// weighs every legal move the way club players do: what it takes, attacks, saves or overlooks.
import { Chess } from './vendor/chess.js';
import { win, phase } from './analyze.js';
import { TRAITS, traits, customs } from './traits.js';

const spot = fen => fen.split(' ', 3).join(' ');

// Position -> { san: weight }, from the first 10 moves of their latest 400 games. Newer games count for more.
export function book(games) {
  const b = new Map(), newest = games[0]?.d.slice(0, 4) || 0;
  for (const g of games.slice(0, 400)) {
    const c = new Chess(), w = newest - g.d.slice(0, 4) <= 1 ? 3 : 1, ms = g.m.split(' ', 20);
    for (let i = 0; i < ms.length; i++) {
      const mine = (i % 2 === 0) === !!g.w, k = mine && spot(c.fen());
      let m; try { m = c.move(ms[i]); } catch { break; }
      if (mine) { const at = b.get(k) || {}; at[m.san] = (at[m.san] || 0) + w; b.set(k, at); }
    }
  }
  return b;
}
function draw(pairs, rnd) {
  let r = rnd() * pairs.reduce((a, [, w]) => a + w, 0);
  for (const [x, w] of pairs) if ((r -= w) <= 0) return x;
  return pairs[pairs.length - 1][0];
}
// How much each trait in traits.js counts, learned from about 5,000 moves by club players rated
// 450 to 900. On games it had not seen, it matches the real move's odds far better than plain Stockfish.
const WEIGHTS = [-1.98, -0.91, 1.42, 0.72, 1.4, -6.52, 3.47, 1.37, 2.73, 2.93, 0.27, 0.35, 0.03, -0.01, 0.06, -0.69, 0.3, 0.82, -0.29, 0.53, 0.45, 0.51, 0.06, 1.27, 1.78, 0.16, 4.43, 4];
const SKILL = ['loss', 'bigLoss', 'hang'].map(t => TRAITS.indexOf(t));

// How careful they are, from their recent blunders. 1 is about 3.7 blunders per 100 moves.
export function skill(games) {
  const A = games.filter(g => g.a).slice(0, 80), e = games.find(g => g.e)?.e || 800;
  const n = A.reduce((x, g) => x + g.a.mv[0] + g.a.mv[1] + g.a.mv[2], 0), b = A.reduce((x, g) => x + g.a.bl[0] + g.a.bl[1] + g.a.bl[2], 0);
  const guess = Math.max(0.006, Math.min(0.1, 0.037 * Math.exp((850 - e) / 600)));
  return Math.max(0.7, Math.min(2.4, 1 + 0.49 * Math.log(0.037 / ((b + guess * 150) / (n + 150)))));
}
export const kitFor = games => ({ book: book(games), usual: customs(games.slice(0, 400)), skill: skill(games) });

// c: the game so far, as a Chess with its history. extra: added care, for a harder game.
export async function botMove(c, kit, engine, extra = 0, rnd = Math.random) {
  const fen = c.fen(), ply = c.history().length, known = kit.book.get(spot(fen));
  if (known) return { san: draw(Object.entries(known), rnd), known: true };
  const moves = c.moves({ verbose: true }).filter(m => !m.promotion || m.promotion === 'q');
  if (moves.length === 1) return { san: moves[0].san, quick: true };
  const seen = await engine.look(fen, { nodes: 20000, lines: c.moves().length }), top = win(seen[0].cp), lost = {};
  for (const x of seen) lost[x.pv[0]] = top - win(x.cp);
  const f = traits(c, moves, m => lost[m.from + m.to + (m.promotion || '')] ?? 0.5, kit.usual(c.turn() === 'w', ply), phase(c, ply) === 2 ? 1 : 0);
  const s = f.map(r => r.reduce((a, x, k) => a + x * WEIGHTS[k] * (SKILL.includes(k) ? kit.skill + extra : 1), 0)), best = Math.max(...s);
  // Moves a person would hardly ever consider are dropped.
  const pool = moves.map((m, i) => [m, Math.exp(s[i] - best)]).filter(x => x[1] > 0.03), m = draw(pool, rnd);
  return { san: m.san, quick: pool.length < 3 };
}
