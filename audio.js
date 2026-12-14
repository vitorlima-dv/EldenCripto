// Web Audio API synthesizer for EldenCripto (4 procedural tracks + SFX)
const EldenAudio = (() => {
  let AC = null;
  let musOn = false;
  let trackIdx = 0;
  let mi = null;
  let stp = 0;

  const TRACKS = [
    {
      name: '1: Cripta dos Servidores',
      tempo: 270,
      mel: [
        440, 0, 440, 493.9, 523.3, 0, 440, 392,
        349.2, 0, 392, 440, 392, 0, 349.2, 329.6,
        293.7, 0, 329.6, 349.2, 392, 0, 440, 0,
        523.3, 493.9, 440, 392, 349.2, 329.6, 293.7, 0
      ],
      bass: 146.8,
      style: 'medieval'
    },
    {
      name: '2: Runas de Neon',
      tempo: 210,
      mel: [
        220, 261.6, 329.6, 440, 392, 329.6, 261.6, 220,
        196, 246.9, 293.7, 392, 349.2, 293.7, 246.9, 196,
        174.6, 220, 261.6, 349.2, 329.6, 261.6, 220, 174.6,
        164.8, 196, 246.9, 329.6, 293.7, 246.9, 196, 164.8
      ],
      bass: 110,
      style: 'synth'
    },
    {
      name: '3: Relógio do Arquiteto',
      tempo: 310,
      mel: [
        523.3, 0, 659.3, 587.3, 523.3, 0, 493.9, 0,
        440, 0, 523.3, 493.9, 440, 0, 392, 0,
        349.2, 440, 523.3, 0, 587.3, 523.3, 493.9, 440,
        392, 0, 493.9, 587.3, 659.3, 0, 523.3, 0
      ],
      bass: 130.8,
      style: 'mystery'
    },
    {
      name: '4: Fuga no Heliporto',
      tempo: 175,
      mel: [
        329.6, 329.6, 0, 392, 440, 0, 392, 329.6,
        293.7, 293.7, 0, 349.2, 392, 0, 349.2, 293.7,
        261.6, 293.7, 329.6, 392, 440, 493.9, 523.3, 0,
        493.9, 440, 392, 349.2, 329.6, 293.7, 261.6, 0
      ],
      bass: 164.8,
      style: 'chase'
    }
  ];

  function ctx() {
    try {
      if (!AC) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (C) AC = new C();
      }
      if (AC && AC.state === 'suspended' && typeof AC.resume === 'function') {
        AC.resume().catch(() => {});
      }
      return AC;
    } catch (_) {
      return null;
    }
  }

  function safeRun(fn) {
    if (!ctx()) return;
    try {
      fn();
    } catch (_) {}
  }

  function tone(f, d, type, v, delay) {
    safeRun(() => {
      const T = AC.currentTime + (delay || 0);
      const o = AC.createOscillator();
      const g = AC.createGain();
      o.type = type || 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(v || 0.05, T);
      g.gain.exponentialRampToValueAtTime(0.001, T + d);
      o.connect(g);
      g.connect(AC.destination);
      o.start(T);
      o.stop(T + d);
    });
  }

  function pluck(f, d, v) {
    safeRun(() => {
      const T = AC.currentTime;
      const o = AC.createOscillator();
      const q = AC.createOscillator();
      const g = AC.createGain();
      const fl = AC.createBiquadFilter();
      o.type = 'triangle';
      q.type = 'sawtooth';
      o.frequency.value = f;
      q.frequency.value = f * 1.004;
      fl.type = 'lowpass';
      fl.frequency.setValueAtTime(2600, T);
      fl.frequency.exponentialRampToValueAtTime(500, T + d);
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.001, T + d);
      o.connect(fl);
      q.connect(fl);
      fl.connect(g);
      g.connect(AC.destination);
      o.start(T);
      q.start(T);
      o.stop(T + d);
      q.stop(T + d);
    });
  }

  function flute(f, d, v) {
    safeRun(() => {
      const T = AC.currentTime;
      const o = AC.createOscillator();
      const l = AC.createOscillator();
      const lg = AC.createGain();
      const g = AC.createGain();
      o.type = 'sine';
      o.frequency.value = f * 2;
      l.frequency.value = 5.5;
      lg.gain.value = f * 0.02;
      l.connect(lg);
      lg.connect(o.frequency);
      g.gain.setValueAtTime(0.001, T);
      g.gain.linearRampToValueAtTime(v, T + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, T + d);
      o.connect(g);
      g.connect(AC.destination);
      o.start(T);
      l.start(T);
      o.stop(T + d);
      l.stop(T + d);
    });
  }

  function celesta(f, d, v) {
    if (!ctx()) return;
    tone(f, d, 'sine', v, 0);
    tone(f * 2, d * 0.6, 'triangle', v * 0.4, 0.01);
  }

  function drum(v, f) {
    safeRun(() => {
      const T = AC.currentTime;
      const o = AC.createOscillator();
      const g = AC.createGain();
      o.frequency.setValueAtTime(f, T);
      o.frequency.exponentialRampToValueAtTime(f / 2.5, T + 0.25);
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.001, T + 0.28);
      o.connect(g);
      g.connect(AC.destination);
      o.start(T);
      o.stop(T + 0.3);
    });
  }

  function musicTick() {
    const tr = TRACKS[trackIdx];
    const s = stp % 32;
    const n = tr.mel[s];

    if (tr.style === 'medieval') {
      if (n) {
        pluck(n, 0.5, 0.065);
        if (s >= 16) flute(n, 0.45, 0.032);
      }
      if (s % 16 === 0) {
        tone(tr.bass, 4.4, 'sawtooth', 0.02);
        tone(tr.bass * 1.5, 4.4, 'sawtooth', 0.012);
      }
      if (s % 8 === 0) {
        drum(0.18, 120);
        pluck(tr.bass / 2, 0.7, 0.08);
      }
      if (s % 8 === 4) drum(0.09, 160);
    } else if (tr.style === 'synth') {
      if (n) tone(n, 0.18, 'sawtooth', 0.035);
      if (s % 4 === 0) tone(tr.bass, 0.22, 'square', 0.04);
      if (s % 8 === 0) drum(0.16, 100);
      if (s % 8 === 4) drum(0.1, 180);
    } else if (tr.style === 'mystery') {
      if (n) celesta(n, 0.7, 0.045);
      if (s % 8 === 0) tone(tr.bass, 1.4, 'triangle', 0.045);
      if (s % 4 === 2) tone(900, 0.03, 'sine', 0.012); // clockwork tick
    } else if (tr.style === 'chase') {
      if (n) {
        tone(n, 0.16, 'square', 0.038);
        if (s % 2 === 0) pluck(n / 2, 0.16, 0.04);
      }
      if (s % 4 === 0) drum(0.22, 115);
      if (s % 4 === 2) drum(0.12, 175);
      if (s % 8 === 0) tone(tr.bass, 0.5, 'sawtooth', 0.035);
    }

    stp++;
  }

  function startLoop() {
    clearInterval(mi);
    mi = setInterval(musicTick, TRACKS[trackIdx].tempo);
  }

  function toggleMusic() {
    musOn = !musOn;
    if (musOn) {
      ctx();
      stp = 0;
      startLoop();
    } else {
      clearInterval(mi);
      mi = null;
    }
    return musOn;
  }

  function cycleTrack() {
    trackIdx = (trackIdx + 1) % TRACKS.length;
    if (!musOn) {
      musOn = true;
      ctx();
    }
    stp = 0;
    startLoop();
    return TRACKS[trackIdx].name;
  }

  function setTrack(idx) {
    if (idx < 0 || idx >= TRACKS.length) return;
    trackIdx = idx;
    if (musOn) {
      stp = 0;
      startLoop();
    }
  }

  function sWin() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, i * 0.09));
  }

  function sLose() {
    tone(130, 0.4, 'sawtooth', 0.09);
    tone(98, 0.5, 'sawtooth', 0.09, 0.15);
  }

  function sClick() {
    tone(660, 0.06, 'square', 0.04);
  }

  function sStep() {
    tone(180, 0.03, 'triangle', 0.018);
  }

  function sScan() {
    tone(880, 0.08, 'sine', 0.03);
    tone(1174, 0.1, 'sine', 0.03, 0.09);
  }

  function sClue() {
    tone(587.3, 0.1, 'sine', 0.04);
    tone(880, 0.15, 'triangle', 0.04, 0.08);
  }

  function sStun() {
    tone(920, 0.07, 'sine', 0.05);
    tone(420, 0.14, 'triangle', 0.05, 0.06);
  }

  function sKill() {
    tone(240, 0.06, 'sawtooth', 0.06);
    tone(110, 0.16, 'square', 0.05, 0.05);
  }

  function sAlert() {
    tone(780, 0.1, 'square', 0.07);
    tone(620, 0.12, 'square', 0.07, 0.11);
  }

  return {
    init: ctx,
    toggleMusic,
    cycleTrack,
    setTrack,
    isMusicOn: () => musOn,
    getTrackName: () => TRACKS[trackIdx].name,
    getTrackIndex: () => trackIdx,
    sWin,
    sLose,
    sClick,
    sStep,
    sScan,
    sClue,
    sStun,
    sKill,
    sAlert
  };
})();
