// What a move looks like to a person: the traits the opponent bot weighs up. Shared with the
// offline fitting script, so the order of TRAITS must match the weights in bot.js.
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 20 };
export const TRAITS = ['loss', 'bigLoss', 'capture', 'capValue', 'recapture', 'hang', 'rescue', 'check', 'mate', 'castle',
  'pawn', 'knight', 'bishop', 'rook', 'queen', 'king', 'pawnEnd', 'kingEnd', 'retreat', 'develop', 'center', 'samePiece', 'undo', 'threat', 'near', 'usual', 'freeCapture', 'promote'];

const mid = s => 3.5 - Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(s[1] - 4.5));
const flip = c => c === 'w' ? 'b' : 'w';
// Points lost if the piece on this square can be taken at a profit (one exchange deep).
function risk(c, sq, side) {
  const p = c.get(sq), by = c.attackers(sq, flip(side)); if (!p || p.type === 'k' || !by.length) return 0;
  const low = Math.min(...by.map(s => VAL[c.get(s).type])), held = c.isAttacked(sq, side);
  return held ? Math.max(0, VAL[p.type] - low) : low === 20 && held ? 0 : VAL[p.type];
}
// c: position with history, moves: c.moves({ verbose: true }), loss: uci -> chance of winning given up,
// usual: san -> how often this player makes the move at this stage (0 to 1).
export function traits(c, moves, loss, usual, end) {
  const h = c.history({ verbose: true }), last = h[h.length - 1], prev = h[h.length - 2], me = c.turn();
  const before = {}; for (const m of moves) before[m.from] ??= risk(c, m.from, me);
  return moves.map(m => {
    const v = VAL[m.piece], cap = m.captured ? VAL[m.captured] : 0, l = loss(m), free = cap && !c.isAttacked(m.to, flip(me));
    c.move(m);
    const after = risk(c, m.to, me), check = c.inCheck(), mate = check && c.isCheckmate();
    let threat = 0;
    if (!mate) for (const row of c.board()) for (const p of row) if (p && p.color !== me && p.type !== 'k' && p.type !== 'p' && (VAL[p.type] > v || !c.isAttacked(p.square, p.color)) && c.attackers(p.square, me).includes(m.to)) threat = Math.max(threat, VAL[p.type]);
    c.undo();
    const is = t => m.piece === t ? 1 : 0, dir = me === 'w' ? 1 : -1, step = (m.to[1] - m.from[1]) * dir;
    const home = me === 'w' ? '1' : '8';
    return [Math.min(l, 0.15) / 0.15, Math.max(0, l - 0.15), cap ? 1 : 0, cap / 9, cap && last && last.to === m.to && last.captured ? 1 : 0,
      Math.max(0, after - cap) / 9, before[m.from] > 0 && after === 0 ? before[m.from] / 9 : 0, check ? 1 : 0, mate ? 1 : 0, /^O/.test(m.san) ? 1 : 0,
      is('p'), is('n'), is('b'), is('r'), is('q'), is('k'), end * is('p'), end * is('k'), step < 0 && !cap ? 1 : 0,
      (m.piece === 'n' || m.piece === 'b') && m.from[1] === home ? 1 : 0, (mid(m.to) - mid(m.from)) / 3, prev && prev.to === m.from ? 1 : 0,
      prev && prev.to === m.from && prev.from === m.to ? 1 : 0, threat / 9, last ? 1 - Math.max(Math.abs(last.to.charCodeAt(0) - m.to.charCodeAt(0)), Math.abs(last.to[1] - m.to[1])) / 7 : 0,
      Math.log(usual(m.san) + 0.002) + 6.2, free ? cap / 9 : 0, m.promotion === 'q' ? 1 : 0];
  });
}

// How often a player makes each move, by color and stage of the game. `skip` leaves one game out.
const stage = ply => ply < 12 ? 0 : ply < 24 ? 1 : ply < 44 ? 2 : 3;
export function customs(games) {
  const t = {};
  for (const g of games) g.m.split(' ').forEach((s, i) => { if ((i % 2 === 0) === !!g.w) { const k = g.w + '' + stage(i), at = t[k] ||= { n: 0, m: {} }; at.n++; s = s.replace(/[+#]$/, ''); at.m[s] = (at.m[s] || 0) + 1; } });
  // Compared with games played, so 0.5 means every other game.
  const len = games.length ? { 1: games.filter(g => g.w).length, 0: games.filter(g => !g.w).length } : { 1: 1, 0: 1 };
  return (white, ply, less = {}) => san => { san = san.replace(/[+#]$/, ''); const at = t[(white ? 1 : 0) + '' + stage(ply)]; return at ? Math.max(0, ((at.m[san] || 0) - (less[san] ? 1 : 0)) / Math.max(1, len[white ? 1 : 0])) : 0; };
}
