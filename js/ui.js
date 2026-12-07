/* Royal Chess - user interface: screens, dialogs, game view, lessons, settings, stats */
(function (g) {
  'use strict';
  const RC = g.RC, S = RC.Store, Sound = RC.Sound;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const UI = (RC.UI = {});
  const { Q, R, B, N, K, P } = RC.C;
  const LESSONS = RC.Tutor.LESSONS, Coach = RC.Tutor.Coach;
  const PIECE_ICON = { R: 4, P: 1, B: 3, Q: 5, N: 2, K: 6 };
  const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

  let settings = S.settings();
  let setup = S.setup();
  let game = null, gboard = null, lboard = null;
  let viewOnly = false;
  const stack = ['splash'];
  let installPrompt = null;

  // ---------------------------------------------------------------------
  // helpers
  // ---------------------------------------------------------------------
  const md = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const fmtTime = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtDur = sec => { sec = Math.round(sec); return sec >= 3600 ? Math.floor(sec / 3600) + 'h ' + Math.floor(sec % 3600 / 60) + 'm' : Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
  const pieceIcon = (t, c) => '<svg viewBox="0 0 45 45" class="' + (c < 0 ? 'b' : 'w') + '"><use href="#pc-' + t + '"/></svg>';
  const kingSq = (ch, color) => ch.kings[color === 1 ? 0 : 1];

  let toastTimer = null;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }
  UI.toast = toast;

  // ---------------------------------------------------------------------
  // modals
  // ---------------------------------------------------------------------
  let modalOpen = null;
  function closeModal() { const r = $('#modal-root'); r.innerHTML = ''; modalOpen = null; }
  function modal(o) {
    closeModal();
    const back = document.createElement('div');
    back.className = 'modal-back';
    const m = document.createElement('div');
    m.className = 'modal';
    m.setAttribute('role', 'dialog');
    m.innerHTML = (o.title ? '<h3>' + o.title + '</h3>' : '') + (o.text ? '<p>' + o.text + '</p>' : '') + (o.html || '');
    if (o.buttons) {
      const st = document.createElement('div'); st.className = 'stack';
      o.buttons.forEach(b => {
        const btn = document.createElement('button');
        btn.className = 'btn ' + (b.cls || 'ghost'); btn.textContent = b.label;
        btn.addEventListener('click', () => { closeModal(); b.action && b.action(); });
        st.appendChild(btn);
      });
      m.appendChild(st);
    }
    back.appendChild(m);
    if (o.dismiss !== false) back.addEventListener('pointerdown', e => { if (e.target === back) { closeModal(); o.onDismiss && o.onDismiss(); } });
    $('#modal-root').appendChild(back);
    modalOpen = { onDismiss: o.onDismiss, dismiss: o.dismiss !== false };
    return m;
  }
  function confirmBox(title, text, okLabel, onOk, danger) {
    modal({ title, text, buttons: [{ label: okLabel, cls: danger ? 'danger' : 'primary', action: onOk }, { label: 'Cancel', cls: 'ghost' }] });
  }
  function askPromotion(color, cb) {
    const m = modal({ title: 'Promote pawn', text: 'Choose a piece', html: '<div class="promo ' + (color > 0 ? 'w' : 'b') + '">' + [Q, R, B, N].map(t => '<button data-t="' + t + '" aria-label="piece">' + pieceIcon(t, color) + '</button>').join('') + '</div>', dismiss: false });
    $$('.promo button', m).forEach(b => b.addEventListener('click', () => { closeModal(); Sound.play('select'); cb(+b.dataset.t); }));
  }

  // ---------------------------------------------------------------------
  // settings
  // ---------------------------------------------------------------------
  const mq = g.matchMedia ? g.matchMedia('(prefers-color-scheme: dark)') : null;
  function applySettings() {
    const mode = settings.mode === 'system' ? (mq && mq.matches ? 'dark' : 'light') : settings.mode;
    const h = document.documentElement;
    h.dataset.mode = mode; h.dataset.theme = settings.theme;
    const cs = getComputedStyle(h).getPropertyValue('--bg').trim();
    const meta = $('meta[name="theme-color"]'); if (meta && cs) meta.setAttribute('content', cs);
    const b = document.body.classList;
    b.toggle('no-coords', !settings.coords);
    b.toggle('no-moves', !settings.showMoves);
    b.toggle('no-last', !settings.showLast);
    b.toggle('reduce-motion', !!settings.reduceMotion);
    Sound.configure(settings);
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (settings.mode === 'system') applySettings(); });
  function saveSettings() { S.saveSettings(settings); applySettings(); }

  function syncSettings() {
    $$('#set-mode button').forEach(b => b.classList.toggle('on', b.dataset.v === settings.mode));
    $$('#set-theme button').forEach(b => b.classList.toggle('on', b.dataset.v === settings.theme));
    ['sfx', 'music', 'vibrate', 'showMoves', 'showLast', 'coords', 'autoQueen', 'reduceMotion'].forEach(k => { $('#set-' + k).checked = !!settings[k]; });
    $('#set-sfxVol').value = settings.sfxVol; $('#set-musicVol').value = settings.musicVol;
  }
  function bindSettings() {
    $$('#set-mode button').forEach(b => b.addEventListener('click', () => { settings.mode = b.dataset.v; saveSettings(); syncSettings(); }));
    $$('#set-theme button').forEach(b => b.addEventListener('click', () => { settings.theme = b.dataset.v; saveSettings(); syncSettings(); }));
    ['sfx', 'music', 'vibrate', 'showMoves', 'showLast', 'coords', 'autoQueen', 'reduceMotion'].forEach(k => {
      $('#set-' + k).addEventListener('change', e => { settings[k] = e.target.checked; saveSettings(); if (k === 'vibrate' && e.target.checked) Sound.vibrate(40); if (k === 'sfx' && e.target.checked) Sound.play('good'); });
    });
    $('#set-sfxVol').addEventListener('input', e => { settings.sfxVol = +e.target.value; saveSettings(); });
    $('#set-sfxVol').addEventListener('change', () => Sound.play('move'));
    $('#set-musicVol').addEventListener('input', e => { settings.musicVol = +e.target.value; saveSettings(); });
    $('#btn-reset').addEventListener('click', () => confirmBox('Reset data?', 'This clears your statistics, lesson progress and any saved game. Your settings are kept.', 'Reset', () => {
      S.remove('stats'); S.remove('learn'); S.remove('game'); toast('Statistics and progress cleared');
    }, true));
  }

  // ---------------------------------------------------------------------
  // navigation
  // ---------------------------------------------------------------------
  function setScreen(name) {
    $$('.screen').forEach(s => { if (s.id !== 'screen-result') s.classList.toggle('active', s.id === 'screen-' + name); });
  }
  function onEnter(name) {
    if (name === 'menu') refreshMenu();
    else if (name === 'setup') syncSetup();
    else if (name === 'learn') renderLessons();
    else if (name === 'stats') renderStats();
    else if (name === 'howto') renderHowto();
    else if (name === 'settings') syncSettings();
    else if (name === 'game' && game && game.paused && !modalOpen && !game.over) openPause();
  }
  function go(name) { stack.push(name); setScreen(name); onEnter(name); }
  function back() {
    if (stack.length <= 1) return;
    const leaving = stack.pop();
    if (leaving === 'lesson') leaveLesson();
    const n = stack[stack.length - 1];
    setScreen(n); onEnter(n);
  }
  function reset(name) { stack.length = 0; stack.push(name); setScreen(name); onEnter(name); }
  const top = () => stack[stack.length - 1];
  UI.go = go; UI.back = back;

  // ---------------------------------------------------------------------
  // menu + setup
  // ---------------------------------------------------------------------
  function refreshMenu() {
    const saved = S.savedGame();
    const btn = $('#btn-continue');
    if (saved && saved.moves) {
      btn.hidden = false;
      const o = saved.opts || {};
      const label = o.mode === 'pvp' ? 'Two players' : o.mode === 'coach' ? 'Coach practice' : 'vs Computer (' + (LEVEL_NAME[o.level] || 'Medium') + ')';
      $('#continue-info').textContent = label + ' • move ' + (Math.floor(saved.moves.length / 2) + 1);
    } else btn.hidden = true;
  }

  function syncSetup() {
    document.body.classList.toggle('pvp', setup.mode === 'pvp');
    const on = (sel, v) => $$(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
    on('#seg-mode', setup.mode); on('#seg-color', setup.color); on('#seg-level', setup.level); on('#seg-clock', setup.clock);
    $('#opt-hints').checked = !!setup.hints; $('#opt-flip').checked = !!setup.flip;
  }
  function bindSetup() {
    const hook = (id, key, num) => $$(id + ' button').forEach(b => b.addEventListener('click', () => { setup[key] = num ? +b.dataset.v : b.dataset.v; S.saveSetup(setup); syncSetup(); }));
    hook('#seg-mode', 'mode'); hook('#seg-color', 'color'); hook('#seg-level', 'level'); hook('#seg-clock', 'clock', true);
    $('#opt-hints').addEventListener('change', e => { setup.hints = e.target.checked; S.saveSetup(setup); });
    $('#opt-flip').addEventListener('change', e => { setup.flip = e.target.checked; S.saveSetup(setup); });
    $('#btn-start').addEventListener('click', () => {
      let col = setup.color === 'random' ? (Math.random() < .5 ? 'white' : 'black') : setup.color;
      newGame({ mode: setup.mode, color: col === 'white' ? 1 : -1, colorChoice: setup.color, level: setup.level, clock: setup.clock, hints: setup.hints, flip: setup.flip });
    });
  }

  // ---------------------------------------------------------------------
  // game view
  // ---------------------------------------------------------------------
  function newGame(opts) {
    S.clearGame();
    if (opts.mode === 'pvp') opts.color = 1;
    startGameObj(new RC.Game(opts));
  }
  function continueGame() {
    const d = S.savedGame();
    if (!d) return;
    try { startGameObj(RC.Game.restore(d)); } catch (e) { S.clearGame(); toast('Could not load saved game'); }
  }
  UI.newGame = newGame;

  function desiredFlip() {
    if (!game) return false;
    if (game.vsComputer) return game.opts.color === -1;
    return game.opts.flip ? game.chess.turn === -1 : false;
  }

  function startGameObj(gm) {
    if (game) game.destroy();
    game = gm;
    viewOnly = false;
    $('#screen-result').classList.remove('active');
    document.body.classList.remove('view-only');
    closeModal();
    const o = game.opts;
    $('#game-title').textContent = o.mode === 'pvp' ? 'Two Players' : o.mode === 'coach' ? 'Coach Practice' : 'vs Computer • ' + LEVEL_NAME[o.level];
    $('#game-coach').hidden = o.mode !== 'coach';
    $('#btn-hint').hidden = o.mode === 'pvp' || (o.mode === 'ai' && !o.hints);
    $('#btn-undo').hidden = o.mode === 'ai' && !o.hints;
    $('#btn-flip').style.visibility = o.mode === 'pvp' && o.flip ? 'hidden' : 'visible';
    gboard.clearOverlays();
    gboard.setFlipped(desiredFlip());
    gboard.setPosition(game.chess.board);
    const last = game.hist[game.hist.length - 1];
    if (last) gboard.setLast(last);
    gboard.setCheck(game.chess.inCheck() ? kingSq(game.chess, game.chess.turn) : -1);
    renderAll();
    if (o.mode === 'coach') {
      coachSay(game.hist.length ? (Coach.situation(game.chess).text) : 'Hi! I’m your coach. You play <b>' + (o.color === 1 ? 'White' : 'Black') + '</b>. I’ll warn you about blunders and explain ideas. Stuck? Tap <b>Hint</b>.');
    }

    game.on('move', onGameMove).on('undo', onGameUndo).on('think', onThink).on('clock', renderClocks).on('over', onGameOver);
    if (top() !== 'game') go('game'); else setScreen('game');
    Sound.play('start');
    game.start();
    if (!game.over) S.saveGame(game.serialize());
  }

  function gameTargets(s) {
    if (!game || game.over || game.thinking || game.paused || viewOnly || !game.humanTurn()) return null;
    const p = game.chess.board[s];
    if (p * game.chess.turn <= 0) return null;
    const ms = game.chess.movesFrom(s);
    if (!ms.length) { gboard.shake(s); Sound.play('error'); if (game.chess.inCheck()) toast('Your king is in check, deal with it first'); return null; }
    return Array.from(new Set(ms.map(m => m.to)));
  }
  function gameMove(from, to) {
    if (!game || game.over) return;
    const ms = game.chess.moves().filter(m => m.from === from && m.to === to);
    if (!ms.length) return;
    const color = game.chess.turn;
    const go1 = promo => attemptMove(from, to, promo);
    if (ms[0].promo) { if (settings.autoQueen) go1(Q); else askPromotion(color, go1); }
    else go1();
  }
  function attemptMove(from, to, promo) {
    const m = game.chess.findMove(from, to, promo);
    if (!m) return;
    if (game.opts.mode === 'coach') {
      const a = Coach.assess(game.chess, m);
      if (a.bad) {
        Sound.play('error');
        modal({ title: 'Coach says…', text: a.text, buttons: [{ label: 'Take it back', cls: 'primary', action: () => { gboard.clearSelection(); } }, { label: 'Play anyway', cls: 'ghost', action: () => commit(from, to, promo, a) }] });
        return;
      }
      commit(from, to, promo, a);
    } else commit(from, to, promo, null);
  }
  function commit(from, to, promo, advice) {
    gboard.setHint(-1, -1);
    game.humanMove(from, to, promo);
    if (advice && advice.text && !game.over) coachSay(advice.text, advice.bad ? 'bad' : 'good');
  }

  function onGameMove(m, info) {
    gboard.clearSelection(); gboard.setHint(-1, -1);
    gboard.animateMove(m);
    gboard.setLast(m);
    const ch = game.chess, st = info.st;
    gboard.setCheck(st.check || st.result === 'checkmate' ? kingSq(ch, ch.turn) : -1);
    if (st.result === 'checkmate') { Sound.play('check'); Sound.vibrate([40, 60, 40]); }
    else if (st.check) { Sound.play('check'); Sound.vibrate([30, 40, 30]); }
    else if (m.castle) { Sound.play('castle'); Sound.vibrate(25); }
    else if (m.promo) { Sound.play('promote'); Sound.vibrate(40); }
    else if (m.cap) { Sound.play('capture'); Sound.vibrate(35); }
    else { Sound.play('move'); Sound.vibrate(12); }
    if (game.opts.mode === 'pvp' && game.opts.flip && !st.over) setTimeout(() => { if (game) { gboard.setFlipped(desiredFlip()); renderBars(); } }, 420);
    renderAll();
    if (!st.over) S.saveGame(game.serialize());
    if (game.opts.mode === 'coach' && !st.over && ch.turn === game.opts.color) {
      const sit = Coach.situation(ch);
      coachSay(sit.text, sit.kind === 'threat' || sit.kind === 'check' ? 'bad' : sit.kind === 'chance' ? 'good' : '');
    }
  }
  function onGameUndo() {
    gboard.setPosition(game.chess.board);
    gboard.setHint(-1, -1);
    gboard.setLast(game.hist[game.hist.length - 1] || null);
    gboard.setCheck(game.chess.inCheck() ? kingSq(game.chess, game.chess.turn) : -1);
    if (game.opts.mode === 'pvp' && game.opts.flip) gboard.setFlipped(desiredFlip());
    renderAll();
    S.saveGame(game.serialize());
    Sound.play('select');
    if (game.opts.mode === 'coach') coachSay('No problem, take your time and try a different move.');
  }
  function onThink(v) { $('#think').hidden = !v; renderStatus(); renderButtons(); }

  function onGameOver(res) {
    S.clearGame();
    renderAll();
    const outcome = game.outcomeFor();
    const stats = S.recordResult({ mode: game.opts.mode, level: game.opts.level, outcome: outcome || 'draw', plies: game.hist.length, mate: res.type === 'checkmate', seconds: game.elapsed / 1000 });
    const pvpWin = !game.vsComputer && res.winner;
    if (outcome === 'win' || pvpWin) { Sound.play('win'); Sound.vibrate([60, 50, 60, 50, 120]); }
    else if (outcome === 'loss') { Sound.play('lose'); Sound.vibrate([120, 60, 120]); }
    else { Sound.play('draw'); Sound.vibrate(80); }
    if (game.opts.mode === 'coach') coachSay(outcome === 'win' ? 'Brilliant game! You beat the coach bot. Try the real Computer next.' : outcome === 'loss' ? 'Good effort! Every loss teaches something. Try again!' : 'A draw, well fought!');
    setTimeout(() => showResult(res, outcome, stats), res.type === 'checkmate' ? 1300 : 700);
  }

  // ---- rendering of game widgets ----
  function renderAll() { renderBars(); renderMoves(); renderStatus(); renderButtons(); renderClocks(); }

  function renderBars() {
    if (!game) return;
    const bottom = gboard.flipped ? -1 : 1, topc = -bottom;
    const o = game.opts, cap = game.captured();
    const nameOf = c => {
      if (o.mode === 'pvp') return c === 1 ? 'White' : 'Black';
      if (c === o.color) return 'You';
      return o.mode === 'coach' ? 'Coach Bot' : 'Computer';
    };
    const fill = (pos, c) => {
      $('#av-' + pos).innerHTML = pieceIcon(K, c);
      $('#av-' + pos).className = 'av';
      $('#av-' + pos).style.setProperty('--pf', c > 0 ? '#fff9ea' : '#3b3157');
      $('#av-' + pos).style.setProperty('--ps', c > 0 ? '#3a2f55' : '#0e0919');
      $('#av-' + pos).style.setProperty('--pd', c > 0 ? 'rgba(80,60,120,.17)' : 'rgba(255,255,255,.15)');
      $('#av-' + pos).style.setProperty('--ph', c > 0 ? '#fff' : 'rgba(255,255,255,.4)');
      $('#name-' + pos).textContent = nameOf(c) + (o.mode === 'pvp' ? '' : ' (' + (c === 1 ? 'White' : 'Black') + ')');
      const mine = c === 1 ? cap.byWhite : cap.byBlack;
      const adv = c === 1 ? cap.diff : -cap.diff;
      $('#caps-' + pos).innerHTML = mine.map(t => pieceIcon(t, -c)).join('') + (adv > 0 ? '<em>+' + adv + '</em>' : '');
      $('#bar-' + (pos === 'top' ? 'top' : 'bottom')).classList.toggle('active', !game.over && game.chess.turn === c);
    };
    fill('top', topc); fill('bottom', bottom);
    $('#clock-top').dataset.c = topc; $('#clock-bottom').dataset.c = bottom;
  }
  function renderClocks() {
    if (!game) return;
    const on = !!game.opts.clock;
    ['top', 'bottom'].forEach(pos => {
      const el = $('#clock-' + pos); el.hidden = !on;
      if (!on) return;
      const c = +el.dataset.c, ms = game.times[c === 1 ? 0 : 1];
      el.textContent = fmtTime(ms);
      el.classList.toggle('low', ms < 20000 && !game.over && game.chess.turn === c);
    });
  }
  function renderMoves() {
    const box = $('#moves');
    if (!game.hist.length) { box.innerHTML = '<span class="empty">Moves will appear here</span>'; return; }
    let html = '';
    game.hist.forEach((h, i) => {
      if (h.mover === 1) html += '<span class="no">' + (Math.floor(i / 2) + 1) + '.</span>';
      else if (i === 0) html += '<span class="no">1…</span>';
      html += '<span class="mv' + (i === game.hist.length - 1 ? ' cur' : '') + '">' + h.san + '</span>';
    });
    box.innerHTML = html;
    box.scrollLeft = box.scrollWidth; box.scrollTop = box.scrollHeight;
  }
  function renderStatus() {
    const el = $('#game-status');
    el.classList.remove('check');
    if (!game) return;
    if (game.over) { el.textContent = 'Game over'; return; }
    const ch = game.chess;
    if (game.thinking) { el.textContent = (game.opts.mode === 'coach' ? 'Coach Bot' : 'Computer') + ' is thinking…'; return; }
    if (ch.inCheck()) { el.classList.add('check'); el.textContent = 'Check!'; return; }
    if (game.vsComputer) el.textContent = 'Your move';
    else el.textContent = (ch.turn === 1 ? 'White' : 'Black') + ' to move';
  }
  function renderButtons() {
    if (!game) return;
    const can = !game.over && !game.thinking;
    $('#btn-undo').disabled = game.over || game.hist.length === 0 || (game.vsComputer && game.opts.color === -1 && game.hist.length <= 1);
    $('#btn-hint').disabled = !(can && game.humanTurn());
    $('#btn-resign').disabled = game.over;
  }
  function coachSay(html, kind, target) {
    const el = target || $('#game-coach-text');
    el.className = 'coach-text' + (kind ? ' ' + kind : '');
    el.innerHTML = html;
    el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
  }

  function openPause() {
    if (!game || game.over) return;
    game.pause();
    modal({
      title: 'Paused', dismiss: true, onDismiss: () => game && game.resume(),
      buttons: [
        { label: 'Resume', cls: 'primary', action: () => game.resume() },
        { label: 'Restart', cls: 'ghost', action: () => confirmBox('Restart game?', 'The current game will be lost.', 'Restart', () => { const o = Object.assign({}, game.opts); rematch(o); }, true) },
        { label: 'Settings', cls: 'ghost', action: () => go('settings') },
        { label: 'Quit to menu', cls: 'ghost', action: () => quitToMenu() },
      ],
    });
  }
  function rematch(o) {
    if (o.mode !== 'pvp' && o.colorChoice === 'random') o.color = Math.random() < .5 ? 1 : -1;
    newGame(o);
  }
  function quitToMenu() {
    if (game) {
      if (!game.over && game.hist.length) S.saveGame(game.serialize()); else S.clearGame();
      game.destroy(); game = null;
    }
    $('#screen-result').classList.remove('active');
    document.body.classList.remove('view-only');
    reset('menu');
  }

  function bindGame() {
    $('#btn-pause').addEventListener('click', openPause);
    $('#btn-flip').addEventListener('click', () => { gboard.setFlipped(!gboard.flipped); renderBars(); });
    $('#btn-undo').addEventListener('click', () => { if (game && game.undo() === false) Sound.play('error'); });
    $('#btn-hint').addEventListener('click', () => {
      if (!game || game.over || game.thinking || !game.humanTurn()) return;
      toast('Thinking…', 900);
      game.hint(res => {
        if (!res || !game || game.over) return;
        gboard.setHint(res.from, res.to);
        if (game.opts.mode === 'coach') coachSay(res.reason, 'good'); else toast('Hint: ' + res.san, 3000);
        Sound.play('good');
      });
    });
    $('#btn-resign').addEventListener('click', () => {
      if (!game || game.over) return;
      const who = game.vsComputer ? 'You' : (game.chess.turn === 1 ? 'White' : 'Black');
      confirmBox('Resign?', who + (who === 'You' ? ' will lose this game.' : ' will resign and lose this game.'), 'Resign', () => game.resign(), true);
    });
    $('#res-again').addEventListener('click', () => { const o = Object.assign({}, game.opts); rematch(o); });
    $('#res-menu').addEventListener('click', quitToMenu);
    $('#res-view').addEventListener('click', () => {
      $('#screen-result').classList.remove('active');
      viewOnly = true;
      const bar = $('#viewbar');
      bar.hidden = false; document.body.classList.add('view-only');
    });
    // floating bar while viewing a finished board
    const vb = document.createElement('div');
    vb.className = 'viewbar'; vb.id = 'viewbar'; vb.hidden = false;
    vb.innerHTML = '<button class="btn primary" id="vb-result">Back to result</button>';
    document.body.appendChild(vb);
    $('#vb-result').addEventListener('click', () => { document.body.classList.remove('view-only'); $('#screen-result').classList.add('active'); });
  }

  function showResult(res, outcome, stats) {
    if (!game) return;
    const o = game.opts, w = res.winner;
    let title, sub, kind = 'win', emblem = pieceIcon(K, 1);
    const side = c => (c === 1 ? 'White' : 'Black');
    if (!w) {
      kind = 'draw'; title = 'Draw';
      sub = { stalemate: 'Stalemate: no legal moves, but the king is not in check.', repetition: 'The same position appeared three times.', fifty: 'Fifty moves without a capture or pawn move.', insufficient: 'Not enough pieces left to checkmate.', agreed: 'The players agreed to a draw.' }[res.type] || 'The game is drawn.';
      emblem = pieceIcon(K, 1) + pieceIcon(K, -1);
    } else if (game.vsComputer) {
      if (outcome === 'win') { title = res.type === 'checkmate' ? 'Checkmate! You won' : 'You won!'; sub = { checkmate: 'You trapped the enemy king. Well played!', resign: 'Your opponent resigned.', timeout: 'Your opponent ran out of time.' }[res.type]; }
      else { kind = 'loss'; title = res.type === 'checkmate' ? 'Checkmate' : 'You lost'; sub = { checkmate: 'Your king was trapped. Try again, you can do it!', resign: 'You resigned this game.', timeout: 'You ran out of time.' }[res.type]; emblem = pieceIcon(K, -1); }
    } else {
      title = side(w) + ' wins!';
      sub = { checkmate: 'Checkmate, the king has no escape.', resign: side(-w) + ' resigned.', timeout: side(-w) + ' ran out of time.' }[res.type];
      emblem = pieceIcon(K, w);
    }
    const em = $('#res-emblem');
    em.className = 'result-emblem ' + kind; em.innerHTML = emblem;
    $('#res-title').textContent = title; $('#res-sub').textContent = sub || '';
    $('#res-moves').textContent = Math.ceil(game.hist.length / 2);
    $('#res-time').textContent = fmtDur(game.elapsed / 1000);
    $('#res-streak').textContent = game.vsComputer ? stats.streak : '–';
    $('#screen-result').classList.add('active');
  }

  // ---------------------------------------------------------------------
  // lessons
  // ---------------------------------------------------------------------
  let L = null; // lesson runner state

  function renderLessons() {
    const lp = S.learn();
    const done = LESSONS.filter(l => lp.done[l.id]).length;
    $('#learn-bar').style.width = Math.round(done / LESSONS.length * 100) + '%';
    $('#learn-progress').textContent = done + ' of ' + LESSONS.length + ' lessons completed';
    let nextIdx = LESSONS.findIndex(l => !lp.done[l.id]);
    const list = $('#lesson-list');
    list.innerHTML = '';
    LESSONS.forEach((l, i) => {
      const b = document.createElement('button');
      b.className = 'lesson' + (lp.done[l.id] ? ' done' : '') + (i === nextIdx ? ' next' : '');
      b.style.animationDelay = (i * 35) + 'ms';
      b.innerHTML = '<span class="num"><svg viewBox="0 0 45 45"><use href="#pc-' + PIECE_ICON[l.icon] + '"/></svg><em>' + (i + 1) + '</em></span><span><b>' + l.title + '</b><span class="d">' + l.blurb + '</span></span><span class="tick"></span>';
      b.addEventListener('click', () => openLesson(i));
      list.appendChild(b);
    });
  }

  function openLesson(idx) {
    L = { idx, step: 0, chess: null, done: false, remaining: [] };
    go('lesson');
    $('#lesson-title').textContent = LESSONS[idx].title;
    loadStep(0);
  }
  function leaveLesson() { L = null; }

  function lessonSay(text, kind) {
    const el = $('#lesson-text');
    el.className = 'coach-text' + (kind ? ' ' + kind : '');
    el.innerHTML = md(text);
    el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
  }

  function loadStep(i) {
    const lesson = LESSONS[L.idx], st = lesson.steps[i];
    L.step = i; L.done = false;
    L.chess = new RC.Chess(st.fen);
    L.remaining = st.type === 'collect' ? st.targets.map(RC.sqFrom) : [];
    lboard.clearOverlays();
    lboard.setFlipped(false);
    lboard.setPosition(L.chess.board);
    if (st.type === 'tap') lboard.setGlow(st.targets.map(RC.sqFrom));
    if (st.type === 'collect') lboard.setStars(L.remaining);
    if (st.marks) lboard.setMarks(st.marks.map(RC.sqFrom));
    if (st.type === 'info') { const ch = L.chess; if (ch.inCheck()) lboard.setCheck(kingSq(ch, ch.turn)); }
    lessonSay(st.text);
    $('#lesson-count').textContent = (i + 1) + ' / ' + lesson.steps.length;
    $('#lesson-dots').innerHTML = lesson.steps.map((_, k) => '<i class="' + (k < i ? 'done' : k === i ? 'cur' : '') + '"></i>').join('');
    const isInfo = st.type === 'info';
    $('#lesson-next').disabled = !isInfo;
    $('#lesson-next').textContent = i === lesson.steps.length - 1 ? 'Finish' : 'Next';
    $('#lesson-hint').style.visibility = isInfo ? 'hidden' : 'visible';
    $('#lesson-reset').style.visibility = isInfo ? 'hidden' : 'visible';
    if (isInfo) L.done = true;
  }

  function lessonTargets(s) {
    if (!L || L.done) return null;
    const st = LESSONS[L.idx].steps[L.step];
    if (st.type === 'info' || st.type === 'tap') return null;
    const p = L.chess.board[s];
    if (p * L.chess.turn <= 0) return null;
    if (st.from && !st.from.map(RC.sqFrom).includes(s)) {
      lboard.shake(s); Sound.play('error');
      lessonSay('Not that piece. ' + (st.from.length === 1 ? 'Try the piece on **' + st.from[0] + '**.' : 'Try the piece on **' + st.from.join('** or **') + '**.'), 'bad');
      return null;
    }
    const ms = L.chess.movesFrom(s);
    if (!ms.length) { lboard.shake(s); Sound.play('error'); return null; }
    return Array.from(new Set(ms.map(m => m.to)));
  }
  function lessonTap(s, hadSel) {
    if (!L || L.done) return;
    const st = LESSONS[L.idx].steps[L.step];
    if (st.type !== 'tap') {
      if (hadSel && st.type !== 'info') {
        Sound.play('error'); lboard.flashSquare(s);
        lessonSay(st.illegal || 'That piece can’t move there. Tap it again to see where it can go.', 'bad');
      }
      return;
    }
    if (st.targets.map(RC.sqFrom).includes(s)) { lboard.flashSquare(s); lessonSuccess(st); }
    else { lboard.shake(s); Sound.play('error'); lessonSay('That is **' + RC.sqName(s) + '**. Look for the glowing square, **' + st.targets[0] + '**.', 'bad'); }
  }
  function lessonMove(from, to) {
    if (!L || L.done) return;
    const st = LESSONS[L.idx].steps[L.step];
    const cands = L.chess.moves().filter(m => m.from === from && m.to === to);
    if (!cands.length) return;
    let ok = true, msg = '';
    if (st.type === 'reach') {
      ok = st.targets.map(RC.sqFrom).includes(to) && (!st.from || st.from.map(RC.sqFrom).includes(from));
      msg = 'Legal move, but not the goal. ' + (st.targets.length === 1 ? 'Head for the glowing square **' + st.targets[0] + '**.' : 'Follow the instructions above.');
    } else if (st.type === 'collect') {
      ok = L.remaining.includes(to);
      msg = 'Land on a star ★ to collect it!';
    }
    if (!ok) { Sound.play('error'); lboard.shake(from); lessonSay(msg, 'bad'); return; }
    const run = promo => {
      const m = promo ? L.chess.findMove(from, to, promo) : cands[0];
      L.chess.makeMove(m);
      lboard.animateMove(m); lboard.setLast(m);
      Sound.play(m.castle ? 'castle' : m.promo ? 'promote' : m.cap ? 'capture' : 'move'); Sound.vibrate(12);
      if (st.type === 'collect') {
        L.remaining = L.remaining.filter(x => x !== to);
        lboard.setStars(L.remaining);
        L.chess.turn = 1; L.chess.ep = -1;
        if (L.remaining.length) { Sound.play('good'); lessonSay('Nice! **' + L.remaining.length + '** star' + (L.remaining.length > 1 ? 's' : '') + ' left.', 'good'); }
        else lessonSuccess(st);
      } else if (st.type === 'mate') {
        if (L.chess.inCheck() && L.chess.moves().length === 0) { lboard.setCheck(kingSq(L.chess, L.chess.turn)); lessonSuccess(st); }
        else {
          lessonSay(st.bad || 'Not checkmate. Try again!', 'bad'); Sound.play('error'); L.done = true;
          setTimeout(() => { if (L && L.chess) { L.chess.undoMove(); lboard.setPosition(L.chess.board); lboard.setLast(null); L.done = false; } }, 900);
        }
      } else lessonSuccess(st);
    };
    if (cands[0].promo) askPromotion(1, run); else run();
  }
  function lessonSuccess(st) {
    L.done = true;
    lboard.setGlow([]); lboard.setHint(-1, -1);
    lessonSay(st.ok || 'Well done!', 'good');
    Sound.play('good'); Sound.vibrate([20, 30, 20]);
    $('#lesson-next').disabled = false;
  }
  function lessonHint() {
    if (!L || L.done) return;
    const st = LESSONS[L.idx].steps[L.step];
    if (st.type === 'tap') { lboard.setGlow(st.targets.map(RC.sqFrom)); return; }
    if (st.type === 'collect') { lboard.setStars(L.remaining); lessonSay('Move your piece onto one of the **stars**. Tap the piece to see where it can go.'); return; }
    if (st.type === 'mate') { lessonSay(st.hint || 'Look for a check that leaves the king no escape.'); return; }
    if (st.type === 'any') { lessonSay('Tap your king and choose a safe square.'); return; }
    const tg = st.targets.map(RC.sqFrom);
    lboard.setHint(st.from && st.from.length === 1 ? RC.sqFrom(st.from[0]) : -1, tg[0]);
    if (st.from && st.from.length === 1) lboard.setHint(RC.sqFrom(st.from[0]), tg[0]);
    else lboard.setGlow(tg);
    if (st.hint) lessonSay(st.hint); else lessonSay(st.from ? 'Move the piece on **' + st.from[0] + '** to **' + st.targets[0] + '**.' : 'Move to a glowing square, like **' + st.targets[0] + '**.');
  }
  function lessonNext() {
    const lesson = LESSONS[L.idx];
    if (L.step < lesson.steps.length - 1) { loadStep(L.step + 1); return; }
    const lp = S.learn(); lp.done[lesson.id] = true; S.saveLearn(lp);
    Sound.play('win');
    const nextIdx = L.idx + 1;
    const all = LESSONS.every(l => lp.done[l.id]);
    const btns = [];
    if (nextIdx < LESSONS.length) btns.push({ label: 'Next lesson: ' + LESSONS[nextIdx].title, cls: 'primary', action: () => { const i = nextIdx; back(); openLesson(i); } });
    else btns.push({ label: 'Practice game with the Coach', cls: 'primary', action: () => { back(); startCoach(); } });
    btns.push({ label: 'Back to lessons', cls: 'ghost', action: () => back() });
    modal({ title: all ? 'All lessons complete!' : 'Lesson complete!', text: all ? 'You now know how to play chess. Time to practise against the coach!' : 'Great job finishing “' + lesson.title + '”.', buttons: btns, dismiss: false });
  }
  function startCoach() {
    newGame({ mode: 'coach', color: 1, colorChoice: 'white', level: 'easy', clock: 0, hints: true, flip: false });
  }
  function bindLesson() {
    $('#lesson-next').addEventListener('click', () => { if (L) lessonNext(); });
    $('#lesson-hint').addEventListener('click', lessonHint);
    $('#lesson-reset').addEventListener('click', () => { if (L) loadStep(L.step); });
    $('#btn-coach-game').addEventListener('click', startCoach);
  }

  // ---------------------------------------------------------------------
  // how to play + stats + about
  // ---------------------------------------------------------------------
  function miniBoard(pieces, dots, rings) {
    let h = '<div class="mini">';
    for (let s = 0; s < 64; s++) {
      const r = s >> 3, f = s & 7, p = pieces[s];
      h += '<i class="' + (((r + f) & 1) ? 'd' : 'l') + (dots.includes(s) ? ' t' : '') + (rings && rings.includes(s) ? ' x' : '') + '">' + (p ? pieceIcon(Math.abs(p), p) : '') + '</i>';
    }
    return h + '</div>';
  }
  function renderHowto() {
    const el = $('#howto-body');
    if (el.dataset.built) return;
    el.dataset.built = '1';
    const start = new RC.Chess();
    const info = [
      [P, 'e2', 'Pawn', '1', 'Moves forward one square (two from its start square). Captures diagonally. Reaching the far end promotes it.', [RC.sqFrom('e3'), RC.sqFrom('e4')], [RC.sqFrom('d3'), RC.sqFrom('f3')], ['d3', 'f3']],
      [N, 'd4', 'Knight', '3', 'Jumps in an L-shape: two squares, then one sideways. The only piece that can jump over others.'],
      [B, 'c3', 'Bishop', '3', 'Slides any distance diagonally and stays on its colour for the whole game.'],
      [R, 'd4', 'Rook', '5', 'Slides any distance in a straight line: forwards, backwards or sideways.'],
      [Q, 'd4', 'Queen', '9', 'The strongest piece: slides like a rook and a bishop together.'],
      [K, 'e4', 'King', '∞', 'Moves one square in any direction, but never onto an attacked square. Lose him and the game is lost.'],
    ];
    let cards = '';
    info.forEach(it => {
      const [t, sqn, name, val, desc, forceT, , rings] = it;
      const ch = new RC.Chess(); ch.load('8/8/8/8/8/8/8/8 w - - 0 1');
      ch.board[RC.sqFrom(sqn)] = t;
      const tg = forceT || Array.from(new Set(ch.movesFrom(RC.sqFrom(sqn)).map(m => m.to)));
      const pieces = {}; pieces[RC.sqFrom(sqn)] = t;
      cards += '<div class="pcard">' + miniBoard(pieces, tg, rings ? rings.map(RC.sqFrom) : null) + '<div class="txt"><b>' + name + ' <em>worth ' + val + '</em></b><p>' + desc + '</p></div></div>';
    });
    const sp = {}; start.board.forEach((p, i) => { if (p) sp[i] = p; });
    el.innerHTML = '<div class="guide">' +
      '<div class="panel"><h3>The goal</h3><p>Trap the enemy king so it cannot escape. That is <b>checkmate</b>. White moves first, then you take turns, one move each.</p></div>' +
      '<h3 class="sec">Starting position</h3><div class="pcard" style="flex-direction:column;align-items:stretch"><div class="mini" style="width:min(100%,300px);height:auto;aspect-ratio:1;margin:0 auto">' + miniBoard(sp, []).replace('<div class="mini">', '').replace(/<\/div>$/, '') + '</div><p style="font-size:14px;color:var(--muted);margin-top:10px">Each side has 8 pawns, 2 rooks, 2 knights, 2 bishops, a queen and a king. The queen stands on her own colour: white queen on a light square, black queen on a dark square.</p></div>' +
      '<h3 class="sec">How the pieces move</h3>' + cards +
      '<h3 class="sec">Special moves</h3><div class="panel"><p><b>Castling</b>: the king moves two squares toward a rook and the rook jumps over him. Only if neither has moved, no pieces are between them, and the king is not in, moving through, or landing in check.</p><p><b>En passant</b>: if an enemy pawn jumps two squares and lands beside your pawn, you may capture it as if it had moved one square, but only on your very next move.</p><p><b>Promotion</b>: a pawn reaching the last rank becomes a queen, rook, bishop or knight.</p></div>' +
      '<h3 class="sec">Check, checkmate and draws</h3><div class="panel"><p><b>Check</b>: your king is attacked. You must move out of it, block it, or capture the attacker.</p><p><b>Checkmate</b>: check with no escape. The game ends.</p><p><b>Draws</b>: stalemate (no legal move but not in check), the same position three times, fifty moves with no capture or pawn move, or too few pieces to mate.</p></div>' +
      '<h3 class="sec">Beginner tips</h3><div class="panel"><ul class="ticks"><li>Fight for the centre squares e4, d4, e5, d5.</li><li>Bring out knights and bishops early.</li><li>Castle to keep your king safe.</li><li>Before every move, check what your opponent threatens.</li><li>Don’t trade a bigger piece for a smaller one.</li></ul></div>' +
      '<button class="cta" id="howto-learn">Start the interactive lessons</button></div>';
    $('#howto-learn').addEventListener('click', () => go('learn'));
  }

  function renderStats() {
    const s = S.stats(), lp = S.learn();
    const rate = s.played ? Math.round(s.won / s.played * 100) : 0;
    const lessonsDone = LESSONS.filter(l => lp.done[l.id]).length;
    let h = '<div class="tiles">' +
      '<div class="tile hl"><b>' + s.played + '</b><span>Games vs computer</span></div>' +
      '<div class="tile"><b>' + rate + '%</b><span>Win rate</span></div>' +
      '<div class="tile"><b>' + s.won + ' – ' + s.drawn + ' – ' + s.lost + '</b><span>Won – Drawn – Lost</span></div>' +
      '<div class="tile"><b>' + s.best + '</b><span>Best win streak</span></div>' +
      '<div class="tile"><b>' + s.mates + '</b><span>Checkmates delivered</span></div>' +
      '<div class="tile"><b>' + (s.fastestWin || '–') + '</b><span>Fastest win (moves)</span></div>' +
      '<div class="tile"><b>' + s.pvp + '</b><span>Two-player games</span></div>' +
      '<div class="tile"><b>' + lessonsDone + '/' + LESSONS.length + '</b><span>Lessons completed</span></div>' +
      '<div class="tile"><b>' + s.moves + '</b><span>Total moves played</span></div>' +
      '<div class="tile"><b>' + fmtDur(s.seconds) + '</b><span>Time played</span></div></div>';
    h += '<div class="panel bars"><h3>Results by difficulty</h3>';
    ['easy', 'medium', 'hard'].forEach(k => {
      const d = s.byLevel[k], tot = d.w + d.d + d.l;
      h += '<div class="brow"><b>' + LEVEL_NAME[k] + '</b><div class="bar">' + (tot ? '<i class="w" style="width:' + d.w / tot * 100 + '%"></i><i class="d" style="width:' + d.d / tot * 100 + '%"></i><i class="l" style="width:' + d.l / tot * 100 + '%"></i>' : '') + '</div><small>' + d.w + 'W ' + d.d + 'D ' + d.l + 'L</small></div>';
    });
    h += '<div class="legend"><span><i style="background:#3ecf7a"></i>Won</span><span><i style="background:#f5c451"></i>Drawn</span><span><i style="background:#ef5350"></i>Lost</span></div></div>';
    $('#stats-body').innerHTML = h;
  }

  // ---------------------------------------------------------------------
  // install prompt
  // ---------------------------------------------------------------------
  function bindInstall() {
    g.addEventListener('beforeinstallprompt', e => {
      e.preventDefault(); installPrompt = e;
      $('#btn-install').hidden = false; $('#btn-install2').hidden = false;
    });
    g.addEventListener('appinstalled', () => { installPrompt = null; $('#btn-install').hidden = true; $('#btn-install2').hidden = true; toast('Royal Chess installed!'); });
    const run = async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      try { await installPrompt.userChoice; } catch (e) { }
      installPrompt = null; $('#btn-install').hidden = true; $('#btn-install2').hidden = true;
    };
    $('#btn-install').addEventListener('click', run);
    $('#btn-install2').addEventListener('click', run);
  }

  // ---------------------------------------------------------------------
  // init
  // ---------------------------------------------------------------------
  UI.init = function () {
    applySettings();
    gboard = new RC.BoardView($('#game-board'), { getTargets: gameTargets, onMove: gameMove, onSelect: () => Sound.play('select') });
    lboard = new RC.BoardView($('#lesson-board'), { getTargets: lessonTargets, onMove: lessonMove, onTap: lessonTap, onSelect: () => Sound.play('select') });
    bindSettings(); bindSetup(); bindGame(); bindLesson(); bindInstall();

    // generic navigation
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-go]');
      if (t) { go(t.dataset.go); return; }
      if (e.target.closest('[data-back]')) back();
    });
    $('#btn-continue').addEventListener('click', continueGame);

    // sounds on buttons + audio unlock
    const unlock = () => Sound.unlock();
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
    document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('.board')) Sound.play('ui'); }, true);

    // keyboard
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (modalOpen) { if (modalOpen.dismiss) { closeModal(); modalOpen.onDismiss && modalOpen.onDismiss(); } return; }
        if (top() === 'game') openPause(); else if (top() !== 'menu' && top() !== 'splash') back();
      } else if (top() === 'game' && !modalOpen) {
        if (e.key === 'u' || e.key === 'U') $('#btn-undo').click();
        else if (e.key === 'h' || e.key === 'H') $('#btn-hint').click();
        else if (e.key === 'f' || e.key === 'F') $('#btn-flip').click();
      }
    });

    // keep the clock honest and the game safe when the app is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game && !game.over) {
        if (game.hist.length) S.saveGame(game.serialize());
        if (top() === 'game' && !modalOpen && game.opts.clock) openPause();
      }
    });
    g.addEventListener('pagehide', () => { if (game && !game.over && game.hist.length) S.saveGame(game.serialize()); });

    // splash -> menu
    const leaveSplash = () => { if (top() === 'splash') reset('menu'); };
    setTimeout(leaveSplash, 2000);
    $('#screen-splash').addEventListener('click', leaveSplash);
  };

  UI.debug = () => ({ game, settings, stack: stack.slice() });
})(typeof globalThis !== 'undefined' ? globalThis : this);
