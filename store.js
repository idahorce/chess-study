// Saved players: every game I and my opponents have played, kept on this device.
import { parsePGN, gameFor } from './scout.js';

export const ME = 'ryaeat22';
const API = 'https://api.chess.com/pub/player/';
export class Problem extends Error {}

let dbp;
const db = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('chess-study', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('players', { keyPath: 'key' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = async (mode, f) => {
  const s = (await db()).transaction('players', mode).objectStore('players');
  return new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
};

// One live object per player, so a background check and the page never overwrite each other.
const live = new Map();
let first;
export const ready = () => first ||= tx('readonly', s => s.getAll()).catch(() => []).then(ps => { for (const p of ps) if (!live.has(p.key)) live.set(p.key, p); });
export const players = () => [...live.values()];
export const player = key => live.get(key.toLowerCase());
export async function save(p) { live.set(p.key, p); try { await tx('readwrite', s => s.put(p)); } catch { /* still usable until the app closes */ } }
export async function remove(key) { live.delete(key); try { await tx('readwrite', s => s.delete(key)); } catch { /* nothing stored */ } }

export function addGames(p, fresh) {
  const by = new Map(p.games.map(g => [g.id, g])), before = by.size;
  for (const g of fresh) by.set(g.id, { ...by.get(g.id), ...g });
  p.games = [...by.values()].sort((a, b) => b.d.localeCompare(a.d));
  return by.size - before;
}
export function addPuzzles(p, fresh) {
  const spot = z => z.s[0].f.split(' ', 2).join(' '), had = new Set((p.puzzles ||= []).map(spot)), add = fresh.filter(z => !had.has(spot(z)));
  p.puzzles.push(...add); return add.length;
}

async function get(url) {
  for (let k = 0; ; k++) {
    let r;
    try { r = await fetch(url); } catch { throw new Problem(navigator.onLine === false ? 'You are offline. Connect to the internet to get games.' : "Couldn't reach chess.com. Try again in a minute, or open a PGN file instead."); }
    if (r.ok) return r.json();
    if (r.status === 404) throw new Problem('chess.com has no player with that name. Check the spelling.');
    if (r.status !== 429 || k > 3) throw new Problem(`chess.com returned an error (${r.status}). Try again in a minute.`);
    await new Promise(ok => setTimeout(ok, 1500 * (k + 1)));
  }
}
// Finished months never change, so an update only reads the newest saved month and later ones.
export async function sync(p, say = () => {}) {
  const { archives } = await get(API + encodeURIComponent(p.key) + '/games/archives');
  const from = p.month ? archives.filter(a => a.slice(-7) >= p.month) : archives;
  let n = 0;
  for (let i = 0; i < from.length; i++) {
    if (from.length > 1) say(`Getting month ${i + 1} of ${from.length}`);
    const { games } = await get(from[i]);
    const parsed = parsePGN(games.filter(g => g.rules === 'chess' && g.pgn).map(g => g.pgn).join('\n\n'));
    for (const g of parsed) for (const name of [g.h.White, g.h.Black]) if (name.toLowerCase() === p.key) p.user = name;
    n += addGames(p, parsed.map(g => gameFor(g, p.key)).filter(Boolean));
  }
  const last = archives[archives.length - 1];
  if (last) p.month = last.slice(-7);
  p.at = Date.now();
  return n;
}
