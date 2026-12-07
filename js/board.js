/* Royal Chess - interactive board view (tap-tap and drag & drop, animated moves) */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});
  const FILES = 'abcdefgh';

  function pieceSVG(t) { return '<svg viewBox="0 0 45 45" aria-hidden="true"><use href="#pc-' + t + '"/></svg>'; }
  RC.pieceSVG = pieceSVG;

  class BoardView {
    /**
     * cb: { getTargets(sq) -> number[]|null, onMove(from,to) -> void, onTap(sq) -> void, onSelect() }
     */
    constructor(el, cb) {
      this.el = el;
      this.cb = cb || {};
      this.flipped = false;
      this.sq = [];
      this.pieces = new Map();
      this.sel = -1;
      this.targets = [];
      this.drag = null;
      this.locked = false;
      this.build();
    }

    build() {
      const el = this.el;
      el.classList.add('board');
      el.innerHTML = '';
      this.sqLayer = document.createElement('div'); this.sqLayer.className = 'layer';
      this.pcLayer = document.createElement('div'); this.pcLayer.className = 'layer pcs';
      el.appendChild(this.sqLayer); el.appendChild(this.pcLayer);
      for (let s = 0; s < 64; s++) {
        const d = document.createElement('div');
        const r = s >> 3, f = s & 7;
        d.className = 'sq ' + (((r + f) & 1) ? 'dk' : 'lt');
        d.innerHTML = '<i class="lf"></i><i class="lr"></i>';
        this.sqLayer.appendChild(d);
        this.sq.push(d);
      }
      this.layout();
      el.addEventListener('pointerdown', e => this.down(e));
      el.addEventListener('pointermove', e => this.move(e));
      el.addEventListener('pointerup', e => this.up(e));
      el.addEventListener('pointercancel', e => this.cancel(e));
      el.addEventListener('contextmenu', e => e.preventDefault());
    }

    xy(s) {
      const r = s >> 3, f = s & 7;
      return this.flipped ? { x: 7 - f, y: 7 - r } : { x: f, y: r };
    }
    place(el, s) { const p = this.xy(s); el.style.transform = 'translate(' + p.x * 100 + '%,' + p.y * 100 + '%)'; }
    layout() {
      for (let s = 0; s < 64; s++) {
        const d = this.sq[s], p = this.xy(s);
        d.style.transform = 'translate(' + p.x * 100 + '%,' + p.y * 100 + '%)';
        d.children[0].textContent = p.y === 7 ? FILES[this.flipped ? 7 - (s & 7) : (s & 7)] : '';
        d.children[1].textContent = p.x === 0 ? String(this.flipped ? (s >> 3) + 1 : 8 - (s >> 3)) : '';
      }
      this.pieces.forEach((el, s) => this.place(el, s));
    }
    setFlipped(f) { if (this.flipped === f) return; this.flipped = f; this.layout(); }

    squareAt(e) {
      const r = this.el.getBoundingClientRect();
      let x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
      if (this.flipped) { x = 7 - x; y = 7 - y; }
      return y * 8 + x;
    }

    // ---- pieces ----------------------------------------------------------
    makePiece(p) {
      const d = document.createElement('div');
      d.className = 'pc ' + (p > 0 ? 'w' : 'b');
      d.dataset.t = Math.abs(p);
      d.innerHTML = pieceSVG(Math.abs(p));
      return d;
    }
    setPosition(board) {
      this.pcLayer.innerHTML = '';
      this.pieces.clear();
      for (let s = 0; s < 64; s++) {
        const p = board[s];
        if (!p) continue;
        const d = this.makePiece(p);
        d.style.transition = 'none';
        this.place(d, s);
        this.pcLayer.appendChild(d);
        this.pieces.set(s, d);
        requestAnimationFrame(() => { d.style.transition = ''; });
      }
      this.clearSelection();
    }
    animateMove(m) {
      const el = this.pieces.get(m.from);
      const capSq = m.ep ? m.to + (m.p > 0 ? 8 : -8) : m.to;
      const capEl = this.pieces.get(capSq);
      if (capEl && capEl !== el) {
        this.pieces.delete(capSq);
        capEl.classList.add('captured');
        setTimeout(() => capEl.remove(), 320);
      }
      if (!el) return;
      this.pieces.delete(m.from);
      this.pieces.set(m.to, el);
      el.classList.remove('drag');
      el.classList.add('moving');
      this.place(el, m.to);
      setTimeout(() => el.classList.remove('moving'), 320);
      if (m.castle) {
        const rf = m.castle === 1 ? m.from + 3 : m.from - 4, rt = m.castle === 1 ? m.from + 1 : m.from - 1;
        const rel = this.pieces.get(rf);
        if (rel) { this.pieces.delete(rf); this.pieces.set(rt, rel); this.place(rel, rt); }
      }
      if (m.promo) {
        setTimeout(() => {
          el.dataset.t = m.promo; el.innerHTML = pieceSVG(m.promo);
          el.classList.add('promoted'); setTimeout(() => el.classList.remove('promoted'), 500);
        }, 200);
      }
    }
    pieceEl(s) { return this.pieces.get(s); }

    // ---- highlights ------------------------------------------------------
    mark(list, cls) { list.forEach(s => { if (s >= 0 && this.sq[s]) this.sq[s].classList.add(cls); }); }
    unmark(cls) { this.sq.forEach(d => d.classList.remove(cls)); }
    setLast(m) { this.unmark('last'); if (m) this.mark([m.from, m.to], 'last'); }
    setCheck(s) { this.unmark('check'); if (s >= 0) this.mark([s], 'check'); }
    setHint(a, b) { this.unmark('hintA'); this.unmark('hintB'); if (a >= 0) { this.mark([a], 'hintA'); this.mark([b], 'hintB'); } }
    setStars(list) { this.unmark('star'); this.mark(list, 'star'); }
    setGlow(list) { this.unmark('glow'); this.mark(list, 'glow'); }
    setMarks(list) { this.unmark('mk'); this.mark(list, 'mk'); }
    clearOverlays() { ['last', 'check', 'hintA', 'hintB', 'star', 'glow', 'mk', 'sel', 'dot', 'cap'].forEach(c => this.unmark(c)); this.sel = -1; this.targets = []; }
    shake(s) {
      const el = this.pieces.get(s) || this.sq[s];
      if (!el) return;
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 450);
    }
    flashSquare(s) { const d = this.sq[s]; d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); }

    select(s, targets) {
      this.clearSelection();
      this.sel = s; this.targets = targets;
      this.sq[s].classList.add('sel');
      if (document.body.classList.contains('no-moves')) return;
      targets.forEach(t => this.sq[t].classList.add(this.pieces.has(t) || this.isEpTarget(t, s) ? 'cap' : 'dot'));
    }
    isEpTarget(t, from) {
      const el = this.pieces.get(from);
      return !!el && el.dataset.t === '1' && (t & 7) !== (from & 7) && !this.pieces.has(t);
    }
    clearSelection() { this.unmark('sel'); this.unmark('dot'); this.unmark('cap'); this.unmark('over'); this.sel = -1; this.targets = []; }

    // ---- input -----------------------------------------------------------
    down(e) {
      if (this.locked || (e.button != null && e.button > 0)) return;
      const s = this.squareAt(e);
      if (s < 0) return;
      e.preventDefault();
      if (this.sel >= 0 && this.targets.includes(s)) {
        const from = this.sel;
        this.clearSelection();
        this.cb.onMove && this.cb.onMove(from, s);
        return;
      }
      const tg = this.cb.getTargets ? this.cb.getTargets(s) : null;
      if (tg && tg.length) {
        this.select(s, tg);
        this.cb.onSelect && this.cb.onSelect(s);
        const el = this.pieces.get(s);
        if (el) {
          this.drag = { s, el, x: e.clientX, y: e.clientY, active: false, id: e.pointerId };
          try { this.el.setPointerCapture(e.pointerId); } catch (_) { }
        }
      } else {
        const hadSel = this.sel >= 0;
        this.clearSelection();
        if (this.cb.onTap) this.cb.onTap(s, hadSel);
      }
    }
    move(e) {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      if (!d.active) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
        d.active = true; d.el.classList.add('drag');
      }
      const r = this.el.getBoundingClientRect(), sz = r.width / 8;
      d.el.style.transform = 'translate(' + (e.clientX - r.left - sz / 2) + 'px,' + (e.clientY - r.top - sz / 2 - sz * 0.35) + 'px)';
      const hs = this.squareAt(e);
      this.unmark('over');
      if (hs >= 0 && this.targets.includes(hs)) this.sq[hs].classList.add('over');
    }
    up(e) {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      this.drag = null;
      try { this.el.releasePointerCapture(e.pointerId); } catch (_) { }
      this.unmark('over');
      if (!d.active) return;
      const s = this.squareAt(e);
      d.el.classList.remove('drag');
      if (s >= 0 && this.targets.includes(s)) {
        const from = d.s;
        this.clearSelection();
        this.cb.onMove && this.cb.onMove(from, s, true);
        // if the move was refused, the piece must glide home
        if (this.pieces.get(from) === d.el) this.place(d.el, from);
      } else {
        this.place(d.el, d.s);
      }
    }
    cancel(e) {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      d.el.classList.remove('drag');
      this.place(d.el, d.s);
      this.unmark('over');
    }
  }

  RC.BoardView = BoardView;
})(typeof globalThis !== 'undefined' ? globalThis : this);
