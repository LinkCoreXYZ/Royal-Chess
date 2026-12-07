/* Royal Chess - rules engine
 * Board: 64-entry array, index = rank_row*8 + file, row 0 = rank 8 (top), row 7 = rank 1.
 * Pieces: white = +1..+6, black = -1..-6  (P N B R Q K)
 */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});

  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const FILES = 'abcdefgh';
  const PCH = { 1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K' };
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  function sqName(s) { return FILES[s & 7] + (8 - (s >> 3)); }
  function sqFrom(n) { return (8 - parseInt(n[1], 10)) * 8 + FILES.indexOf(n[0]); }

  // ---- precomputed tables -------------------------------------------------
  const KNIGHT_T = [], KING_T = [], RAYS = [];
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const DIRS = ORTH.concat(DIAG); // 0-3 orthogonal, 4-7 diagonal
  for (let sq = 0; sq < 64; sq++) {
    const r = sq >> 3, f = sq & 7;
    const kn = [], kg = [];
    [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]].forEach(([dr, df]) => {
      const nr = r + dr, nf = f + df;
      if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) kn.push(nr * 8 + nf);
    });
    DIRS.forEach(([dr, df]) => {
      const nr = r + dr, nf = f + df;
      if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) kg.push(nr * 8 + nf);
    });
    KNIGHT_T.push(kn); KING_T.push(kg);
    RAYS.push(DIRS.map(([dr, df]) => {
      const ray = []; let nr = r + dr, nf = f + df;
      while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) { ray.push(nr * 8 + nf); nr += dr; nf += df; }
      return ray;
    }));
  }
  const CMASK = new Array(64).fill(15);
  CMASK[60] = 12; CMASK[63] = 14; CMASK[56] = 13;
  CMASK[4] = 3; CMASK[7] = 11; CMASK[0] = 7;

  function mk(from, to, p, cap) {
    return { from, to, p, cap, promo: 0, ep: false, castle: 0, dbl: false };
  }

  class Chess {
    constructor(fen) { this.load(fen || START_FEN); }

    load(fen) {
      const parts = fen.trim().split(/\s+/);
      this.board = new Array(64).fill(0);
      let r = 0, f = 0;
      for (const ch of parts[0]) {
        if (ch === '/') { r++; f = 0; }
        else if (ch >= '1' && ch <= '8') f += +ch;
        else {
          const lower = ch.toLowerCase();
          const t = 'pnbrqk'.indexOf(lower) + 1;
          this.board[r * 8 + f] = ch === lower ? -t : t;
          f++;
        }
      }
      this.turn = (parts[1] || 'w') === 'w' ? 1 : -1;
      const c = parts[2] || '-';
      this.castling = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
      this.ep = parts[3] && parts[3] !== '-' ? sqFrom(parts[3]) : -1;
      this.half = parseInt(parts[4] || '0', 10) || 0;
      this.fullmove = parseInt(parts[5] || '1', 10) || 1;
      this.kings = [-1, -1];
      for (let i = 0; i < 64; i++) {
        if (this.board[i] === K) this.kings[0] = i;
        if (this.board[i] === -K) this.kings[1] = i;
      }
      this.stack = [];
      this.startFen = fen;
      this.keys = [this.key()];
    }

    fen() {
      let s = '';
      for (let r = 0; r < 8; r++) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { e++; continue; }
          if (e) { s += e; e = 0; }
          const ch = PCH[Math.abs(p)];
          s += p > 0 ? ch : ch.toLowerCase();
        }
        if (e) s += e;
        if (r < 7) s += '/';
      }
      const c = (this.castling & 1 ? 'K' : '') + (this.castling & 2 ? 'Q' : '') + (this.castling & 4 ? 'k' : '') + (this.castling & 8 ? 'q' : '');
      return `${s} ${this.turn === 1 ? 'w' : 'b'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.fullmove}`;
    }

    key() { return this.board.join(',') + '|' + this.turn + '|' + this.castling; }

    // ---- attack detection ------------------------------------------------
    isAttacked(sq, by) {
      const b = this.board, r = sq >> 3, f = sq & 7;
      const pr = r + (by === 1 ? 1 : -1);
      if (pr >= 0 && pr < 8) {
        if (f > 0 && b[pr * 8 + f - 1] === by * P) return true;
        if (f < 7 && b[pr * 8 + f + 1] === by * P) return true;
      }
      const kn = KNIGHT_T[sq];
      for (let i = 0; i < kn.length; i++) if (b[kn[i]] === by * N) return true;
      const kg = KING_T[sq];
      for (let i = 0; i < kg.length; i++) if (b[kg[i]] === by * K) return true;
      const rays = RAYS[sq];
      for (let d = 0; d < 8; d++) {
        const ray = rays[d];
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]];
          if (p === 0) continue;
          if (p * by > 0) {
            const t = p * by;
            if (t === Q || (d < 4 ? t === R : t === B)) return true;
          }
          break;
        }
      }
      return false;
    }

    /** All squares holding pieces of `by` that attack `sq` (used by the coach). */
    attackers(sq, by) {
      const b = this.board, out = [], r = sq >> 3, f = sq & 7;
      const pr = r + (by === 1 ? 1 : -1);
      if (pr >= 0 && pr < 8) {
        if (f > 0 && b[pr * 8 + f - 1] === by * P) out.push(pr * 8 + f - 1);
        if (f < 7 && b[pr * 8 + f + 1] === by * P) out.push(pr * 8 + f + 1);
      }
      KNIGHT_T[sq].forEach(t => { if (b[t] === by * N) out.push(t); });
      KING_T[sq].forEach(t => { if (b[t] === by * K) out.push(t); });
      for (let d = 0; d < 8; d++) {
        const ray = RAYS[sq][d];
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]];
          if (p === 0) continue;
          if (p * by > 0) {
            const t = p * by;
            if (t === Q || (d < 4 ? t === R : t === B)) out.push(ray[i]);
          }
          break;
        }
      }
      return out;
    }

    inCheckSide(c) { const k = this.kings[c === 1 ? 0 : 1]; return k >= 0 && this.isAttacked(k, -c); }
    inCheck() { return this.inCheckSide(this.turn); }

    // ---- move generation -------------------------------------------------
    pseudo(capsOnly) {
      const b = this.board, us = this.turn, moves = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq];
        if (p * us <= 0) continue;
        const t = Math.abs(p);
        if (t === P) {
          const r = sq >> 3, f = sq & 7, dir = -us, nr = r + dir;
          if (nr < 0 || nr > 7) continue;
          const promoRow = us === 1 ? 0 : 7;
          const pushP = (to, cap) => {
            if (nr === promoRow) {
              [Q, R, B, N].forEach(pr => { const m = mk(sq, to, p, cap); m.promo = pr; moves.push(m); });
            } else moves.push(mk(sq, to, p, cap));
          };
          if (!capsOnly || nr === promoRow) {
            const to = nr * 8 + f;
            if (b[to] === 0) {
              pushP(to, 0);
              if (!capsOnly && r === (us === 1 ? 6 : 1)) {
                const to2 = (nr + dir) * 8 + f;
                if (b[to2] === 0) { const m = mk(sq, to2, p, 0); m.dbl = true; moves.push(m); }
              }
            }
          }
          for (let df = -1; df <= 1; df += 2) {
            const nf = f + df;
            if (nf < 0 || nf > 7) continue;
            const to = nr * 8 + nf, c = b[to];
            if (c * us < 0) pushP(to, c);
            else if (c === 0 && to === this.ep) { const m = mk(sq, to, p, -us * P); m.ep = true; moves.push(m); }
          }
        } else if (t === N) {
          const tg = KNIGHT_T[sq];
          for (let i = 0; i < tg.length; i++) {
            const to = tg[i], c = b[to];
            if (c * us > 0) continue;
            if (capsOnly && c === 0) continue;
            moves.push(mk(sq, to, p, c));
          }
        } else if (t === K) {
          const tg = KING_T[sq];
          for (let i = 0; i < tg.length; i++) {
            const to = tg[i], c = b[to];
            if (c * us > 0) continue;
            if (capsOnly && c === 0) continue;
            moves.push(mk(sq, to, p, c));
          }
          if (!capsOnly) {
            const ks = us === 1 ? 60 : 4;
            if (sq === ks) {
              const kr = us === 1 ? 1 : 4, qr = us === 1 ? 2 : 8;
              if ((this.castling & kr) && b[ks + 1] === 0 && b[ks + 2] === 0 && b[ks + 3] === us * R &&
                !this.isAttacked(ks, -us) && !this.isAttacked(ks + 1, -us) && !this.isAttacked(ks + 2, -us)) {
                const m = mk(ks, ks + 2, p, 0); m.castle = 1; moves.push(m);
              }
              if ((this.castling & qr) && b[ks - 1] === 0 && b[ks - 2] === 0 && b[ks - 3] === 0 && b[ks - 4] === us * R &&
                !this.isAttacked(ks, -us) && !this.isAttacked(ks - 1, -us) && !this.isAttacked(ks - 2, -us)) {
                const m = mk(ks, ks - 2, p, 0); m.castle = 2; moves.push(m);
              }
            }
          }
        } else {
          const d0 = t === R ? 0 : t === B ? 4 : 0, d1 = t === R ? 4 : 8;
          for (let d = d0; d < d1; d++) {
            const ray = RAYS[sq][d];
            for (let i = 0; i < ray.length; i++) {
              const to = ray[i], c = b[to];
              if (c === 0) { if (!capsOnly) moves.push(mk(sq, to, p, 0)); continue; }
              if (c * us < 0) moves.push(mk(sq, to, p, c));
              break;
            }
          }
        }
      }
      return moves;
    }

    /** Legal moves for the side to move. */
    moves() {
      const us = this.turn, res = [], ps = this.pseudo(false);
      for (let i = 0; i < ps.length; i++) {
        this.makeMove(ps[i]);
        if (!this.inCheckSide(us)) res.push(ps[i]);
        this.undoMove();
      }
      return res;
    }

    movesFrom(sq) { return this.moves().filter(m => m.from === sq); }

    findMove(from, to, promo) {
      const list = this.moves().filter(m => m.from === from && m.to === to);
      if (!list.length) return null;
      if (list.length === 1) return list[0];
      return list.find(m => m.promo === (promo || Q)) || list[0];
    }

    // ---- make / unmake ---------------------------------------------------
    makeMove(m) {
      const b = this.board, us = this.turn;
      this.stack.push({ m, castling: this.castling, ep: this.ep, half: this.half, full: this.fullmove, k0: this.kings[0], k1: this.kings[1] });
      b[m.from] = 0;
      if (m.ep) b[m.to + us * 8] = 0;
      b[m.to] = m.promo ? us * m.promo : m.p;
      if (m.castle) {
        if (m.castle === 1) { b[m.from + 1] = b[m.from + 3]; b[m.from + 3] = 0; }
        else { b[m.from - 1] = b[m.from - 4]; b[m.from - 4] = 0; }
      }
      if (Math.abs(m.p) === K) this.kings[us === 1 ? 0 : 1] = m.to;
      this.castling &= CMASK[m.from] & CMASK[m.to];
      this.ep = m.dbl ? (m.from + m.to) >> 1 : -1;
      this.half = (Math.abs(m.p) === P || m.cap) ? 0 : this.half + 1;
      if (us === -1) this.fullmove++;
      this.turn = -us;
    }

    undoMove() {
      const rec = this.stack.pop(), m = rec.m, b = this.board;
      const us = -this.turn;
      this.turn = us;
      b[m.from] = m.p;
      if (m.ep) { b[m.to] = 0; b[m.to + us * 8] = -us * P; }
      else b[m.to] = m.cap;
      if (m.castle) {
        if (m.castle === 1) { b[m.from + 3] = b[m.from + 1]; b[m.from + 1] = 0; }
        else { b[m.from - 4] = b[m.from - 1]; b[m.from - 1] = 0; }
      }
      this.castling = rec.castling; this.ep = rec.ep; this.half = rec.half; this.fullmove = rec.full;
      this.kings[0] = rec.k0; this.kings[1] = rec.k1;
    }

    /** Game-level move (records position for repetition). */
    play(m) { this.makeMove(m); this.keys.push(this.key()); }
    takeBack() { this.undoMove(); this.keys.pop(); }

    // ---- notation --------------------------------------------------------
    san(m, legal) {
      legal = legal || this.moves();
      let s;
      if (m.castle) s = m.castle === 1 ? 'O-O' : 'O-O-O';
      else {
        const t = Math.abs(m.p);
        s = '';
        if (t !== P) {
          s += PCH[t];
          const others = legal.filter(o => o.to === m.to && o.p === m.p && o.from !== m.from);
          if (others.length) {
            const sameFile = others.some(o => (o.from & 7) === (m.from & 7));
            const sameRank = others.some(o => (o.from >> 3) === (m.from >> 3));
            if (!sameFile) s += FILES[m.from & 7];
            else if (!sameRank) s += (8 - (m.from >> 3));
            else s += sqName(m.from);
          }
        } else if (m.cap) s += FILES[m.from & 7];
        if (m.cap) s += 'x';
        s += sqName(m.to);
        if (m.promo) s += '=' + PCH[m.promo];
      }
      this.makeMove(m);
      let suffix = '';
      if (this.inCheck()) suffix = this.moves().length === 0 ? '#' : '+';
      this.undoMove();
      return s + suffix;
    }

    // ---- game state ------------------------------------------------------
    insufficient() {
      const minors = [];
      for (let i = 0; i < 64; i++) {
        const t = Math.abs(this.board[i]);
        if (!t || t === K) continue;
        if (t === P || t === R || t === Q) return false;
        minors.push({ t, sq: i });
      }
      if (minors.length <= 1) return true;
      if (minors.every(x => x.t === B)) {
        const col = ((minors[0].sq >> 3) + (minors[0].sq & 7)) & 1;
        return minors.every(x => (((x.sq >> 3) + (x.sq & 7)) & 1) === col);
      }
      return false;
    }

    repetitions() {
      const k = this.keys[this.keys.length - 1];
      let n = 0;
      for (const x of this.keys) if (x === k) n++;
      return n;
    }

    status() {
      const ms = this.moves();
      const check = this.inCheck();
      if (ms.length === 0) {
        return check ? { over: true, result: 'checkmate', winner: -this.turn, check: true }
          : { over: true, result: 'stalemate', draw: true };
      }
      if (this.insufficient()) return { over: true, result: 'insufficient', draw: true };
      if (this.repetitions() >= 3) return { over: true, result: 'repetition', draw: true };
      if (this.half >= 100) return { over: true, result: 'fifty', draw: true };
      return { over: false, check };
    }
  }

  RC.Chess = Chess;
  RC.C = { P, N, B, R, Q, K, FILES, PCH, START_FEN };
  RC.sqName = sqName;
  RC.sqFrom = sqFrom;
  RC.TABLES = { KNIGHT_T, KING_T, RAYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
