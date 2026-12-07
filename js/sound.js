/* Royal Chess - synthesised sound effects + generative background music (Web Audio, no files) */
(function (g) {
  'use strict';
  const RC = (g.RC = g.RC || {});
  let ctx = null, master = null, sfxGain = null, musicGain = null, noiseBuf = null;
  let cfg = { sfx: true, sfxVol: 0.8, music: true, musicVol: 0.35, vibrate: true };
  let musicOn = false, timer = null, nextTime = 0, step = 0, unlocked = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.connect(master);
      musicGain = ctx.createGain(); musicGain.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      applyVolumes();
    } catch (e) { ctx = null; }
    return ctx;
  }
  function applyVolumes() {
    if (!ctx) return;
    sfxGain.gain.value = cfg.sfx ? cfg.sfxVol : 0;
    musicGain.gain.value = cfg.music ? cfg.musicVol * 0.5 : 0;
  }

  // ---- building blocks -------------------------------------------------
  function tone(freq, t0, dur, type, vol, dest, glideTo) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    a.gain.setValueAtTime(0.0001, t0);
    a.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.01, dur / 4));
    a.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(a); a.connect(dest || sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, freq, q, vol, type) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const a = ctx.createGain();
    a.gain.setValueAtTime(vol, t0);
    a.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(a); a.connect(sfxGain);
    s.start(t0, Math.random() * 0.2); s.stop(t0 + dur + 0.02);
  }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  function thump(t, strength) {
    tone(170 * (0.9 + strength * 0.1), t, 0.11, 'sine', 0.55 * strength, sfxGain, 70);
    noise(t, 0.05 + 0.03 * strength, 1700, 1.2, 0.35 * strength);
  }

  const SFX = {
    move() { const t = ctx.currentTime; thump(t, 0.9); },
    capture() { const t = ctx.currentTime; thump(t, 1.2); thump(t + 0.07, 0.8); noise(t, 0.16, 900, 0.8, 0.22); },
    castle() { const t = ctx.currentTime; thump(t, 0.9); thump(t + 0.11, 0.8); },
    check() { const t = ctx.currentTime; thump(t, 0.8); tone(hz(81), t + 0.08, 0.16, 'triangle', 0.22); tone(hz(86), t + 0.2, 0.26, 'triangle', 0.22); },
    promote() { const t = ctx.currentTime; [72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * 0.07, 0.3, 'triangle', 0.25)); },
    select() { const t = ctx.currentTime; tone(1000, t, 0.04, 'sine', 0.12); },
    ui() { const t = ctx.currentTime; tone(620, t, 0.05, 'sine', 0.15); tone(930, t + 0.03, 0.06, 'sine', 0.1); },
    error() { const t = ctx.currentTime; tone(150, t, 0.16, 'square', 0.12, sfxGain, 110); },
    good() { const t = ctx.currentTime; tone(hz(76), t, 0.14, 'triangle', 0.22); tone(hz(83), t + 0.09, 0.28, 'triangle', 0.22); },
    win() { const t = ctx.currentTime; [67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * 0.12, 0.6, 'triangle', 0.26)); tone(hz(60), t, 1.1, 'sine', 0.2); },
    lose() { const t = ctx.currentTime; [69, 65, 62, 57].forEach((n, i) => tone(hz(n), t + i * 0.2, 0.7, 'sine', 0.26)); },
    draw() { const t = ctx.currentTime; tone(hz(67), t, 0.5, 'triangle', 0.22); tone(hz(64), t + 0.25, 0.7, 'triangle', 0.22); },
    start() { const t = ctx.currentTime; tone(hz(60), t, 0.5, 'sine', 0.2); tone(hz(67), t + 0.1, 0.6, 'sine', 0.2); tone(hz(72), t + 0.2, 0.9, 'triangle', 0.2); },
  };

  // ---- generative music: slow arpeggios over a looping progression --------
  const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
  const PENTA = [69, 72, 74, 76, 79, 81];
  const BPM = 74, EIGHTH = 60 / BPM / 2;

  function musicNote(t, midi, dur, vol, type) {
    const o = ctx.createOscillator(), a = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type || 'triangle'; o.frequency.value = hz(midi);
    f.type = 'lowpass'; f.frequency.value = 2400;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(a); a.connect(musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function scheduleMusic() {
    if (!ctx || !musicOn) return;
    while (nextTime < ctx.currentTime + 0.6) {
      const bar = Math.floor(step / 8) % PROG.length, i = step % 8, ch = PROG[bar];
      if (i === 0) {
        ch.forEach((n, k) => musicNote(nextTime, n - 12 + (k === 0 ? -12 : 0), EIGHTH * 8, 0.1, 'sine'));
      }
      const pat = [0, 1, 2, 1, 2, 1, 0, 1];
      musicNote(nextTime, ch[pat[i]] + 12, EIGHTH * 2.2, 0.075, 'triangle');
      if ((i === 2 || i === 6) && Math.random() < 0.55) {
        musicNote(nextTime + EIGHTH * 0.5, PENTA[Math.floor(Math.random() * PENTA.length)], EIGHTH * 3, 0.06, 'sine');
      }
      nextTime += EIGHTH; step++;
    }
  }

  const Sound = (RC.Sound = {
    configure(c) {
      cfg = Object.assign(cfg, c);
      applyVolumes();
      if (cfg.music && unlocked) Sound.startMusic(); else Sound.stopMusic();
    },
    /** Must be called from a user gesture at least once. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (!unlocked) { unlocked = true; if (cfg.music) Sound.startMusic(); }
    },
    play(name) {
      if (!cfg.sfx || !ensure() || ctx.state !== 'running' || !SFX[name]) return;
      try { SFX[name](); } catch (e) { }
    },
    startMusic() {
      if (!cfg.music || !ensure() || musicOn) return;
      musicOn = true; nextTime = ctx.currentTime + 0.1; step = 0;
      timer = setInterval(scheduleMusic, 150);
      scheduleMusic();
    },
    stopMusic() { musicOn = false; if (timer) { clearInterval(timer); timer = null; } },
    vibrate(p) { if (cfg.vibrate && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { } } },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && unlocked && ctx.state === 'suspended') ctx.resume(); },
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { document.hidden ? Sound.suspend() : Sound.resume(); });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
