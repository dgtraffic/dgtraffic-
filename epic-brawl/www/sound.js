// 효과음: 파일 없이 WebAudio로 합성합니다. EBSound.play('이름')
(function () {
  'use strict';
  let ac = null, out = null, noiseBuf = null, on = true;
  function setup(ctx) {
    ac = ctx;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 12; comp.attack.value = 0.002;
    out = ac.createGain(); out.gain.value = 1.7; out.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const env = (t, a, d, v) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
  // 음: f 시작 주파수, to 끝 주파수, at 시작 시각, d 길이
  function tone(f, at, d, { to = f, type = 'triangle', v = 0.25, a = 0.006, lp } = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + a + d);
    let n = o; if (lp) { const q = ac.createBiquadFilter(); q.frequency.value = lp; o.connect(q); n = q; }
    n.connect(env(t, a, d, v)); o.start(t); o.stop(t + a + d + 0.02);
  }
  // 잡음: 바람·타격·폭발
  function noise(at, d, { f = 1000, to = f, q = 1, type = 'bandpass', v = 0.4, a = 0.004 } = {}) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + a + d);
    s.connect(b).connect(env(t, a, d, v)); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.02);
  }
  const seq = (fs, step, d, o) => fs.forEach((f, i) => f && tone(f, i * step, d, o));
  const S = {
    // 화면
    tap: () => tone(520, 0, 0.05, { to: 380, v: 0.4 }),
    open: () => noise(0, 0.12, { f: 900, to: 2600, v: 0.6 }),
    turn: () => seq([392, 523], 0.09, 0.14, { v: 0.15 }),
    deal: () => [0, 1, 2].forEach((i) => noise(i * 0.09, 0.07, { f: 2600, to: 1300, q: 2, v: 0.3 })),
    draft: () => { noise(0, 0.12, { f: 1200, to: 3600, q: 2, v: 0.35 }); tone(587, 0.07, 0.12, { v: 0.18 }); tone(880, 0.14, 0.18, { v: 0.18 }); },
    foeDraft: () => { noise(0, 0.12, { f: 2600, to: 900, q: 2, v: 0.28 }); tone(294, 0.06, 0.14, { v: 0.14 }); },
    place: () => { noise(0, 0.06, { f: 500, v: 0.5, q: 0.7 }); tone(150, 0, 0.12, { to: 70, type: 'sine', v: 0.45 }); },
    drum: () => { for (let i = 0; i < 8; i++) { tone(130, i * 0.065, 0.07, { to: 80, type: 'sine', v: 0.16 + i * 0.035 }); noise(i * 0.065, 0.04, { f: 300, v: 0.12 + i * 0.02 }); } },
    clash: () => { noise(0, 0.28, { f: 3800, to: 500, q: 0.8, v: 0.6 }); tone(1900, 0, 0.35, { to: 1500, type: 'square', v: 0.07 }); tone(2710, 0.01, 0.3, { type: 'square', v: 0.05 }); tone(110, 0, 0.3, { to: 45, type: 'sine', v: 0.6 }); },
    // 교전 결과
    roundWin: () => seq([523, 659, 784], 0.09, 0.2, { v: 0.2 }),
    roundLose: () => seq([330, 277, 220], 0.12, 0.22, { v: 0.18, type: 'sawtooth', lp: 900 }),
    roundDraw: () => { tone(330, 0, 0.18, { v: 0.18 }); tone(330, 0.2, 0.25, { v: 0.18 }); },
    victory: () => { seq([523, 523, 523, 698, 0, 622, 698, 880], 0.13, 0.26, { type: 'square', lp: 2400, v: 0.13 }); [349, 440, 523].forEach((f) => tone(f, 0.95, 1.1, { v: 0.12 })); noise(0.95, 0.9, { f: 7000, v: 0.1, type: 'highpass' }); },
    defeat: () => { seq([392, 370, 349, 262], 0.24, 0.4, { type: 'sawtooth', lp: 800, v: 0.17 }); tone(65, 0.9, 0.9, { type: 'sine', v: 0.4 }); },
    // 능력과 전리품
    coin: () => { tone(988, 0, 0.07, { type: 'square', lp: 5000, v: 0.1 }); tone(1319, 0.07, 0.28, { type: 'square', lp: 5000, v: 0.1 }); },
    steal: () => { noise(0, 0.16, { f: 700, to: 4200, q: 2, v: 0.35 }); tone(1319, 0.14, 0.08, { v: 0.14 }); tone(880, 0.2, 0.12, { v: 0.14 }); },
    seal: () => { [2093, 2637, 3136, 3951].forEach((f, i) => tone(f, i * 0.05, 0.4, { type: 'sine', v: 0.09 })); noise(0, 0.5, { f: 6000, to: 2500, v: 0.16, q: 3 }); },
    boom: () => { noise(0, 0.8, { f: 1400, to: 60, type: 'lowpass', v: 0.9 }); tone(90, 0, 0.6, { to: 30, type: 'sine', v: 0.7 }); },
    guard: () => { tone(740, 0, 0.45, { type: 'square', lp: 3000, v: 0.09 }); tone(1108, 0, 0.4, { type: 'square', lp: 3500, v: 0.07 }); noise(0, 0.08, { f: 2500, v: 0.4 }); },
    power: () => tone(220, 0, 0.25, { to: 880, type: 'sawtooth', lp: 1800, v: 0.35 }),
    weak: () => tone(520, 0, 0.32, { to: 130, type: 'sawtooth', lp: 1200, v: 0.35 }),
    magic: () => seq([659, 988, 1319, 1976], 0.05, 0.2, { type: 'sine', v: 0.13 }),
    card: () => noise(0, 0.1, { f: 1500, to: 3800, q: 2, v: 0.9 }),
    swap: () => { noise(0, 0.14, { f: 900, to: 3200, q: 2, v: 0.3 }); noise(0.15, 0.14, { f: 3200, to: 900, q: 2, v: 0.3 }); },
    slash: () => { noise(0, 0.13, { f: 5500, to: 1200, q: 1.5, v: 0.5 }); noise(0.12, 0.15, { f: 6500, to: 900, q: 1.5, v: 0.45 }); },
    // 육성
    upgrade: () => { [0, 0.16, 0.32].forEach((t) => { noise(t, 0.05, { f: 3500, v: 0.4 }); tone(1480, t, 0.18, { type: 'square', lp: 4000, v: 0.07 }); }); seq([523, 659, 784, 1047], 0.08, 0.25, { v: 0.16 }); },
    evolve: () => { tone(110, 0, 0.9, { to: 880, type: 'sawtooth', lp: 1500, v: 0.15 }); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.85 + i * 0.05, 1, { v: 0.13 })); noise(0.85, 0.9, { f: 8000, type: 'highpass', v: 0.12 }); },
    buy: () => { S.coin(); tone(1568, 0.2, 0.3, { v: 0.13 }); },
    deny: () => { tone(196, 0, 0.1, { type: 'square', lp: 900, v: 0.16 }); tone(156, 0.12, 0.16, { type: 'square', lp: 900, v: 0.16 }); },
  };
  // 캐릭터별 등장음
  const VOICE = {
    villager: () => seq([392, 440, 392], 0.08, 0.1, { v: 0.2 }),
    golem: () => { [0, 0.18].forEach((t) => { noise(t, 0.2, { f: 220, type: 'lowpass', v: 0.8 }); tone(70, t, 0.2, { to: 38, type: 'sine', v: 0.6 }); }); },
    goblin: () => { seq([700, 900, 650, 950], 0.06, 0.06, { type: 'square', lp: 2500, v: 0.12 }); noise(0.26, 0.3, { f: 900, to: 100, type: 'lowpass', v: 0.7 }); },
    frog: () => [0, 0.17].forEach((t) => tone(150, t, 0.12, { to: 260, type: 'sawtooth', lp: 900, v: 0.35 })),
    iz: () => { S.swap(); tone(660, 0.1, 0.2, { v: 0.14 }); },
    lightmage: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.04, 0.6, { type: 'sine', v: 0.12 })),
    knight: () => { noise(0, 0.25, { f: 6000, to: 3000, q: 4, v: 0.4 }); seq([392, 523], 0.12, 0.2, { type: 'square', lp: 1800, v: 0.13 }); },
    crow: () => [0, 0.2].forEach((t) => { tone(620, t, 0.14, { to: 430, type: 'sawtooth', lp: 2200, v: 0.18 }); noise(t, 0.13, { f: 1500, q: 3, v: 0.25 }); }),
    turtle: () => seq([196, 247, 294], 0.13, 0.2, { type: 'sine', v: 0.3 }),
    cat: () => { tone(620, 0, 0.13, { to: 980, type: 'sawtooth', lp: 2200, v: 0.13 }); tone(980, 0.13, 0.25, { to: 520, type: 'sawtooth', lp: 1900, v: 0.13 }); },
    alchemist: () => { [0, 0.07, 0.15, 0.2].forEach((t, i) => tone(500 + i * 130, t, 0.06, { to: 900 + i * 150, type: 'sine', v: 0.2 })); noise(0.22, 0.4, { f: 700, to: 2200, v: 0.35 }); },
    frost: () => S.seal(),
    shield: () => { S.guard(); tone(98, 0, 0.25, { to: 60, type: 'sine', v: 0.5 }); },
    fox: () => seq([587, 740, 880, 740, 1175], 0.08, 0.25, { v: 0.2 }),
    tiger: () => { noise(0, 0.15, { f: 7000, to: 1000, type: 'highpass', v: 0.5 }); noise(0.1, 0.9, { f: 500, to: 60, type: 'lowpass', v: 0.9 }); tone(130, 0.05, 0.5, { to: 65, type: 'sawtooth', lp: 500, v: 0.4 }); },
    deer: () => { seq([523, 659, 880], 0.12, 0.45, { type: 'sine', v: 0.18 }); noise(0, 0.6, { f: 3000, to: 5000, v: 0.08 }); },
    smith: () => [0, 0.2].forEach((t) => { noise(t, 0.05, { f: 3500, v: 0.5 }); [1245, 1865, 2960].forEach((f) => tone(f, t, 0.35, { type: 'sine', v: 0.1 })); }),
    hunter: () => { S.slash(); tone(160, 0.1, 0.4, { to: 90, type: 'sawtooth', lp: 500, v: 0.25 }); },
  };
  // 교전 기록 문장에 맞는 소리
  const LINES = [[/봉인/, 'seal'], [/폭발|파괴/, 'boom'], [/사냥/, 'slash'], [/지켜/, 'guard'], [/빼앗|취소/, 'steal'], [/교환/, 'swap'], [/전투력 -|다음 전투력 -/, 'weak'], [/토큰/, 'magic'], [/전투력/, 'power'], [/드로우/, 'card'], [/획득|넘겨/, 'coin']];
  function play(name) {
    if (!on) return;
    try {
      if (!ac) setup(new AudioContext());
      if (ac.state === 'suspended') ac.resume();
      (S[name] || VOICE[name])();
    } catch (e) { console.warn('효과음 재생 실패', e); }
  }
  document.addEventListener('visibilitychange', () => { if (ac && ac.suspend) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  window.EBSound = {
    play, line: (text) => { const m = LINES.find(([re]) => re.test(text)); if (m) play(m[1]); },
    enable: (v) => { on = v; }, names: () => [...Object.keys(S), ...Object.keys(VOICE)], _setup: setup,
  };
})();
