# Chess Study

A chess study app that installs to a phone's home screen and works offline. Plain HTML, CSS and JavaScript with no build step.

- `app.js`: puzzles, guide, plan, moving progress
- `opponents.js`: the opponent report, opening lines, importing files
- `play.js`, `bot.js`, `traits.js`: practice games against a stand-in for an opponent, with weights learned from real moves
- `openings.js`, `repertoire.js`: the Openings tab, and the lines in it
- `train.js`: turns games into puzzles, and checks for new games when the app opens
- `store.js`: saved players on the device, and the chess.com download
- `scout.js`, `analyze.js`: reading games, comparing players, the Stockfish check (no page access, so they also run in Node)
- `engine/`: Stockfish.js 19, run as a separate worker
- `data/`: puzzles, explanations for wrong moves, and my own games for comparison. `punish.json` lists the opponent mistakes at each position in the opening lines, with every good answer
- `sw.js`: saves the app on the device. **Change `VERSION` whenever any file changes**, or phones keep the old copy. New files also go in its list.

Opponents' games and reports stay on the phone. Don't commit them here.

To run it, serve this folder with any static server, such as `python3 -m http.server`.

Credits: piece drawings by Colin M.L. Burnett (CC BY-SA 3.0), chess.js (BSD-2-Clause), Figtree (SIL OFL 1.1), [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0, see `engine/Copying.txt`). Not affiliated with chess.com.
