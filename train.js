// Turns games into puzzles, and keeps players up to date when the app opens.
import { Chess } from './vendor/chess.js';
import { checkGame, makePuzzle } from './analyze.js';
import { book, habits, botMove } from './bot.js';
import { engine } from './engine.js';
import { ME, players, player, save, sync, addPuzzles } from './store.js';

// Check one game and keep its puzzles. My own games give the positions where I went wrong.
export async function study(p, g) {
  const { a, spots, own } = await checkGame(g, engine(), 8000), made = [];
  for (const s of p.key === ME ? own : spots) {
    const z = await makePuzzle(s, engine(), 120000, p.key, ME);
    if (z) made.push(z);
  }
  g.a = a; g.z = 1;
  return addPuzzles(p, made);
}

// A practice game the stand-in plays against itself, for when the real games run out.
async function invent(p) {
  const kit = { book: book(p.games), habits: habits(p.games).map(x => Math.max(x, 0.06)) }, c = new Chess();
  while (!c.isGameOver() && c.history().length < 90) c.move((await botMove(c.fen(), c.history().length, kit, engine())).san);
  return { id: 'made-' + Date.now().toString(36), d: '', o: '', w: Math.random() < 0.5 ? 1 : 0, m: c.history().join(' ') };
}

// Make puzzles until there are `want` new ones or stop() says so. Real games first, newest first.
export async function make(p, want, say, stop) {
  let n = 0;
  while (n < want && !stop()) {
    const g = p.games.find(x => !x.z);
    say(`${n} of ${want} made. ${g ? `Looking through ${p.key === ME ? 'your' : 'their'} game from ${g.d}` : 'All real games are used, so practice games are being played'}`);
    n += await study(p, g || await invent(p));
    await save(p);
  }
  return n;
}

// Runs each time the app opens: new games for me first, then for each saved opponent.
export async function refresh(news, busy) {
  if (navigator.onLine === false) return news({ offline: true });
  const r = { games: {}, puzzles: 0, failed: false }, list = players().sort((a, b) => (b.key === ME) - (a.key === ME));
  for (const p of list) {
    try { const n = await sync(p); if (n) r.games[p.key] = n; await save(p); news(r, p); } catch { r.failed = true; news(r); break; }
  }
  // Then study the new games quietly, a few each time, and give way to anything I start.
  for (const key of Object.keys(r.games)) for (const g of (player(key)?.games || []).filter(x => !x.z).slice(0, Math.min(8, r.games[key]))) {
    while (busy()) await new Promise(ok => setTimeout(ok, 1000));
    const p = player(key); if (!p) break;
    r.puzzles += await study(p, g); await save(p); news(r, p);
  }
}
