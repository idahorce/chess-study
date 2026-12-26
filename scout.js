// Pure functions: turn PGN text into small game records and compare two players.
// No page access here, so the same code runs in the app and in Node.

const LOSS = { checkmate: 'mate', time: 'time', resignation: 'resign', abandoned: 'left' };

export function timeClass(tc) {
  if (!tc || tc === '-') return 'other';
  if (tc.includes('/')) return 'daily';
  const [base, inc = 0] = tc.split('+').map(Number);
  const t = base + 40 * inc;
  return t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'rapid';
}

// "Kings-Pawn-Opening-Kings-Gambit-3.Nf3-d6" -> "Kings Pawn Opening Kings Gambit"
export function openingName(url) {
  if (!url) return '';
  return decodeURIComponent(url.split('/').pop()).replace(/-?\d+\.+.*$/, '').replace(/-/g, ' ').trim();
}

function secs(s) { return s.split(':').reduce((a, b) => a * 60 + +b, 0); }

// Every game in the text, with both player names. Variants and set positions are skipped.
export function parsePGN(text) {
  const out = [];
  for (const part of text.replace(/\r/g, '').split(/\n(?=\[Event )/)) {
    const h = {};
    for (const m of part.matchAll(/^\[(\w+) "(.*)"\]$/gm)) h[m[1]] = m[2];
    if (!h.White || !h.Black || h.SetUp === '1' || h.FEN) continue;
    if (h.Variant && !/^(standard|chess)$/i.test(h.Variant)) continue;
    const res = { '1-0': 1, '0-1': 0, '1/2-1/2': 0.5 }[h.Result];
    if (res === undefined) continue;
    const body = part.replace(/^\[.*\]$/gm, '');
    const clk = [...body.matchAll(/\[%clk ([\d:.]+)\]/g)].map(m => secs(m[1]));
    let bare = body.replace(/\{[^}]*\}/g, ' ');
    while (/\([^()]*\)/.test(bare)) bare = bare.replace(/\([^()]*\)/g, ' ');
    const moves = bare.split(/\s+/).map(t => t.replace(/^\d+\.+/, '').replace(/[!?]+$/, ''))
      .filter(t => /^([KQRBN][a-h1-8]?[a-h1-8]?x?[a-h][1-8]|[a-h](x[a-h])?[1-8](=[QRBN])?|O-O(-O)?)[+#]?$/.test(t));
    if (!moves.length) continue;
    const term = (h.Termination || '').toLowerCase();
    const how = res === 0.5 ? 'draw' : LOSS[Object.keys(LOSS).find(k => term.includes(k))] || 'other';
    out.push({ h, res, moves, clk, how });
  }
  return out;
}

// The small record the app stores, seen from one player's side.
export function gameFor(g, user) {
  const u = user.toLowerCase(), w = g.h.White.toLowerCase() === u;
  if (!w && g.h.Black.toLowerCase() !== u) return null;
  const mine = g.clk.filter((_, i) => (i % 2 === 0) === w);
  return {
    id: g.h.Link || [g.h.White, g.h.Black, g.h.UTCDate || g.h.Date, g.h.UTCTime || '', g.moves.length].join('|'),
    d: (g.h.UTCDate || g.h.Date || '').replace(/\./g, '-'),
    w: w ? 1 : 0, r: w ? g.res : 1 - g.res, how: g.how, tc: timeClass(g.h.TimeControl),
    n: Math.ceil(g.moves.length / 2), m: g.moves.join(' '), st: /stalemate/i.test(g.h.Termination || '') ? 1 : 0,
    e: +(w ? g.h.WhiteElo : g.h.BlackElo) || 0, o: w ? g.h.Black : g.h.White,
    c: g.clk.length > 1 && !(g.h.TimeControl || '').includes('/') ? Math.round(mine[mine.length - 1]) : null,
    base: parseInt(g.h.TimeControl) || 0, eco: openingName(g.h.ECOUrl)
  };
}

export function mainPlayer(parsed) {
  const c = {};
  for (const g of parsed) for (const p of [g.h.White, g.h.Black]) c[p] = (c[p] || 0) + 1;
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]);
  if (!top.length || (top[1] && top[1][1] === top[0][1])) return null;
  return top[0][0];
}

export const score = gs => gs.length ? gs.reduce((a, g) => a + g.r, 0) / gs.length : null;
// My games worth comparing: bullet only counts against people who play bullet.
export const comparable = (my, their) => their.filter(g => g.tc === 'bullet').length > their.length / 5 ? my : my.filter(g => g.tc !== 'bullet');
const share = (gs, f) => gs.length ? gs.filter(f).length / gs.length : null;
const median = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null;

export function numbers(gs) {
  const L = gs.filter(g => g.r === 0), cl = L.filter(g => g.c !== null && g.base);
  const of = (v, n) => ({ v, n });
  const W = gs.filter(g => g.w), B = gs.filter(g => !g.w), long = gs.filter(g => g.n >= 40);
  return {
    white: of(score(W), W.length), black: of(score(B), B.length), long: of(score(long), long.length),
    time: of(share(L, g => g.how === 'time'), L.length), mate: of(share(L, g => g.how === 'mate'), L.length),
    quick: of(share(L, g => g.n < 25), L.length),
    left: of(median(cl.filter(g => g.how !== 'time').map(g => g.c / g.base)), cl.filter(g => g.how !== 'time').length)
  };
}

