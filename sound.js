// 소리. 음악 파일 없이 브라우저가 그 자리에서 연주한다 (Web Audio).
// 배경음: 가단조 왈츠(뮤직박스 + 손풍금 + 저음). 효과음: 섞기, 고르기, 뒤집기, 무늬별 울림, 고양이.
const Sound = (() => {
  let ac, out, music, fx, wet, noise, timer, bar = 0, barAt = 0, ducked = 0, held = false;
  const vol = { m: .6, f: .8 };
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const BEAT = .62;

  function start() {
    if (ac) { if (ac.state === 'suspended' && !held) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ac.destination);
    music = ac.createGain(); fx = ac.createGain();
    music.connect(out); fx.connect(out);
    // 넓은 방 울림
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    wet = ac.createConvolver(); wet.buffer = ir;
    const wg = ac.createGain(); wg.gain.value = .5; wet.connect(wg); wg.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    setVol();
    barAt = ac.currentTime + .15;
    timer = setInterval(schedule, 200); schedule();
    ac.resume();
  }
  function setVol(k, v) {
    if (k) vol[k] = v;
    if (!ac) return;
    music.gain.setTargetAtTime(vol.m * 1.25, ac.currentTime, .08);
    fx.gain.setTargetAtTime(vol.f, ac.currentTime, .03);
  }
  // 음 하나. bus: music 또는 fx, send: 울림으로 보내는 양
  function tone(bus, f, t, dur, g, { type = 'sine', a = .005, to, send = .3, lp } = {}) {
    const o = ac.createOscillator(), e = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o;
    if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; o.connect(q); last = q; }
    last.connect(e); e.connect(bus);
    if (send) { const s = ac.createGain(); s.gain.value = send * (bus === music ? vol.m * 1.25 : vol.f); e.connect(s); s.connect(wet); }
    o.start(t); o.stop(t + dur + .05);
  }
  function hiss(t, dur, g, f, q = 1, { type = 'bandpass', to, a = .003, send = .1 } = {}) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), e = ac.createGain();
    s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q;
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(e); e.connect(fx);
    if (send) { const w = ac.createGain(); w.gain.value = send * vol.f; e.connect(w); w.connect(wet); }
    s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  const box = (n, t, g = .16) => { tone(music, hz(n), t, 1.9, g, { send: .55 }); tone(music, hz(n) * 3.01, t, .5, g * .22, { send: .4 }); tone(music, hz(n) * 2, t, 1.1, g * .3, { send: .4 }); };

  // ── 배경 왈츠 16마디 ──
  const CH = { Am: [45, 57, 60, 64], Dm: [38, 57, 62, 65], E: [40, 56, 59, 64], F: [41, 57, 60, 65], C: [36, 55, 60, 64], B: [47, 59, 62, 65] };
  const SEQ = ['Am', 'Am', 'Dm', 'Am', 'E', 'E', 'Am', 'Am', 'F', 'C', 'Dm', 'Am', 'B', 'E', 'Am', 'Am'];
  const MEL = [[[0, 76], [2, 77]], [[0, 76], [2, 72]], [[0, 74], [1, 77], [2, 81]], [[0, 76]], [[0, 74], [2, 71]], [[0, 68], [1, 71], [2, 74]], [[0, 72], [2, 76]], [[0, 69]],
    [[0, 77], [2, 81]], [[0, 79], [2, 76]], [[0, 77], [1, 76], [2, 74]], [[0, 72]], [[0, 74], [1, 77], [2, 83]], [[0, 80], [2, 76]], [[0, 81], [1, 76], [2, 72]], [[0, 69]]];
  function schedule() {
    if (ac.currentTime - barAt > 1) barAt = ac.currentTime + .1; // 화면을 떠났다 돌아온 경우
    while (barAt < ac.currentTime + 1.1) {
      const i = bar % 16, pass = Math.floor(bar / 16) % 3, c = CH[SEQ[i]], t = barAt;
      tone(music, hz(c[0]), t, 1.7, .26, { type: 'triangle', send: .15 });
      for (const b of [1, 2]) c.slice(1).forEach((n, k) => tone(music, hz(n), t + b * BEAT + k * .012, .55, .05, { type: 'triangle', lp: 1500, send: .3 }));
      if (i % 2 === 0) c.slice(1).forEach(n => { for (const d of [.997, 1.004]) tone(music, hz(n) * d, t, BEAT * 6.4, .022, { type: 'sawtooth', a: 1.2, lp: 620, send: .5 }); });
      if (pass === 0) MEL[i].forEach(([b, n]) => box(n, t + b * BEAT + Math.random() * .012));
      if (pass === 1) { if (i % 2) [0, 1, 2].forEach(b => box(c[1 + b] + 12, t + b * BEAT, .07)); }
      if (pass === 2) MEL[i].forEach(([b, n]) => { box(n + 12, t + b * BEAT, .09); box(n, t + b * BEAT + BEAT / 2, .06); });
      barAt += BEAT * 3; bar++;
    }
  }
  function duck(s = 1.6) {
    const t = ac.currentTime; if (t < ducked) return; ducked = t + s * .6;
    music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(vol.m * .45, t, .06); music.gain.setTargetAtTime(vol.m * 1.25, t + s, .5);
  }
  const go = f => (...a) => { if (!ac || held) return; f(ac.currentTime + .005, ...a); };
  const PENTA = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];

  return {
    start, setVol, vol,
    get state() { return ac ? ac.state : 'off'; }, get ctx() { return ac; }, get out() { return out; },
    pause() { held = true; if (ac) ac.suspend(); }, resume() { held = false; if (ac) ac.resume(); },
    click: go(t => { tone(fx, 520, t, .09, .22, { type: 'triangle', to: 300, send: .1 }); hiss(t, .03, .12, 2600, 2); }),
    grain: go((t, v = 1) => hiss(t, .05 + Math.random() * .05, .1 + .2 * Math.min(1, v), 1800 + Math.random() * 2600, 1.2, { send: .05 })),
    riffle: go(t => { for (let i = 0; i < 26; i++) hiss(t + .9 * (1 - (1 - i / 26) ** 1.6), .035, .16 + i * .006, 2200 + i * 70, 1.6); tone(fx, 120, t + .98, .16, .4, { to: 60, send: .1 }); hiss(t + .97, .09, .3, 700, .8); }),
    fan: go(t => { for (let i = 0; i < 20; i++) tone(fx, hz(PENTA[i % 14] + (i > 13 ? 12 : 0)), t + i * .035, .7, .045, { send: .5 }); hiss(t, .7, .12, 900, .7, { to: 4200, a: .2 }); }),
    pass: go((t, k) => { const n = PENTA[Math.round(k * 13)]; tone(fx, hz(n), t, .8, .09, { send: .5 }); tone(fx, hz(n) * 2, t, .3, .03, { type: 'triangle', send: .3 }); }),
    pick: go(t => { hiss(t, .28, .26, 700, .8, { to: 3600, a: .08 }); tone(fx, hz(69), t + .06, .9, .13, { send: .5 }); tone(fx, hz(76), t + .16, 1.1, .13, { send: .5 }); }),
    flip: go(t => { duck(2.2); hiss(t, .12, .34, 1500, .8, { to: 4200, a: .05 }); hiss(t + .2, .05, .5, 3000, 1.2); tone(fx, 170, t + .2, .16, .45, { to: 70, send: .15 }); }),
    // 카드 무늬마다 다른 울림
    reveal: go((t, suit, rev) => {
      t += .3;
      if (suit === 'm') { [1, 1.48, 2.02, 2.74, 3.63].forEach((k, i) => tone(fx, 98 * k, t, 3.4 - i * .4, .2 / (i + 1), { send: .6 })); hiss(t, 1.6, .05, 3400, .6, { send: .4 }); (rev ? [69, 65, 62] : [69, 72, 76, 81]).forEach((n, i) => tone(fx, hz(n), t + .25 + i * .13, 1.9, .1, { send: .7 })); }
      if (suit === 'w') { for (let i = 0; i < 22; i++) hiss(t + Math.random() * .9, .02, .1 + Math.random() * .16, 1500 + Math.random() * 3500, 3); hiss(t, 1, .08, 420, .8, { a: .3 }); [57, 64, 69].forEach((n, i) => tone(fx, hz(rev ? 126 - n : n), t + i * .12, 1.3, .11, { type: 'triangle', lp: 1800, send: .4 })); }
      if (suit === 'c') { [0, .16, .34, .6].forEach((d, i) => tone(fx, 620 + i * 170, t + d, .17, .17, { to: 1300 + i * 260, send: .7 })); [76, 81].forEach((n, i) => tone(fx, hz(rev ? n - 5 : n), t + .3 + i * .16, 2.2, .09, { a: .06, send: .8 })); }
      if (suit === 's') { [2093, 2794, 3951, 5274].forEach((f, i) => tone(fx, f * (rev ? .84 : 1), t, 1.5 - i * .2, .07 / (i * .5 + 1), { send: .6 })); hiss(t - .1, .3, .22, 5200, 2.4, { to: 8200, a: .06, send: .4 }); }
      if (suit === 'p') { [[0, 83], [.1, 88]].forEach(([d, n]) => { n -= rev ? 3 : 0; tone(fx, hz(n), t + d, 1.1, .13, { type: 'square', lp: 4200, send: .4 }); tone(fx, hz(n) * 2.76, t + d, .4, .05, { send: .4 }); }); tone(fx, hz(64), t + .22, 1.4, .1, { send: .5 }); }
    }),
    done: go(t => { duck(3); [57, 60, 64, 69, 72, 76, 81, 84, 88].forEach((n, i) => tone(fx, hz(n), t + i * .075, 2.4, .1, { send: .7 })); [45, 57, 64, 72].forEach(n => tone(fx, hz(n), t + .7, 3, .1, { type: 'triangle', a: .05, send: .6 })); }),
    unlock: go(t => { [[0, 76], [.14, 81], [.28, 85], [.42, 88], [.7, 85], [.84, 88]].forEach(([d, n]) => { tone(fx, hz(n), t + d, 1.4, .14, { send: .6 }); tone(fx, hz(n) * 2, t + d, .5, .05, { send: .4 }); }); }),
    // 야옹: 톱니파를 입 모양처럼 여닫는 필터에 통과시킨다
    meow: go(t => {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), k = .92 + Math.random() * .22;
      o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 2.2;
      o.frequency.setValueAtTime(430 * k, t); o.frequency.linearRampToValueAtTime(720 * k, t + .16); o.frequency.linearRampToValueAtTime(640 * k, t + .34); o.frequency.linearRampToValueAtTime(400 * k, t + .62);
      f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2100, t + .2); f.frequency.linearRampToValueAtTime(1500, t + .4); f.frequency.linearRampToValueAtTime(600, t + .62);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.36, t + .08); g.gain.linearRampToValueAtTime(.28, t + .38); g.gain.exponentialRampToValueAtTime(.0001, t + .66);
      o.connect(f); f.connect(g); g.connect(fx); const s = ac.createGain(); s.gain.value = .25 * vol.f; g.connect(s); s.connect(wet); o.start(t); o.stop(t + .7);
    })
  };
})();
