/* Royal Chess - persistent storage (settings, stats, saved game, lesson progress) */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});
  const PRE = 'royalchess.';
  const mem = {};
  let ls = null;
  try { ls = g.localStorage; ls.setItem(PRE + 't', '1'); ls.removeItem(PRE + 't'); } catch (e) { ls = null; }

  function get(k, d) {
    try {
      const raw = ls ? ls.getItem(PRE + k) : mem[k];
      if (raw == null) return d;
      return JSON.parse(raw);
    } catch (e) { return d; }
  }
  function set(k, v) {
    const s = JSON.stringify(v);
    mem[k] = s;
    try { if (ls) ls.setItem(PRE + k, s); } catch (e) { /* quota / private mode */ }
  }
  function remove(k) { delete mem[k]; try { if (ls) ls.removeItem(PRE + k); } catch (e) { } }

  const DEF_SETTINGS = {
    mode: 'system', theme: 'royal',
    sfx: true, sfxVol: 0.8, music: true, musicVol: 0.35, vibrate: true,
    showMoves: true, showLast: true, coords: true, autoQueen: false, reduceMotion: false,
  };
  const DEF_SETUP = { mode: 'ai', color: 'white', level: 'medium', clock: 0, hints: true, flip: false };
  const emptyDiff = () => ({ w: 0, l: 0, d: 0 });
  const DEF_STATS = {
    played: 0, won: 0, lost: 0, drawn: 0, streak: 0, best: 0,
    byLevel: { easy: emptyDiff(), medium: emptyDiff(), hard: emptyDiff() },
    pvp: 0, coach: 0, moves: 0, mates: 0, seconds: 0, fastestWin: 0,
  };

  const Store = (RC.Store = {
    get, set, remove,
    settings() { return Object.assign({}, DEF_SETTINGS, get('settings', {})); },
    saveSettings(s) { set('settings', s); },
    setup() { return Object.assign({}, DEF_SETUP, get('setup', {})); },
    saveSetup(s) { set('setup', s); },
    stats() {
      const s = Object.assign({}, DEF_STATS, get('stats', {}));
      s.byLevel = Object.assign({ easy: emptyDiff(), medium: emptyDiff(), hard: emptyDiff() }, s.byLevel || {});
      return s;
    },
    resetStats() { remove('stats'); },
    savedGame() { return get('game', null); },
    saveGame(d) { set('game', d); },
    clearGame() { remove('game'); },
    learn() { return Object.assign({ done: {}, coachGames: 0 }, get('learn', {})); },
    saveLearn(l) { set('learn', l); },
    resetAll() { ['settings', 'setup', 'stats', 'game', 'learn'].forEach(remove); },

    /** rec: {mode, level, outcome:'win'|'loss'|'draw', plies, mate, seconds} */
    recordResult(rec) {
      const s = Store.stats();
      s.moves += Math.ceil((rec.plies || 0) / 2);
      s.seconds += Math.round(rec.seconds || 0);
      if (rec.mode === 'pvp') {
        s.pvp++;
      } else {
        if (rec.mode === 'coach') s.coach++;
        s.played++;
        const bl = s.byLevel[rec.level] || (s.byLevel[rec.level] = emptyDiff());
        if (rec.outcome === 'win') {
          s.won++; bl.w++; s.streak++; if (s.streak > s.best) s.best = s.streak;
          const mv = Math.ceil((rec.plies || 0) / 2);
          if (mv && (!s.fastestWin || mv < s.fastestWin)) s.fastestWin = mv;
          if (rec.mate) s.mates++;
        } else if (rec.outcome === 'loss') { s.lost++; bl.l++; s.streak = 0; }
        else { s.drawn++; bl.d++; }
      }
      set('stats', s);
      return s;
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
