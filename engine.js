// Stockfish running in the background on this device. Started the first time it is needed.
import { uciEngine } from './analyze.js';

let one = null;
export function engine() {
  if (one) return one;
  const w = new Worker('engine/stockfish-19-lite-single.js');
  one = uciEngine(t => w.postMessage(t));
  w.onmessage = e => String(e.data).split('\n').forEach(one.feed);
  w.onerror = () => { one = null; };
  return one;
}
