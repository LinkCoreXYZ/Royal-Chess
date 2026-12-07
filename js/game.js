/* Royal Chess - game controller: modes, clocks, history, AI turns, autosave data */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});
  const VALS = [0, 1, 3, 3, 5, 9, 0];

  class Game {
    /**
     * opts: { mode:'ai'|'pvp'|'coach', color:1|-1 (human side vs computer), level, clock (minutes, 0=off), hints, flip }
     */
    constructor(opts) {
      this.opts = Object.assign({ mode: 'ai', color: 1, level: 'medium', clock: 0, hints: true, flip: false }, opts);
      this.chess = new RC.Chess();
      this.hist = [];
      this.over = null;
      this.times = [this.opts.clock * 60000, this.opts.clock * 60000];
      this.elapsed = 0;
      this.thinking = false;
      this.paused = false;
      this.token = 0;
      this.pendingAI = null;
      this.ls = {};
      this.timer = null;
      this.lastTick = 0;
    }

    on(ev, fn) { (this.ls[ev] = this.ls[ev] || []).push(fn); return this; }
    emit(ev, a, b) { (this.ls[ev] || []).forEach(fn => fn(a, b)); }

    get vsComputer() { return this.opts.mode !== 'pvp'; }
    humanTurn() { return !this.vsComputer || this.chess.turn === this.opts.color; }
    aiTurn() { return this.vsComputer && this.chess.turn !== this.opts.color; }

    start() {
      this.lastTick = Date.now();
      this.timer = setInterval(() => this.tick(), 200);
      this.emit('start');
      if (!this.over && this.aiTurn()) this.scheduleAI();
    }
    destroy() { this.token++; clearInterval(this.timer); this.timer = null; this.ls = {}; }

    // ---- clocks ----------------------------------------------------------
    tick() {
      const now = Date.now(), dt = now - this.lastTick;
      this.lastTick = now;
      if (this.paused || this.over) return;
      this.elapsed += dt;
      if (!this.opts.clock) return;
      const i = this.chess.turn === 1 ? 0 : 1;
      this.times[i] -= dt;
      if (this.times[i] <= 0) {
        this.times[i] = 0;
        this.emit('clock');
        const winner = this.chess.turn === 1 ? -1 : 1;
        // opponent with bare king cannot win on time
        const bare = this.onlyKing(winner);
        this.finish(bare ? { type: 'insufficient', winner: 0 } : { type: 'timeout', winner });
        return;
      }
      this.emit('clock');
    }
    onlyKing(color) {
      for (let i = 0; i < 64; i++) { const p = this.chess.board[i]; if (p * color > 0 && Math.abs(p) !== 6) return false; }
      return true;
    }
    pause() { if (this.paused) return; this.paused = true; }
    resume() {
      if (!this.paused) return;
      this.paused = false; this.lastTick = Date.now();
      if (this.pendingAI && !this.over) { const r = this.pendingAI; this.pendingAI = null; this.applyAI(r); }
    }

    // ---- moves -----------------------------------------------------------
    legalFrom(sq) { return this.chess.movesFrom(sq); }

    /** Play a legal move object (from chess.moves()). */
    play(m) {
      if (this.over) return false;
      const mover = this.chess.turn;
      const legal = this.chess.moves();
      const san = this.chess.san(m, legal);
      this.chess.play(m);
      const rec = { from: m.from, to: m.to, promo: m.promo, san, p: m.p, cap: m.cap, ep: m.ep, castle: m.castle, mover };
      this.hist.push(rec);
      if (this.opts.clock && this.opts.inc) this.times[mover === 1 ? 0 : 1] += this.opts.inc * 1000;
      const st = this.chess.status();
      this.emit('move', m, { san, st, mover, rec });
      if (st.over) {
        if (st.result === 'checkmate') this.finish({ type: 'checkmate', winner: st.winner });
        else this.finish({ type: st.result, winner: 0 });
      } else if (this.aiTurn()) this.scheduleAI();
      return true;
    }

    humanMove(from, to, promo) {
      if (this.over || this.thinking || !this.humanTurn()) return null;
      const m = this.chess.findMove(from, to, promo);
      if (!m) return null;
      this.play(m);
      return m;
    }

    scheduleAI() {
      this.thinking = true;
      const tok = ++this.token;
      this.emit('think', true);
      const t0 = Date.now();
      RC.AI.think({ fen: this.chess.fen(), keys: this.chess.keys.slice(), level: this.opts.level }, res => {
        const wait = Math.max(0, 550 - (Date.now() - t0));
        setTimeout(() => {
          if (tok !== this.token || this.over) return;
          this.thinking = false;
          this.emit('think', false);
          if (this.paused) { this.pendingAI = res; return; }
          this.applyAI(res);
        }, wait);
      });
    }
    applyAI(res) {
      if (this.over) return;
      let m = res ? this.chess.findMove(res.from, res.to, res.promo) : null;
      if (!m) { const all = this.chess.moves(); m = all[Math.floor(Math.random() * all.length)]; }
      if (m) this.play(m);
    }

    /** Ask the engine for a suggestion for the side to move. cb({from,to,promo,san,reason}) */
    hint(cb) {
      const fen = this.chess.fen(), keys = this.chess.keys.slice();
      RC.AI.think({ fen, keys, level: 'hint' }, res => {
        if (!res) return cb(null);
        const m = this.chess.findMove(res.from, res.to, res.promo);
        if (!m) return cb(null);
        const san = this.chess.san(m);
        const reason = RC.Tutor ? RC.Tutor.Coach.explain(this.chess, m) : '';
        cb({ from: m.from, to: m.to, promo: m.promo, san, reason });
      });
    }

    undo() {
      if (this.over || !this.hist.length) return false;
      this.token++;
      if (this.thinking) { this.thinking = false; this.emit('think', false); }
      this.pendingAI = null;
      let n = 1;
      if (this.vsComputer && this.chess.turn === this.opts.color) n = 2;
      n = Math.min(n, this.hist.length);
      for (let i = 0; i < n; i++) { this.chess.takeBack(); this.hist.pop(); }
      this.emit('undo');
      if (this.aiTurn()) this.scheduleAI();
      return true;
    }

    resign(color) {
      if (this.over) return;
      const loser = color || (this.vsComputer ? this.opts.color : this.chess.turn);
      this.finish({ type: 'resign', winner: -loser });
    }
    agreeDraw() { if (!this.over) this.finish({ type: 'agreed', winner: 0 }); }

    finish(result) {
      if (this.over) return;
      this.over = result;
      this.token++;
      this.thinking = false;
      clearInterval(this.timer); this.timer = null;
      this.emit('over', result);
    }

    // ---- derived info ----------------------------------------------------
    captured() {
      const byWhite = [], byBlack = [];
      this.hist.forEach(h => {
        if (!h.cap) return;
        const t = Math.abs(h.cap);
        (h.cap < 0 ? byWhite : byBlack).push(t);
      });
      const order = (a, b) => b - a;
      byWhite.sort(order); byBlack.sort(order);
      let w = 0, b = 0;
      for (let i = 0; i < 64; i++) {
        const p = this.chess.board[i];
        if (p > 0) w += VALS[p]; else if (p < 0) b += VALS[-p];
      }
      return { byWhite, byBlack, diff: w - b };
    }

    /** Outcome from the human's point of view ('win' | 'loss' | 'draw'), or null for pvp. */
    outcomeFor() {
      if (!this.over) return null;
      if (!this.over.winner) return 'draw';
      if (!this.vsComputer) return null;
      return this.over.winner === this.opts.color ? 'win' : 'loss';
    }

    serialize() {
      return {
        v: 1, opts: this.opts,
        moves: this.hist.map(h => [h.from, h.to, h.promo || 0]),
        times: this.times, elapsed: this.elapsed, savedAt: Date.now(),
      };
    }
    static restore(d) {
      const gm = new Game(d.opts);
      for (const [f, t, p] of d.moves) {
        const m = gm.chess.findMove(f, t, p || undefined);
        if (!m) break;
        const legal = gm.chess.moves();
        const san = gm.chess.san(m, legal), mover = gm.chess.turn;
        gm.chess.play(m);
        gm.hist.push({ from: m.from, to: m.to, promo: m.promo, san, p: m.p, cap: m.cap, ep: m.ep, castle: m.castle, mover });
      }
      if (d.times) gm.times = d.times.slice();
      gm.elapsed = d.elapsed || 0;
      return gm;
    }
  }

  RC.Game = Game;
})(typeof globalThis !== 'undefined' ? globalThis : this);
