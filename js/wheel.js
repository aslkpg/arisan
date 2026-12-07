/* wheel.js — roda undian SVG. Animasi deterministik berbasis jam server: semua perangkat berhenti di pemenang yang sama. */
(function () {
  const A = window.A, NS = 'http://www.w3.org/2000/svg';
  const WARNA = ['#FF3B6B', '#FF8A3D', '#FFD21F', '#22C55E', '#3BB8F5', '#8B4DE8'];
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const ease = (p) => 1 - Math.pow(1 - p, 4);
  const norm = (a) => ((a % 360) + 360) % 360;
  const pt = (cx, cy, r, a) => { const t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };

  function warna(i, n) {
    let c = WARNA[i % 6];
    if (n > 6 && i === n - 1 && c === WARNA[0]) c = '#14B8A6';   // hindari dua segmen bertetangga sewarna
    return c;
  }
  // sudut akhir yang sama di semua perangkat (dari spinId + posisi pemenang)
  A.targetSudut = (live) => {
    const n = live.kandidat.length, seg = 360 / n, idx = Math.max(0, live.kandidat.findIndex((c) => c.id === live.pemenang)), h = hash(live.spinId);
    const jit = ((h % 1000) / 1000 - 0.5) * 0.6 * seg;
    return { theta: norm(360 - (idx + 0.5) * seg + jit), putaran: 5 + ((h >>> 10) % 3) };
  };

  A.Wheel = function (el, opt) {
    opt = opt || {};
    el.classList.add('wheel'); if (opt.terang) el.classList.add('light');
    el.innerHTML = '<div class="wheel-pointer"></div><div class="wheel-ring"><svg class="wheel-svg" viewBox="0 0 400 400" role="img" aria-label="Roda undian"></svg></div><div class="wheel-center"></div>';
    const svg = el.querySelector('svg'), w = { el, center: el.querySelector('.wheel-center'), cands: [], angle: 0, sibuk: false };
    let raf = 0, idle = false, tIdle = 0, kunci = '';

    function gambar() {
      const c = w.cands, n = c.length; svg.innerHTML = '';
      const stroke = opt.terang ? '#022448' : '#1c1c1c';
      if (!n) { svg.innerHTML = '<circle cx="200" cy="200" r="196" fill="#9AA3AF"/><text x="200" y="206" text-anchor="middle" fill="#fff" font-size="18" font-weight="700">Belum ada peserta</text>'; return; }
      const fs = n <= 6 ? 20 : n <= 10 ? 16 : n <= 16 ? 13 : 10, maks = n <= 8 ? 14 : n <= 14 ? 11 : 9;
      if (n === 1) { svg.innerHTML = '<circle cx="200" cy="200" r="196" fill="' + WARNA[1] + '" stroke="' + stroke + '" stroke-width="3"/>'; }
      c.forEach((k, i) => {
        const a0 = i * 360 / n, a1 = (i + 1) * 360 / n, mid = (a0 + a1) / 2, col = warna(i, n);
        if (n > 1) {
          const [x0, y0] = pt(200, 200, 196, a0), [x1, y1] = pt(200, 200, 196, a1);
          const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M200 200L' + x0 + ' ' + y0 + 'A196 196 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + x1 + ' ' + y1 + 'Z');
          p.setAttribute('fill', col); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', '3'); p.setAttribute('stroke-linejoin', 'round'); svg.appendChild(p);
        }
        const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', 'rotate(' + (mid - 90) + ' 200 200)');
        const t = document.createElementNS(NS, 'text'); t.setAttribute('x', 380 - (n > 6 ? 0 : 8)); t.setAttribute('y', 200); t.setAttribute('text-anchor', 'end'); t.setAttribute('dominant-baseline', 'central');
        t.setAttribute('font-size', fs); t.setAttribute('font-weight', '700'); t.setAttribute('fill', col === '#FFD21F' ? '#1F2937' : '#fff');
        t.setAttribute('font-family', 'Plus Jakarta Sans,system-ui,sans-serif'); t.textContent = k.nama.length > maks ? k.nama.slice(0, maks - 1) + '…' : k.nama;
        g.appendChild(t); svg.appendChild(g);
      });
    }
    function pasang() {
      svg.style.transform = 'rotate(' + w.angle + 'deg)';
      const n = w.cands.length;
      if (n > 1) { const i = Math.floor(norm(-w.angle) / (360 / n)); if (w.bunyi && w._i !== undefined && i !== w._i && A.audio) A.audio.tick(); w._i = i; }
    }

    w.set = (cands) => {
      const k = JSON.stringify(cands.map((c) => c.id + c.nama));
      if (k === kunci) return; kunci = k; w.cands = cands.slice(); gambar();
    };
    w.snap = (live) => { w.stop(); w.set(live.kandidat); w.angle = A.targetSudut(live).theta; pasang(); };
    w.idle = (on) => {
      idle = on; w.bunyi = on; cancelAnimationFrame(raf); if (!on) return; tIdle = performance.now();
      const f = (t) => { if (!idle) return; w.angle += (t - tIdle) * 0.9; tIdle = t; pasang(); raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    };
    w.stop = () => { idle = false; w.bunyi = false; cancelAnimationFrame(raf); w.sibuk = false; };
    // putar sesuai jam server; bila sudah lewat, langsung ke posisi akhir
    w.play = (live, done, tanpaMulai) => {
      w.stop(); w.set(live.kandidat);
      const tg = A.targetSudut(live), a0 = norm(w.angle), aF = a0 + tg.putaran * 360 + norm(tg.theta - a0);
      if (A.nowServer() >= live.mulai + live.durasi) { w.angle = tg.theta; pasang(); done && done(true); return; }
      w.sibuk = true; w.bunyi = true;
      if (!tanpaMulai && A.audio && A.nowServer() - live.mulai < 1200) A.audio.mulai();
      const f = () => {
        const p = Math.min(1, Math.max(0, (A.nowServer() - live.mulai) / live.durasi));
        w.angle = a0 + (aF - a0) * ease(p); pasang();
        if (p < 1) raf = requestAnimationFrame(f); else { w.angle = tg.theta; pasang(); w.sibuk = false; w.bunyi = false; done && done(false); }
      };
      raf = requestAnimationFrame(f);
    };
    gambar(); pasang();
    return w;
  };
})();
