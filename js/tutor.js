/* Royal Chess - lessons for beginners + the in-game coach */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const VALS = [0, 1, 3, 3, 5, 9, 100];
  const sq = n => RC.sqFrom(n);

  /* step types:
   *  info     - just read, then Next
   *  tap      - tap one of the target squares (empty board practice)
   *  reach    - make a legal move that lands on a target square (optionally only from `from`)
   *  collect  - visit every star square with the piece
   *  any      - any legal move completes the step
   *  mate     - find the checkmating move
   */
  const LESSONS = [
    {
      id: 'board', title: 'The Board', icon: 'R', blurb: 'Squares, files, ranks and how the game starts.',
      steps: [
        { fen: '8/8/8/8/8/8/8/8 w - - 0 1', type: 'tap', targets: ['e4'], text: 'Welcome to chess! The board has 64 squares: 8 columns called **files** (a–h) and 8 rows called **ranks** (1–8). Every square has a name, like **e4**. Tap the glowing square e4.', ok: 'Perfect! e4 is where file e meets rank 4.' },
        { fen: '8/8/8/8/8/8/8/8 w - - 0 1', type: 'tap', targets: ['h1'], text: 'Now find **h1**, the bottom-right corner. Handy rule: a **light square is always in each player’s bottom-right corner**.', ok: 'Yes! h1 is a light square. If it isn’t on your right, the board is upside down.' },
        { fen: START, type: 'info', text: 'Each player starts with **16 pieces**: 8 pawns, 2 rooks, 2 knights, 2 bishops, 1 queen and 1 king. **White always moves first**, then players take turns.' },
        { fen: START, type: 'info', marks: ['e1', 'e8'], text: 'The goal: **trap the enemy king** so it cannot escape. That is called **checkmate**. Next, you will meet each piece and how it moves.' },
      ],
    },
    {
      id: 'pawn', title: 'The Pawn', icon: 'P', blurb: 'Small soldiers with a few special tricks.',
      steps: [
        { fen: '8/8/8/8/8/8/4P3/8 w - - 0 1', type: 'reach', targets: ['e4'], text: 'The **pawn** moves straight forward, one square at a time. On its very first move it may jump **two** squares. Move this pawn to **e4**.', hint: 'Tap the pawn, then tap the glowing square.', ok: 'Nice! A two-square first move.' },
        { fen: '8/8/8/8/4P3/8/8/8 w - - 0 1', type: 'reach', targets: ['e5'], text: 'After its first move, a pawn can only step **one** square forward. Move it to **e5**.', ok: 'Great. Pawns never move backwards!' },
        { fen: '8/8/8/3p4/4P3/8/8/8 w - - 0 1', type: 'reach', targets: ['d5'], text: 'Pawns **capture diagonally**, one square forward. Capture the black pawn on **d5**!', ok: 'Captured! Pawns move straight but capture sideways.' },
        { fen: '8/8/8/4p3/3PP3/8/8/8 w - - 0 1', type: 'reach', targets: ['e5'], text: 'The e4 pawn is **blocked** by the black pawn in front of it, a pawn can’t capture straight ahead. But the **d4 pawn** can capture diagonally. Take on **e5**!', from: ['d4'], ok: 'Exactly! Blocked pawns need a friend to capture for them.' },
      ],
    },
    {
      id: 'rook', title: 'The Rook', icon: 'R', blurb: 'Straight lines, as far as you like.',
      steps: [
        { fen: '8/8/8/8/3R4/8/8/8 w - - 0 1', type: 'reach', targets: ['d8'], text: 'The **rook** slides any number of squares **in a straight line**: up, down, left or right. Move it to **d8**.', ok: 'Smooth! Rooks love open files.' },
        { fen: '8/8/8/3R2p1/8/8/8/8 w - - 0 1', type: 'reach', targets: ['g5'], text: 'A rook captures by **landing on an enemy piece**. Capture the pawn on **g5**.', ok: 'Captured!' },
        { fen: '8/8/8/8/8/8/8/R7 w - - 0 1', type: 'collect', targets: ['a5', 'e5', 'e1'], text: 'Collect all three **stars** with your rook. Move to a star, then the next one.', ok: 'All stars collected, you are a natural rook player!' },
      ],
    },
    {
      id: 'bishop', title: 'The Bishop', icon: 'B', blurb: 'Diagonal glider that never changes colour.',
      steps: [
        { fen: '8/8/8/8/3B4/8/8/8 w - - 0 1', type: 'reach', targets: ['h8'], text: 'The **bishop** moves any distance **diagonally**. Move it to the far corner, **h8**.', ok: 'Well done.' },
        { fen: '8/8/5p2/8/8/2B5/8/8 w - - 0 1', type: 'reach', targets: ['f6'], text: 'Capture the pawn on **f6** with your bishop.', ok: 'Captured!' },
        { fen: '8/8/8/8/8/8/8/2B5 w - - 0 1', type: 'collect', targets: ['h6', 'f8', 'a3'], text: 'Collect the stars. Bishops zig-zag across the board along diagonals.', ok: 'Great zig-zagging!' },
        { fen: START, type: 'info', marks: ['c1', 'f1', 'c8', 'f8'], text: 'Each bishop stays on **one colour for the whole game**. You get one light-squared and one dark-squared bishop, together they cover the whole board.' },
      ],
    },
    {
      id: 'queen', title: 'The Queen', icon: 'Q', blurb: 'The most powerful piece on the board.',
      steps: [
        { fen: '8/8/8/8/3Q4/8/8/8 w - - 0 1', type: 'collect', targets: ['a4', 'a7', 'g7'], text: 'The **queen** moves like a **rook and a bishop combined**: any distance in a straight line or diagonal. Collect all the stars!', ok: 'Fantastic. No wonder she is worth 9 pawns.' },
        { fen: '8/8/8/4p3/8/8/8/Q7 w - - 0 1', type: 'reach', targets: ['e5'], text: 'Capture the pawn on **e5** with a long diagonal move.', ok: 'Captured!' },
      ],
    },
    {
      id: 'knight', title: 'The Knight', icon: 'N', blurb: 'The only piece that can jump.',
      steps: [
        { fen: '8/8/8/8/8/8/8/1N6 w - - 0 1', type: 'reach', targets: ['c3'], text: 'The **knight** moves in an **L-shape**: two squares one way, then one square sideways. Move it to **c3**.', ok: 'That’s the L: two forward-ish, one sideways.' },
        { fen: '8/8/8/8/3N4/8/8/8 w - - 0 1', type: 'collect', targets: ['f5', 'e7', 'g8'], text: 'Collect the stars with the knight’s L-jumps.', ok: 'Excellent jumping!' },
        { fen: '8/8/8/2PPP3/2PNP3/2PPP3/8/8 w - - 0 1', type: 'reach', targets: ['f5'], from: ['d4'], text: 'The knight is **surrounded**, but knights **jump over** other pieces! Jump to **f5**.', ok: 'Only the knight can do that!' },
      ],
    },
    {
      id: 'king', title: 'The King', icon: 'K', blurb: 'Slow but precious: protect him!',
      steps: [
        { fen: '8/8/8/8/4K3/8/8/8 w - - 0 1', type: 'reach', targets: ['e5', 'd5', 'f5', 'd4', 'f4', 'd3', 'e3', 'f3'], text: 'The **king** moves **one square in any direction**. Take a step anywhere.', ok: 'One step at a time.' },
        { fen: '8/8/8/8/4Kp2/8/8/8 w - - 0 1', type: 'reach', targets: ['f4'], text: 'The king can capture too. Take the pawn on **f4**.', ok: 'Captured!' },
        { fen: '8/8/8/8/8/8/r7/4K3 w - - 0 1', type: 'reach', targets: ['d1', 'f1'], illegal: 'A king can **never** step onto a square the enemy attacks. The rook controls the whole 2nd rank!', text: 'The black rook attacks the **whole 2nd rank**. A king can never move into danger. Move to a safe square: **d1** or **f1**.', ok: 'Safe! The king avoids attacked squares.' },
        { fen: START, type: 'info', marks: ['e1', 'e8'], text: 'The king is the **most important** piece: lose him and you lose the game. But he is never actually captured, the game ends when he is checkmated.' },
      ],
    },
    {
      id: 'check', title: 'Check!', icon: 'K', blurb: 'Attack the king, or escape an attack.',
      steps: [
        { fen: '4r3/8/8/8/8/8/8/4K3 w - - 0 1', type: 'any', text: 'The black rook attacks your king, that is **check**! You must get out of check right away. Move your king to safety.', ok: 'Escaped! When in check, you must always deal with it.' },
        { fen: '4r3/8/8/8/8/8/3B4/4K3 w - - 0 1', type: 'reach', targets: ['e3'], from: ['d2'], text: 'Another way out: **block** the attack. Put your bishop between the rook and your king, on **e3**.', ok: 'Blocked! You can escape check by moving, blocking or capturing.' },
        { fen: '7k/8/8/8/8/8/4r3/R3K3 w - - 0 1', type: 'reach', targets: ['e2'], from: ['e1'], text: 'A third way: **capture** the attacker. The rook on e2 is unprotected, take it with your king!', ok: 'Captured the attacker. Three ways out of check: move, block, capture.' },
        { fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', type: 'reach', targets: ['a8'], text: 'Now it’s your turn to attack! Give **check** by moving the rook to **a8**.', ok: 'Check! The black king must respond.' },
      ],
    },
    {
      id: 'mate', title: 'Checkmate', icon: 'Q', blurb: 'The way to win the game.',
      steps: [
        { fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', type: 'mate', text: '**Checkmate** = the king is in check and has **no escape**. Find it! The black king is boxed in by its own pawns. Which rook move is mate?', hint: 'Slide the rook to the back rank, where the king lives.', ok: 'Checkmate! The classic **back-rank mate**.', bad: 'Not mate, the king can still escape. Look for a check the king can’t run from.' },
        { fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', type: 'mate', text: 'Your king and queen work together. Find the checkmate in one move!', hint: 'The queen needs protection from your king when she lands next to his.', ok: 'Checkmate! Your king protected the queen.', bad: 'Not mate yet, try again!' },
        { fen: '6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1', type: 'mate', text: 'Two rooks make a **ladder**: one cuts off a rank, the other gives check. Find the mate!', hint: 'The a7 rook already cuts off the 7th rank.', ok: 'Checkmate with the rook ladder!', bad: 'Not quite, the king still has a square.' },
        { fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', type: 'info', text: 'Careful! Here Black has **no legal move** but is **not in check**. That is **stalemate**, and it’s a **draw**, not a win. Always leave the enemy king a square unless you give mate.' },
      ],
    },
    {
      id: 'special', title: 'Special Moves', icon: 'P', blurb: 'Castling, en passant and promotion.',
      steps: [
        { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', type: 'reach', targets: ['g1'], from: ['e1'], text: '**Castling**: the king moves **two squares** toward a rook and the rook hops to the other side. It needs: neither piece moved before, empty squares between, and the king not in check or passing through attacked squares. Castle kingside by moving the king to **g1**.', ok: 'Castled! The king is tucked away and the rook is active.' },
        { fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', type: 'reach', targets: ['d6'], from: ['e5'], text: '**En passant**: Black just jumped a pawn two squares (d7–d5) right next to your pawn. For one move only, you may capture it as if it had moved just one square. Move your e5 pawn to **d6**.', ok: 'En passant, French for “in passing”. A rare but important rule.' },
        { fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', type: 'reach', targets: ['a8'], text: '**Promotion**: a pawn that reaches the far end becomes a **queen, rook, bishop or knight**, your choice. Push the pawn to **a8**!', ok: 'Promoted! Most players choose a queen.' },
      ],
    },
    {
      id: 'value', title: 'Winning Material', icon: 'N', blurb: 'Piece values and your first tactic.',
      steps: [
        { fen: START, type: 'info', text: 'Pieces have rough values: **pawn = 1, knight = 3, bishop = 3, rook = 5, queen = 9**. Trade evenly or win more than you lose, never give a queen for a pawn!' },
        { fen: '4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1', type: 'reach', targets: ['d5'], text: 'Free piece! The black knight on d5 is **unprotected**. Capture it with your queen.', ok: 'Free material! Always check whether a piece is protected before you capture.' },
        { fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', type: 'reach', targets: ['c7'], from: ['d5'], text: 'A **fork** attacks two pieces at once. Jump the knight to **c7**: it gives check to the king **and** attacks the rook!', ok: 'Fork! Black must save the king, so you win the rook.' },
      ],
    },
    {
      id: 'opening', title: 'Opening Plan', icon: 'B', blurb: 'Three golden rules for the first moves.',
      steps: [
        { fen: START, type: 'info', text: 'Three golden rules for the opening: **1. Control the centre** with pawns. **2. Develop** knights and bishops. **3. Castle early** to protect your king.' },
        { fen: START, type: 'reach', targets: ['e4', 'd4'], from: ['e2', 'd2'], text: 'Rule 1: claim the centre. Move your **e-pawn or d-pawn two squares**.', ok: 'Excellent! Central pawns give your pieces space.' },
        { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', type: 'reach', targets: ['f3', 'c3'], from: ['g1', 'b1'], text: 'Rule 2: develop. Bring a **knight** toward the centre, to **f3** or **c3**.', ok: 'Good, knights belong near the centre.' },
        { fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', type: 'reach', targets: ['c4', 'b5'], from: ['f1'], text: 'Now develop your **bishop** to an active diagonal: **c4** or **b5**.', ok: 'Nice! The bishop eyes the centre.' },
        { fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', type: 'reach', targets: ['g1'], from: ['e1'], text: 'Rule 3: **castle**! Move your king to **g1** to hide it behind the pawns.', ok: 'Perfect opening: centre, development, castling.' },
        { fen: START, type: 'info', text: 'You now know the rules and the basic plan! Time to practise: start a **Practice game with the Coach**. It plays gently and warns you about blunders.' },
      ],
    },
  ];

  // validation helper used by the test-suite
  function stepFens() { const out = []; LESSONS.forEach(l => l.steps.forEach(s => out.push(s))); return out; }

  /* ---------------- coach ---------------- */
  const Coach = {
    pieceName: t => NAMES[Math.abs(t)],
    value: t => VALS[Math.abs(t)],

    /** Evaluate a move the human is about to play. Returns {bad, text, good}. */
    assess(ch, m) {
      const us = ch.turn, t = Math.abs(m.p);
      const gain = m.cap ? VALS[Math.abs(m.cap)] : 0;
      ch.makeMove(m);
      const opp = -us;
      let res = { bad: false, text: '' };
      const landT = m.promo ? m.promo : t;
      const atk = ch.attackers(m.to, opp);
      const def = ch.attackers(m.to, us);
      let risk = 0, attackerName = '';
      if (atk.length) {
        const minA = Math.min.apply(null, atk.map(a => VALS[Math.abs(ch.board[a])]));
        const aSq = atk.slice().sort((a, b) => VALS[Math.abs(ch.board[a])] - VALS[Math.abs(ch.board[b])])[0];
        attackerName = NAMES[Math.abs(ch.board[aSq])];
        const myVal = VALS[landT];
        if (landT !== RC.C.K) {
          if (def.length === 0) risk = myVal;
          else if (minA < myVal) risk = myVal - minA;
        }
      }
      const givesCheck = ch.inCheck();
      const mate = givesCheck && ch.moves().length === 0;
      ch.undoMove();
      const sqn = RC.sqName(m.to);
      if (mate) return { bad: false, text: 'Checkmate! Brilliant!' };
      if (risk > 0 && risk > gain) {
        res.bad = true;
        res.text = `Careful! Your ${NAMES[landT]} on ${sqn} could be captured by their ${attackerName}` + (atk.length && def.length === 0 ? ', and nothing protects it.' : ', and you would lose more than you gain.');
        return res;
      }
      if (gain >= 3 && risk === 0) res.text = `Excellent! You win a ${NAMES[Math.abs(m.cap)]} safely.`;
      else if (m.cap) res.text = 'Good capture!';
      else if (m.castle) res.text = 'Smart, castling tucks your king away and activates a rook.';
      else if (givesCheck) res.text = 'Check! The opponent must respond.';
      else if ((t === RC.C.N || t === RC.C.B) && ch.fullmove <= 12 && ((m.from >> 3) === (us === 1 ? 7 : 0))) res.text = 'Good development! Bring knights and bishops out early.';
      else if (t === RC.C.P && [RC.sqFrom('e4'), RC.sqFrom('d4'), RC.sqFrom('e5'), RC.sqFrom('d5')].includes(m.to)) res.text = 'Nice, a pawn in the centre gives you more space.';
      return res;
    },

    /** Tip after the opponent moved (ch.turn = human side). */
    situation(ch) {
      const us = ch.turn, opp = -us;
      if (ch.inCheck()) return { kind: 'check', text: 'You are in <b>check</b>! Move your king, block the attack, or capture the attacker.' };
      // threats against us
      let worst = null;
      for (let s = 0; s < 64; s++) {
        const p = ch.board[s];
        if (p * us <= 0 || Math.abs(p) === RC.C.K) continue;
        const atk = ch.attackers(s, opp);
        if (!atk.length) continue;
        const def = ch.attackers(s, us);
        const minA = Math.min.apply(null, atk.map(a => VALS[Math.abs(ch.board[a])]));
        const v = VALS[Math.abs(p)];
        const loss = def.length === 0 ? v : (minA < v ? v - minA : 0);
        if (loss > 0 && (!worst || loss > worst.loss)) {
          const a = atk.slice().sort((x, y) => VALS[Math.abs(ch.board[x])] - VALS[Math.abs(ch.board[y])])[0];
          worst = { loss, s, a, def: def.length };
        }
      }
      // opportunities for us
      const mv = ch.moves();
      let opp1 = null;
      for (const m of mv) {
        if (!m.cap) continue;
        ch.makeMove(m);
        const recapt = ch.attackers(m.to, opp).length > 0;
        ch.undoMove();
        const g = VALS[Math.abs(m.cap)], me = VALS[Math.abs(m.p)];
        const net = recapt ? g - me : g;
        if (net > 0 && (!opp1 || net > opp1.net)) opp1 = { m, net };
      }
      if (opp1 && (!worst || opp1.net >= worst.loss)) {
        const m = opp1.m;
        return { kind: 'chance', text: `Opportunity! Your ${NAMES[Math.abs(m.p)]} can capture their ${NAMES[Math.abs(m.cap)]} on ${RC.sqName(m.to)}.`, from: m.from, to: m.to };
      }
      if (worst) {
        return { kind: 'threat', text: `Watch out! Their ${NAMES[Math.abs(ch.board[worst.a])]} on ${RC.sqName(worst.a)} attacks your ${NAMES[Math.abs(ch.board[worst.s])]} on ${RC.sqName(worst.s)}` + (worst.def ? '.' : ', and it is unprotected.'), sq: worst.s };
      }
      const tips = [
        'Tip: control the centre (e4, d4, e5, d5) with your pawns and pieces.',
        'Tip: develop your knights and bishops before moving the same piece twice.',
        'Tip: castle early to keep your king safe.',
        'Tip: before every move, ask “What does my opponent threaten?”',
        'Tip: don’t bring your queen out too early, she can be chased by small pieces.',
      ];
      const n = ch.fullmove;
      return { kind: 'tip', text: tips[n % tips.length] };
    },

    /** Human-readable reason for a suggested move (position BEFORE the move). */
    explain(ch, m) {
      const t = Math.abs(m.p), us = ch.turn;
      const nm = NAMES[t], to = RC.sqName(m.to), fr = RC.sqName(m.from);
      let why;
      if (m.castle) why = 'castling protects your king and develops your rook.';
      else if (m.promo) why = 'promoting your pawn gives you a powerful new piece.';
      else if (m.cap) why = `it captures their ${NAMES[Math.abs(m.cap)]}.`;
      else {
        ch.makeMove(m);
        const check = ch.inCheck(), mate = check && ch.moves().length === 0;
        ch.undoMove();
        if (mate) why = 'it is checkmate!';
        else if (check) why = 'it gives check and puts pressure on the king.';
        else if ((t === RC.C.N || t === RC.C.B) && ch.fullmove <= 12) why = 'it develops a piece toward the centre.';
        else if (t === RC.C.P) why = 'it gains space and helps control the centre.';
        else why = 'it improves the position of your piece.';
      }
      return `Try moving your ${nm} from ${fr} to ${to}, ${why}`;
    },
  };

  RC.Tutor = { LESSONS, Coach, stepFens, START };
  if (typeof module !== 'undefined' && module.exports) module.exports = RC.Tutor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
