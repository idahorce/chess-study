// A stand-in for a real player. It repeats the moves they have played in the same position, then
// lets Stockfish suggest moves and errs about as often as they do in that part of the game.
import { Chess } from './vendor/chess.js';
import { win, phase } from './analyze.js';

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
// How often they blunder in each phase. Unchecked players get a guess from their rating.
export function habits(games) {
  const A = games.filter(g => g.a).slice(0, 150), e = games.find(g => g.e)?.e || 800;
  const guess = Math.max(0.01, Math.min(0.12, 0.13 - e / 14000));
  return [0, 1, 2].map(i => {
    const n = A.reduce((x, g) => x + g.a.mv[i], 0), b = A.reduce((x, g) => x + g.a.bl[i], 0);
    return (b + guess * 60) / (n + 60);
  });
}
export async function botMove(fen, ply, { book: b, habits: h }, engine, rnd = Math.random) {
  const c = new Chess(fen), known = b.get(spot(fen));
  if (known) return { san: draw(Object.entries(known), rnd), known: true };
  const legal = c.moves();
  if (legal.length === 1) return { san: legal[0] };
  // Many positions offer no real way to go wrong, so slips are drawn more often than the target rate.
  const slip = rnd() < 2 * h[phase(c, ply)];
  const seen = (await engine.look(fen, { nodes: slip ? 60000 : 25000, lines: Math.min(slip ? 40 : 10, legal.length) })).map(x => ({ u: x.pv[0], w: win(x.cp) }));
  const top = seen[0].w;
  let pool = seen.filter(x => slip ? top - x.w >= 0.2 : top - x.w < 0.18);
  if (!pool.length) pool = slip ? seen.slice(-5) : seen;
  const u = draw(pool.map(x => [x.u, Math.exp(-(top - x.w) / (slip ? 0.25 : 0.07))]), rnd);
  return { san: c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san };
}
