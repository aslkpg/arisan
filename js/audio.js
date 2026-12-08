/* audio.js — efek suara sintetis (WebAudio, tanpa berkas): tik roda, whoosh, fanfare, tepuk tangan.
   Browser mewajibkan sentuhan pertama untuk menyalakan suara; kita buka otomatis pada interaksi apa pun. */
(function () {
  const A = window.A, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, noise = null, tTik = 0;
  let on = true; try { on = localStorage.getItem('arisan-suara') !== '0'; } catch (e) {}

  function buka() {
    if (!AC) return null;
    if (!ctx) { try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 1.0; const kp = ctx.createDynamicsCompressor(); kp.threshold.value = -10; kp.ratio.value = 4; master.connect(kp); kp.connect(ctx.destination); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  const hidup = () => on && ctx && ctx.state === 'running';
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach((e) => addEventListener(e, () => { if (on) { buka(); A.audio.ikon(); } }, { passive: true }));

  function nada(f, t0, dur, tipe, vol, ke) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0;
    o.type = tipe || 'sine'; o.frequency.setValueAtTime(f, t); if (ke) o.frequency.exponentialRampToValueAtTime(ke, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function bufDerau() {
    if (noise) return noise; const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (noise = b);
  }
  function derau(t0, dur, f0, f1, vol, q) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + t0;
    s.buffer = bufDerau(); s.loop = true; f.type = 'bandpass'; f.Q.value = q || 1.2;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  A.audio = {
    get aktif() { return on; }, siap: () => !!ctx && ctx.state === 'running', buka,
    toggle() { on = !on; try { localStorage.setItem('arisan-suara', on ? '1' : '0'); } catch (e) {} if (on) { buka(); A.audio.tick(); } A.audio.ikon(); A.toast(on ? 'Suara dinyalakan' : 'Suara dimatikan'); },
    ikon() { A.$$('[data-suara-ic]').forEach((e) => { e.innerHTML = A.ic(on ? 'vol' : 'mute', 22); e.setAttribute('aria-pressed', String(on)); e.title = on ? 'Matikan suara' : 'Nyalakan suara'; e.classList.toggle('perlu', on && !A.audio.siap()); }); },
    // tik saat jarum melewati sekat roda
    tick() { if (!hidup()) return; const n = ctx.currentTime; if (n - tTik < 0.022) return; tTik = n; nada(1250 + Math.random() * 120, 0, 0.05, 'triangle', 0.34, 700); },
    // whoosh saat roda mulai berputar
    mulai() { if (!hidup()) return; derau(0, 0.9, 250, 2600, 0.6, 0.9); nada(180, 0, 0.5, 'sine', 0.22, 520); },
    // fanfare pemenang + kilau + tepuk tangan
    menang() {
      if (!hidup()) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { nada(f, i * 0.13, 0.4, 'sawtooth', 0.09); nada(f * 2, i * 0.13, 0.35, 'triangle', 0.08); });
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f) => { nada(f, 0.55, 1.5, 'triangle', 0.12); nada(f / 2, 0.55, 1.5, 'sine', 0.07); });
      for (let i = 0; i < 14; i++) nada(2000 + Math.random() * 2600, 0.5 + i * 0.1 + Math.random() * 0.08, 0.18, 'sine', 0.05);
      for (let i = 0; i < 46; i++) derau(0.7 + Math.random() * 2.6, 0.05 + Math.random() * 0.06, 2200 + Math.random() * 2600, 3600, 0.16 + Math.random() * 0.12, 0.7);
    },
    terima() { if (!hidup()) return; [783.99, 1046.5, 1318.5].forEach((f, i) => nada(f, i * 0.09, 0.35, 'triangle', 0.14)); },
    tolak() { if (!hidup()) return; nada(392, 0, 0.32, 'sawtooth', 0.09, 330); nada(311, 0.3, 0.55, 'sawtooth', 0.09, 196); }
  };
  A.ACT.suara = () => A.audio.toggle();
  A.ACT['buka-suara'] = () => { buka(); A.audio.tick(); A.audio.ikon(); A.emit('suara'); };
})();
