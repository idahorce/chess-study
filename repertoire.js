// The openings to learn. Every move of mine here was checked with Stockfish. In a line, m is the
// moves and n holds one note for each of my moves.
const L = (name, m, ...n) => ({ name, m, n });
export const OPENINGS = [
  { id: 'kg', name: "King's Gambit", white: true, at: 'e4 e5 f4', tag: 'Keep and repair',
    why: 'This is your main weapon as White. It gives a fast attack, and the engine only rates it slightly below quieter openings. Most of the damage comes from one reply, 3...Nf6, so learn that line first.',
    lines: [
      L('They take and play 3...Nf6', 'e4 e5 f4 exf4 Nf3 Nf6 e5 Nh5 Be2 d6 O-O dxe5 Nxe5', 'Take the center.', 'Offer the f-pawn to pull their e-pawn away.', 'Stops the queen check on h4.', 'Push at the knight. Bc4 here lets it take your e4 pawn.', 'Now your knight can move with an attack on h5.', 'Castle before you win anything back.', 'The bishop on e2 now attacks the knight on h5.'),
      L('3...Nf6, then the knight jumps in', 'e4 e5 f4 exf4 Nf3 Nf6 e5 Ne4 d3 Ng5 Bxf4', 'Take the center.', 'Offer the f-pawn.', 'Stops the queen check on h4.', 'Push at the knight.', 'Kick it straight away. It has few squares.', 'You have your pawn back and a lead in development.'),
      L('They hold the pawn with 3...g5', 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 d6 Nxg4', 'Take the center.', 'Offer the f-pawn.', 'Stops the queen check on h4.', 'Hit the pawn chain before they protect it.', 'The knight goes forward and attacks g4.', 'Take the pawn back. The game is about level.'),
      L('They develop with 3...Nc6', 'e4 e5 f4 exf4 Nf3 Nc6 d4 d5 exd5 Qxd5 Bxf4', 'Take the center.', 'Offer the f-pawn.', 'Stops the queen check on h4.', 'Two pawns in the center, and your bishop now attacks f4.', 'Take, so their queen comes out early.', 'Pawn back, and c7 is under attack.'),
      L('They decline with 2...Nc6', 'e4 e5 f4 Nc6 Nf3 d5 exd5 Qxd5 Nc3 Qe6 fxe5', 'Take the center.', 'Offer the f-pawn.', 'Attack e5 a second time.', 'Take, so their queen comes out early.', 'Gain time by attacking the queen. Playing c4 here is worse.', 'Now take the pawn.'),
      L('They decline with 2...d6', 'e4 e5 f4 d6 Nf3 Nc6 Bc4 exf4 d4', 'Take the center.', 'Offer the f-pawn.', 'Attack e5 a second time.', 'Aim at f7.', 'Two pawns in the center, and your bishop now attacks f4.'),
      L('They strike back with 2...d5', 'e4 e5 f4 d5 exd5 exf4 Nf3 Nf6 Bc4', 'Take the center.', 'Offer the f-pawn.', 'Take with the e-pawn. Taking on e5 allows a queen check on h4.', 'Stops the queen check on h4.', 'Protect d5 and get ready to castle.')] },
  { id: 'caro', name: 'Against the Caro-Kann', white: true, at: 'e4 c6', tag: 'Fix this',
    why: 'Pushing f4 early does not work here, because Black hits your center with d5. The Exchange line is simple: the same few developing moves work against almost everything.',
    lines: [
      L('The main line', 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3', 'Take the center.', 'Two pawns in the center, not f4.', 'Trade, and keep things simple.', 'Your best bishop, aimed at their king. It also stops Bf5.', 'Protect d4.', 'The other bishop comes out before you close it in with e3.', 'Their bishop left b7. Attack it.'),
      L('They take with the queen', 'e4 c6 d4 d5 exd5 Qxd5 Nc3 Qa5 Nf3', 'Take the center.', 'Two pawns in the center.', 'Trade.', 'Develop and attack the queen at once.', 'Keep developing. You are clearly ahead.')] },
  { id: 'vienna', name: 'Vienna Gambit', white: true, at: 'e4 e5 Nc3', tag: 'New',
    why: "The same attacking idea as the King's Gambit, with a knight on c3 first. Your king is usually safer, and many players take on f4, which is a mistake here.",
    lines: [
      L('They take the pawn', 'e4 e5 Nc3 Nf6 f4 exf4 e5 Ng8 Nf3 d6 d4 dxe5 Qe2', 'Take the center.', 'Protect e4 first. This makes the gambit stronger.', 'Now offer the pawn.', 'The knight has no good square and has to go home.', 'Develop, and stop a queen check on h4.', 'Open the center while their king is stuck in it.', 'Pin the e5 pawn to their king.'),
      L('They pin your pawn with 4...Qe7', 'e4 e5 Nc3 Nf6 f4 exf4 e5 Qe7 Qe2 Ng8 Nd5', 'Take the center.', 'Protect e4 first.', 'Now offer the pawn.', 'Push at the knight.', 'Break the pin. The knight is attacked again.', 'Attack the queen and the pawn on c7 together.'),
      L('Their best reply, 3...d5', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4', 'Take the center.', 'Protect e4 first.', 'Now offer the pawn.', 'Take on e5. The game is about level.', 'Develop, and stop a queen check on h4.', 'Support e5 and free your bishop.'),
      L('They defend with 3...Nc6', 'e4 e5 Nc3 Nf6 f4 Nc6 fxe5 Nxe5 d4 Nc6 e5', 'Take the center.', 'Protect e4 first.', 'Now offer the pawn.', 'Take. They have to recapture with the knight.', 'Chase the knight and own the center.', 'Chase the other one. You are close to winning.'),
      L('They play 2...Nc6', 'e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Bc5 f4', 'Take the center.', 'Protect e4 first.', 'With the knight on c6, develop before you push f4.', 'Protect e4 and free the other bishop.', 'Now the push works.')] },
  { id: 'scandi', name: 'Against the Scandinavian', white: true, at: 'e4 d5', tag: 'Fix this',
    why: 'You usually play 2.Nc3 here. Taking the pawn is stronger: their queen comes out early, and you develop by chasing it.',
    lines: [
      L('The queen goes to a5', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4', 'Take the center.', 'Take the pawn.', 'Attack the queen and develop.', 'Take the center.', 'Develop and get ready to castle.', 'Aim at f7.'),
      L('The queen checks on e6', 'e4 d5 exd5 Qxd5 Nc3 Qe6 Be2 Nf6 Nf3', 'Take the center.', 'Take the pawn.', 'Attack the queen and develop.', 'Block with the bishop. Their queen now blocks their own bishop.', 'Develop, then castle.'),
      L('They play 2...Nf6', 'e4 d5 exd5 Nf6 d4 Nxd5 c4 Nb6 Nf3', 'Take the center.', 'Take the pawn.', "Don't hang on to d5. Build the center.", 'Chase the knight.', 'Develop. You have more space.')] },
  { id: 'd6', name: 'Against 1...d6', white: true, at: 'e4 d6', tag: 'Fix this',
    why: 'Black gives you the whole center, so take it. Put pawns on e4 and d4, bring out both knights and castle.',
    lines: [
      L('They set up with g6', 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O', 'Take the center.', 'Take the rest of it.', 'Protect e4.', 'Develop.', 'Quiet, and it gets you castled.', 'Safe king and more space.'),
      L('They play 2...e5', 'e4 d6 d4 e5 Nf3 exd4 Nxd4 Nf6 Nc3', 'Take the center.', 'Take the rest of it.', 'Develop and attack e5.', 'Your knight sits well in the center.', 'Protect e4.')] },
  { id: 'qh5', name: 'Against the early queen attack', white: false, at: 'e4 e5 Qh5', tag: 'Fix this',
    why: 'White wants checkmate on f7. Three calm moves stop it, and then you gain time by chasing the queen.',
    lines: [
      L('The main line', 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7', 'Meet them in the center.', 'Protect e5 first. Nh6 leaves it hanging.', 'Now f7 is attacked twice. Block and hit the queen.', 'Block again and develop.', 'Finish the setup, then castle.'),
      L('The queen goes to b3', 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Qb3 Nd4', 'Meet them in the center.', 'Protect e5 first.', 'Block and hit the queen.', 'Block again and develop.', 'Jump in and attack the queen. You also have ideas on c2.'),
      L('They bring the knight instead', 'e4 e5 Qh5 Nc6 Nf3 g6 Qh4 Be7', 'Meet them in the center.', 'Protect e5 first.', 'Hit the queen.', 'Hit it again.')] },
  { id: 'e5', name: '1...e5 with the knights out', white: false, at: 'e4 e5 Nf3', tag: 'Keep and repair',
    why: 'Stay with 1...e5. Your results against 3.Bc4 are good. The trouble comes when White plays 3.Nc3 or 3.d4, so start with those.',
    lines: [
      L('White plays 3.d4', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4', 'Meet them in the center.', 'Protect e5.', 'Take. Playing d6 or Qf6 leaves you worse.', 'Attack e4.', 'Pin the knight that protects e4.'),
      L('3.d4, then they trade knights', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 Bd3 d5', 'Meet them in the center.', 'Protect e5.', 'Take.', 'Attack e4.', 'Take with the b-pawn. It supports d5.', 'Claim the center.'),
      L('White plays 3.Nc3 and 4.Bc4', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Nxe4 Nxe4 d5', 'Meet them in the center.', 'Protect e5.', 'Develop and attack e4.', 'A trick worth knowing. You get the piece back next move.', 'The fork. Bishop and knight are both attacked.'),
      L('White plays 3.Nc3 and 4.Bb5', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6', 'Meet them in the center.', 'Protect e5.', 'Develop and attack e4.', 'Copy them. It is safe here.', 'Castle.', 'Protect e5 and free your bishop.'),
      L('White plays 3.Nc3 and 4.d4', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4', 'Meet them in the center.', 'Protect e5.', 'Develop and attack e4.', 'Take.', 'Pin the knight that protects e4.'),
      L('White plays 3.Bc4', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6', 'Meet them in the center.', 'Protect e5.', 'Develop and attack e4.', 'Your bishop aims at f2.', 'Protect e5 and free the other bishop.'),
      L('3.Bc4, then the knight attacks f7', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5 c6', 'Meet them in the center.', 'Protect e5.', 'Develop and attack e4.', 'Block the bishop. This is the best defense.', "Attack the bishop. Taking on d5 is risky.", 'Attack it again. You are a pawn down with quick development.')] },
  { id: 'e5x', name: '1...e5 against other moves', white: false, at: 'e4 e5', skip: ['e4 e5 Nf3', 'e4 e5 Qh5'], tag: 'Fix this',
    why: 'White often skips 2.Nf3 at your level. These short lines give you an easy game against each try.',
    lines: [
      L('2.d4, and the queen takes', 'e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Nf6 Nc3 Bb4', 'Meet them in the center.', 'Take.', 'Attack the queen and develop.', 'Attack e4.', 'Pin the knight that protects e4.'),
      L('2.d4, then 3.c3', 'e4 e5 d4 exd4 c3 d5 exd5 Qxd5 cxd4 Nc6', 'Meet them in the center.', 'Take.', "Don't take a second pawn. Hit the center.", 'Take back. The pawn on c3 blocks the knight that would chase you.', 'Develop and attack d4.'),
      L('2.Bc4', 'e4 e5 Bc4 Nf6 d3 c6 Nf3 d5 exd5 cxd5', 'Meet them in the center.', 'Attack e4.', 'Get ready for d5.', 'Take the center and hit the bishop.', 'You have two pawns in the center.'),
      L('2.Bc4 and 3.Nc3', 'e4 e5 Bc4 Nf6 Nc3 Nxe4 Nxe4 d5', 'Meet them in the center.', 'Attack e4.', 'The same trick as before.', 'The fork wins the piece back.'),
      L('The Vienna Gambit against you', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7', 'Meet them in the center.', 'Attack e4.', "Don't take on f4. Strike in the center.", 'A strong square for your knight.', 'Get ready to castle.')] },
  { id: 'd4', name: '1...d5 against 1.d4', white: false, at: 'd4', tag: 'Keep',
    why: 'Solid and easy to learn. Against the slow setups, the key move is c5, which hits d4 before White gets comfortable.',
    lines: [
      L('White plays 2.Bf4', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6', 'Take your share of the center.', 'Develop.', 'Hit d4 early.', 'Add pressure on d4.', 'Open your bishop.'),
      L('White plays 2.c4', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O', 'Take your share of the center.', 'Protect d5 with a pawn.', 'Protect it again.', 'Break the pin.', 'Castle.'),
      L('White plays 2.Nc3 and 3.Bf4', 'd4 d5 Nc3 Nf6 Bf4 c5 e3 cxd4 exd4 a6', 'Take your share of the center.', 'Develop.', 'Hit d4. Their knight blocks the c-pawn.', 'Trade.', 'Keep the knight out of b5.'),
      L('White plays 2.Nf3', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5', 'Take your share of the center.', 'Develop.', 'Open your bishop.', 'Hit d4.')] }
];
