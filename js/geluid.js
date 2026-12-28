/* WaterPret – geluidjes, ter plekke gemaakt met Web Audio. */
(function () {
  'use strict';
  let ctx, uit, aan = localStorage.getItem('waterpret.geluid') !== 'uit';
  function wakker() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); uit = ctx.createGain(); uit.gain.value = 0.32; uit.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function toon(f, naar, duur, soort = 'sine', hard = 0.5, na = 0) {
    if (!ctx || !aan) return; const t = ctx.currentTime + na, o = ctx.createOscillator(), g = ctx.createGain(); o.type = soort;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(naar, t + duur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(hard, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
    o.connect(g).connect(uit); o.start(t); o.stop(t + duur + 0.02);
  }
  function ruis(duur, f, hard = 0.4) {
    if (!ctx || !aan) return; const n = Math.floor(ctx.sampleRate * duur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = hard; s.connect(q).connect(g).connect(uit); s.start();
  }
  const G = {
    tik: () => toon(620, 760, 0.06, 'sine', 0.25), bouw: () => { toon(180, 90, 0.16, 'triangle', 0.8); toon(520, 780, 0.12, 'sine', 0.3, 0.09); },
    beter: () => [523, 659, 784].forEach((f, i) => toon(f, f, 0.16, 'triangle', 0.4, i * 0.07)), weg: () => toon(400, 150, 0.2, 'triangle', 0.4),
    zuiver: () => toon(300 + Math.random() * 120, 620, 0.09, 'sine', 0.16), uv: () => toon(1300, 700, 0.14, 'sawtooth', 0.07),
    goed: () => { toon(660, 990, 0.1, 'sine', 0.3); toon(990, 1320, 0.13, 'sine', 0.22, 0.08); }, fout: () => { toon(230, 150, 0.22, 'square', 0.13); toon(170, 100, 0.3, 'square', 0.13, 0.17); },
    spoel: () => ruis(1.5, 900, 0.6), storm: () => { ruis(2.6, 260, 1.4); toon(90, 40, 1.2, 'triangle', 0.7, 0.2); }, let: () => [440, 440].forEach((f, i) => toon(f, f, 0.14, 'triangle', 0.4, i * 0.2)),
    leeg: () => toon(330, 70, 0.7, 'sawtooth', 0.22), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => toon(f, f, 0.24, 'triangle', 0.42, i * 0.12)), verlies: () => [392, 349, 311, 262].forEach((f, i) => toon(f, f * 0.98, 0.3, 'triangle', 0.4, i * 0.2))
  };
  window.Geluid = { wakker, speel: n => G[n] && G[n](), get aan() { return aan; }, zet(v) { aan = v; localStorage.setItem('waterpret.geluid', v ? 'aan' : 'uit'); } };
})();
