/* Royal Chess - computer opponent
 * Alpha-beta search with iterative deepening, quiescence, MVV-LVA + killer ordering,
 * piece-square evaluation. Runs in a Web Worker when possible (js/aiworker.js),
 * otherwise falls back to the main thread.
 */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});
  const { P, N, B, R, Q, K } = RC.C;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const MATE = 100000;

  const PST = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  };
  const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

  const LEVELS = {
    easy: { depth: 1, time: 250, noise: 260 },
    medium: { depth: 3, time: 700, noise: 28 },
    hard: { depth: 6, time: 1500, noise: 0 },
    hint: { depth: 4, time: 800, noise: 0 },
  };

  function cdist(sq) { const r = sq >> 3, f = sq & 7; return Math.max(3 - r, r - 4) + Math.max(3 - f, f - 4); }

  /** Static evaluation, centipawns, from the side-to-move's point of view. */
  function evaluate(ch) {
    const b = ch.board;
    let score = 0, nonPawn = 0, wb = 0, bb = 0, wk = -1, bk = -1;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p) continue;
      const t = p > 0 ? p : -p;
      if (t === K) { if (p > 0) wk = sq; else bk = sq; continue; }
      if (t !== P) nonPawn += VAL[t];
      if (t === B) { if (p > 0) wb++; else bb++; }
      if (p > 0) score += VAL[t] + PST[t][sq];
      else score -= VAL[t] + PST[t][sq ^ 56];
    }
    if (wb >= 2) score += 30;
    if (bb >= 2) score -= 30;
    const phase = Math.min(1, nonPawn / 6000);
    if (wk >= 0) score += Math.round(PST[6][wk] * phase + KING_END[wk] * (1 - phase));
    if (bk >= 0) score -= Math.round(PST[6][bk ^ 56] * phase + KING_END[bk ^ 56] * (1 - phase));
    // mop-up: when far ahead in an endgame, drive the enemy king to the edge
    if (phase < 0.35 && wk >= 0 && bk >= 0 && Math.abs(score) > 250) {
      const kd = Math.abs((wk >> 3) - (bk >> 3)) + Math.abs((wk & 7) - (bk & 7));
      if (score > 0) score += cdist(bk) * 12 + (14 - kd) * 5;
      else score -= cdist(wk) * 12 + (14 - kd) * 5;
    }
    return ch.turn === 1 ? score : -score;
  }

  function search(ch, level) {
    const L = LEVELS[level] || LEVELS.medium;
    const start = Date.now();
    let nodes = 0;
    const killers = [];
    for (let i = 0; i < 64; i++) killers.push([null, null]);
    const TIME = {};

    function check() { if ((++nodes & 1023) === 0 && Date.now() - start > L.time) throw TIME; }

    function order(ms, first, ply) {
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        let s = 0;
        if (first && m.from === first.from && m.to === first.to && m.promo === first.promo) s = 1e7;
        else if (m.cap) s = 1e5 + 10 * VAL[Math.abs(m.cap)] - VAL[Math.abs(m.p)] / 10;
        else {
          const k = killers[ply];
          if (k && ((k[0] && k[0].from === m.from && k[0].to === m.to) || (k[1] && k[1].from === m.from && k[1].to === m.to))) s = 9e4;
        }
        if (m.promo) s += 8e4 + VAL[m.promo];
        m.s = s;
      }
      ms.sort((a, b) => b.s - a.s);
    }

    function quiesce(alpha, beta, ply) {
      check();
      const stand = evaluate(ch);
      if (ply > 10) return stand;
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      const us = ch.turn;
      const ms = ch.pseudo(true);
      order(ms, null, 0);
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        if (m.cap && stand + VAL[Math.abs(m.cap)] + 200 < alpha) continue;
        ch.makeMove(m);
        if (ch.inCheckSide(us)) { ch.undoMove(); continue; }
        const sc = -quiesce(-beta, -alpha, ply + 1);
        ch.undoMove();
        if (sc >= beta) return sc;
        if (sc > alpha) alpha = sc;
      }
      return alpha;
    }

    function negamax(depth, alpha, beta, ply) {
      check();
      if (ch.half >= 100) return 0;
      const us = ch.turn;
      const inCheck = ch.inCheckSide(us);
      if (inCheck && ply < 24) depth++;
      if (depth <= 0) return quiesce(alpha, beta, ply);
      const ms = ch.pseudo(false);
      order(ms, null, ply);
      let legal = 0, best = -Infinity;
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        ch.makeMove(m);
        if (ch.inCheckSide(us)) { ch.undoMove(); continue; }
        legal++;
        const sc = -negamax(depth - 1, -beta, -alpha, ply + 1);
        ch.undoMove();
        if (sc > best) best = sc;
        if (sc > alpha) {
          alpha = sc;
          if (alpha >= beta) {
            if (!m.cap) { const k = killers[ply]; if (!(k[0] && k[0].from === m.from && k[0].to === m.to)) { k[1] = k[0]; k[0] = m; } }
            break;
          }
        }
      }
      if (legal === 0) return inCheck ? -MATE + ply : 0;
      return best;
    }

    const rootUs = ch.turn;
    let rootMoves = ch.moves();
    if (!rootMoves.length) return null;
    if (rootMoves.length === 1) return { from: rootMoves[0].from, to: rootMoves[0].to, promo: rootMoves[0].promo, score: 0 };

    // repetition awareness at the root
    const keyCount = {};
    (ch.keys || []).forEach(k => { keyCount[k] = (keyCount[k] || 0) + 1; });

    let bestMove = rootMoves[0], scored = null;
    for (let d = 1; d <= L.depth; d++) {
      try {
        order(rootMoves, bestMove, 0);
        const cur = [];
        let alpha = -Infinity;
        for (const m of rootMoves) {
          ch.makeMove(m);
          let sc;
          if ((keyCount[ch.key()] || 0) >= 2) sc = 0;
          else sc = -negamax(d - 1, -Infinity, L.noise ? Infinity : -alpha, 1);
          ch.undoMove();
          cur.push({ m, sc });
          if (sc > alpha && !L.noise) alpha = sc;
        }
        cur.sort((a, b) => b.sc - a.sc);
        scored = cur;
        bestMove = cur[0].m;
        if (cur[0].sc > MATE - 50) break;
      } catch (e) {
        if (e !== TIME) throw e;
        break;
      }
    }
    let pick = bestMove, pickScore = scored ? scored[0].sc : 0;
    if (scored && L.noise) {
      let top = -Infinity;
      const cand = scored.map(x => {
        let n = (Math.random() * 2 - 1) * L.noise;
        if (x.sc < -MATE + 200) n = -1e6; // never walk into mate if avoidable
        return { m: x.m, v: x.sc + n, sc: x.sc };
      });
      cand.forEach(c => { if (c.v > top) { top = c.v; pick = c.m; pickScore = c.sc; } });
    }
    return { from: pick.from, to: pick.to, promo: pick.promo, score: pickScore };
  }

  function best(ch, level) {
    const baseDepth = ch.stack.length;
    try { return search(ch, level); }
    finally { while (ch.stack.length > baseDepth) ch.undoMove(); }
  }

  // ---- worker plumbing ---------------------------------------------------
  const AI = (RC.AI = { best, evaluate, LEVELS });

  if (typeof window !== 'undefined') {
    let worker = null, bad = false, seq = 0;
    const pending = new Map();

    function runSync(job) {
      setTimeout(() => {
        const ch = new RC.Chess(job.fen);
        ch.keys = job.keys || [ch.key()];
        let res = null;
        try { res = best(ch, job.level); } catch (e) { res = null; }
        job.cb(res);
      }, 30);
    }
    function failAll() {
      bad = true;
      if (worker) { try { worker.terminate(); } catch (e) { } worker = null; }
      const jobs = Array.from(pending.values());
      pending.clear();
      jobs.forEach(j => { clearTimeout(j.timer); runSync(j); });
    }
    function getWorker() {
      if (bad) return null;
      if (worker) return worker;
      try {
        worker = new Worker('js/aiworker.js');
        worker.onmessage = e => {
          const j = pending.get(e.data.id);
          if (!j) return;
          pending.delete(e.data.id);
          clearTimeout(j.timer);
          j.cb(e.data.move);
        };
        worker.onerror = () => failAll();
      } catch (e) { bad = true; worker = null; }
      return worker;
    }

    AI.think = function (params, cb) {
      const job = { fen: params.fen, keys: params.keys, level: params.level, cb };
      const w = getWorker();
      if (!w) return runSync(job);
      const id = ++seq;
      const lim = (LEVELS[params.level] || LEVELS.medium).time;
      job.timer = setTimeout(() => { if (pending.has(id)) { failAll(); } }, lim + 4000);
      pending.set(id, job);
      try { w.postMessage({ id, fen: job.fen, keys: job.keys, level: job.level }); }
      catch (e) { pending.delete(id); clearTimeout(job.timer); runSync(job); }
    };
    AI.cancelAll = function () { pending.clear(); };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