export function openings(gs, white, min = 5) {
  const by = {};
  for (const g of gs) if (g.w === (white ? 1 : 0) && g.eco) (by[g.eco] ||= []).push(g);
  return Object.entries(by).map(([name, a]) => ({ name, n: a.length, s: score(a) })).filter(o => o.n >= min).sort((a, b) => b.n - a.n);
}

// Opening tree: moves so far -> next move -> {n, sum}
function tree(gs, white) {
  const t = {};
  for (const g of gs) {
    if (g.w !== (white ? 1 : 0)) continue;
    const m = g.m.split(' ', 20).map(x => x.replace(/[+#]$/, ''));
    for (let i = 0; i < m.length; i++) {
      const at = (t[m.slice(0, i).join(' ')] ||= {}), s = (at[m[i]] ||= { n: 0, sum: 0 });
      s.n++; s.sum += g.r;
    }
  }
  return t;
}
const PRIOR = 8; // pulls small samples toward 50%
const fair = s => s ? (s.sum + PRIOR / 2) / (s.n + PRIOR) : 0.5;
const stat = s => s ? { n: s.n, s: s.sum / s.n } : { n: 0, s: null };
const count = o => Object.values(o).reduce((x, s) => x + s.n, 0);

// Lines to play against this person. My moves: ones I or their opponents have played that the engine
// also accepts, else the engine's own choice. Their moves: what they play most.
// judge(sans) -> { win: chance for the side to move, best: SAN } for the position after those moves.
export async function matchup(my, their, white, judge, { min = 3, max = 12 } = {}) {
  const mt = tree(my, white), tt = tree(their, !white), out = [];
  const isMine = path => (path.length % 2 === 0) === white;
  async function mineAt(path) {
    const key = path.join(' '), a = mt[key] || {}, b = tt[key] || {}, now = await judge(path);
    if (!now) return null;
    let top = null;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (path.length < 8 && /^Q[^x]*$/.test(k)) continue; // early queen trips cost me games
      const n = a[k]?.n || 0;
      if (n < 3 && (b[k]?.n || 0) < min) continue;
      const after = await judge([...path, k]);
      if (!after) continue;
      const win = 1 - after.win, cost = now.win - win, known = Math.min(1, n / 20);
      if (cost > 0.03 + 0.09 * known) continue; // a favorite opening may cost a little
      const v = win + (fair(a[k]) + 1 - fair(b[k]) - 1) / 4 + 0.12 * known;
      if (!top || v > top.v) top = { k, v };
    }
    const san = top ? top.k : now.best;
    return san && { san, mine: true, me: stat(a[san]), them: stat(b[san]), pick: !top };
  }
  function theirsAt(path, few) {
    const b = tt[path.join(' ')] || {}, all = count(b);
    return Object.entries(b).filter(([, s]) => s.n >= min).sort((x, y) => y[1].n - x[1].n).slice(0, few)
      .map(([san, s]) => ({ san, mine: false, them: stat(s), share: s.n / all }));
  }
  // Their first choices branch, later ones follow the most common move.
  async function grow(line, branches) {
    const path = line.map(l => l.san);
    if (path.length >= max) return out.push(line);
    if (isMine(path)) {
      const mv = await mineAt(path);
      return mv ? grow([...line, mv], branches) : out.push(line);
    }
    const opts = theirsAt(path, branches[0] || 1);
    if (!opts.length) return out.push(line);
    for (const o of opts) await grow([...line, o], branches.slice(1));
  }
  await grow([], white ? [3] : [2, 2]);
  return out.map(line => {
    line = [...line]; while (line.length && !line[line.length - 1].mine) line.pop();
    const seen = line.filter(l => !l.mine);
    return { line, white, n: seen.length ? seen[Math.min(seen.length, white ? 1 : 2) - 1].them.n : 0 };
  }).filter(l => l.line.length > 1).sort((x, y) => y.n - x.n).slice(0, 4);
}

// Totals from the engine check. Each checked game carries g.a (see analyze.js).
export function engineNumbers(gs) {
  const A = gs.filter(g => g.a), sum = f => A.reduce((x, g) => x + f(g), 0);
  const per = i => { const n = sum(g => g.a.mv[i]); return { v: n ? 100 * sum(g => g.a.bl[i]) / n : null, n }; };
  const lost = A.filter(g => g.a.at !== null && g.a.at <= -200), up = A.filter(g => g.a.at !== null && g.a.at >= 200), even = A.filter(g => g.a.at !== null && Math.abs(g.a.at) < 100);
  const ch = sum(g => g.a.ch);
  return { games: A.length, opening: per(0), middle: per(1), end: per(2), missed: { v: ch ? sum(g => g.a.mi) / ch : null, n: ch },
    behind: { v: score(lost), n: lost.length }, ahead: { v: score(up), n: up.length }, level: { v: score(even), n: even.length } };
}

const pct = v => Math.round(v * 100) + '%';

// Plain-language findings, strongest first. Each needs enough games to mean something.
export function findings(their, my) {
  const t = numbers(their), m = numbers(my), out = [];
  const add = (w, h, p) => out.push({ w, h, p });
  if (t.white.n >= 15 && t.black.n >= 15 && Math.abs(t.white.v - t.black.v) >= 0.07) {
    const weak = t.white.v < t.black.v ? 'White' : 'Black';
    add(Math.abs(t.white.v - t.black.v), `Weaker as ${weak}`, `They score ${pct(t.white.v)} as White and ${pct(t.black.v)} as Black. Push hardest when they have ${weak}.`);
  }
  if (t.time.n >= 12 && t.time.v >= 0.35) add(t.time.v - 0.2, 'Runs out of time', `${pct(t.time.v)} of their losses are on the clock. Keep the position complicated and stay ahead on time.`);
  if (t.quick.n >= 12 && t.quick.v >= 0.35) add(t.quick.v - 0.22, 'Loses early', `${pct(t.quick.v)} of their losses end before move 25. Develop fast and look for checks and captures from the start.`);
  if (t.mate.n >= 12 && t.mate.v >= 0.4) add(t.mate.v - 0.28, 'Gets checkmated', `${pct(t.mate.v)} of their losses are checkmate. Keep your queen and rooks on when their king is open.`);
  if (t.long.n >= 12) {
    const all = score(their);
    if (all - t.long.v >= 0.06) add(all - t.long.v, 'Fades in long games', `They score ${pct(t.long.v)} in games of 40 moves or more, against ${pct(all)} overall. Trade when it is safe and play on.`);
    else if (t.long.v - all >= 0.06) add(t.long.v - all, 'Strong in long games', `They score ${pct(t.long.v)} in games of 40 moves or more, against ${pct(all)} overall. Try to decide it earlier.`);
  }
  for (const white of [true, false]) {
    const all = score(their.filter(g => g.w === (white ? 1 : 0)));
    const bad = openings(their, white, 8).map(o => ({ ...o, gap: (all - o.s) * o.n / (o.n + PRIOR) })).sort((a, b) => b.gap - a.gap)[0];
    if (bad && bad.gap >= 0.06) add(bad.gap, `Struggles in the ${bad.name}`, `They score ${pct(bad.s)} in it as ${white ? 'White' : 'Black'} over ${bad.n} games, against ${pct(all)} as ${white ? 'White' : 'Black'} overall.`);
  }
  if (t.time.n >= 12 && m.time.n >= 12 && m.time.v - t.time.v >= 0.12) add(0.1, 'Watch your own clock', `You lose ${pct(m.time.v)} of your losses on time. They lose ${pct(t.time.v)} that way.`);
  const e = engineNumbers(their), one = v => v.toFixed(1);
  if (e.games >= 20) {
    const ph = [['opening', e.opening], ['middlegame', e.middle], ['endgame', e.end]].filter(x => x[1].n >= 200).sort((x, y) => y[1].v - x[1].v);
    if (ph.length > 1 && ph[0][1].v >= 1.25 * ph[1][1].v) add(0.5, `Blunders most in the ${ph[0][0]}`, `They blunder ${one(ph[0][1].v)} times per 100 moves there, against ${ph.slice(1).map(x => `${one(x[1].v)} in the ${x[0]}`).join(' and ')}. ${ph[0][0] === 'middlegame' ? 'Keep pieces on while the game is level.' : ph[0][0] === 'endgame' ? 'Trade pieces when it is safe.' : 'Develop fast and look for early tactics.'}`);
    if (e.missed.n >= 40 && e.missed.v >= 0.3) add(e.missed.v, 'Misses chances', `When an opponent blunders, they let it go ${pct(e.missed.v)} of the time. After a mistake of yours, stay calm and fix it.`);
    if (e.behind.n >= 12 && e.behind.v <= 0.35) add(0.42 - e.behind.v + 0.2, 'Rarely comes back', `When they are 2 or more pawns behind after move 10, they score ${pct(e.behind.v)}. An early lead counts.`);
    if (e.ahead.n >= 12 && e.ahead.v >= 0.75) add(e.ahead.v - 0.6, 'Hard to stop when ahead', `When they are 2 or more pawns up after move 10, they score ${pct(e.ahead.v)}. Keep the opening safe.`);
  }
  const f7 = their.filter(g => g.r === 0 && g.n <= 25 && new RegExp(`x?${g.w ? 'f2' : 'f7'}#$`).test(g.m));
  if (f7.length >= 3) add(0.4, 'Gets mated on f7 and f2', `${f7.length} of their losses ended in checkmate on that square within 25 moves. Aim a bishop and your queen at it.`);
  const st = their.filter(g => g.st && (g.m.split(' ').length % 2 === 1) !== !!g.w); // the other side delivered it
  if (st.length >= 3) add(0.3, 'Escapes by stalemate', `They were stalemated in ${st.length} games and saved half a point each time. When you are winning, check that their king has a legal move.`);
  return out.sort((a, b) => b.w - a.w).slice(0, 7);
}
