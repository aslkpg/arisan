/* util.js — helper umum: format, ikon, toast, modal, salin, unduh */
(function () {
  const A = window.A = { ACT: {}, ev: {} };
  A.$ = (s, r) => (r || document).querySelector(s);
  A.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  A.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  A.on = (e, f) => { (A.ev[e] = A.ev[e] || []).push(f); return () => { A.ev[e] = A.ev[e].filter((x) => x !== f); }; };
  A.emit = (e, a) => (A.ev[e] || []).slice().forEach((f) => { try { f(a); } catch (x) { console.error(x); } });
  A.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  A.rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  A.inisial = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  A.debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

  // ---------- tanggal (semua 'yyyy-MM-dd' sebagai teks, tanpa zona waktu) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const pecah = (iso) => String(iso).split('-').map(Number);
  A.hariIni = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  A.tambahBulan = (iso, n) => {
    const [y, m, d] = pecah(iso), t = new Date(y, m - 1 + n, 1), akhir = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(Math.min(d, akhir));
  };
  A.jadwal = (a, p) => A.tambahBulan(a.tanggal_mulai || a.mulai, p - 1);
  A.selisihHari = (a, b) => { const x = pecah(a), y = pecah(b); return Math.round((new Date(y[0], y[1] - 1, y[2]) - new Date(x[0], x[1] - 1, x[2])) / 864e5); };
  const loc = (iso, o) => { const [y, m, d] = pecah(iso); return new Date(y, m - 1, d).toLocaleDateString('id-ID', o); };
  A.tgl = (iso) => iso ? loc(iso, { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
  A.tglHari = (iso) => iso ? loc(iso, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }) : '-';
  A.tglBulan = (iso) => loc(iso, { month: 'long', year: 'numeric' });
  A.waktu = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d)) return '-';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  A.hariKe = (iso) => pecah(iso)[2];

  // ---------- ikon (gaya outline Lucide) ----------
  const P = {
    dash: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    cash: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    dice: '<rect width="18" height="18" x="3" y="3" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    plus: '<path d="M5 12h14M12 5v14"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    back: '<path d="m12 19-7-7 7-7M19 12H5"/>', next: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
    down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    mega: '<path d="m3 11 18-5v12L3 14z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    play: '<path d="m6 3 14 9-14 9z"/>', save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4M12 17h.01"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    list: '<path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13"/>',
    wa: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    badge: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76z"/><path d="m9 12 2 2 4-4"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
    vol: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>', mute: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
    confetti: '<path d="m4 20 4-12 8 8z"/><path d="M14 4v.01M19 9v.01M18 3l1 1M9 4l1 1"/>'
  };
  A.ic = (n, s) => '<svg class="ic" width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';

  // ---------- toast & modal ----------
  A.toast = (msg, tipe) => {
    let w = A.$('.toasts'); if (!w) { w = document.createElement('div'); w.className = 'toasts'; w.setAttribute('role', 'status'); w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast ' + (tipe || ''); t.textContent = msg; w.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .25s'; t.style.opacity = 0; setTimeout(() => t.remove(), 260); }, tipe === 'err' ? 4200 : 2400);
  };
  A.modal = (o) => new Promise((res) => {
    const sc = document.createElement('div'); sc.className = 'scrim';
    sc.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><h3>' + A.esc(o.judul || '') + '</h3><div class="mbody">' + (o.html || '') + '</div><div class="acts">' +
      (o.aksi || [{ teks: 'Tutup', v: false, cls: 'sec' }]).map((b, i) => '<button class="btn ' + (b.cls || 'sec') + '" data-i="' + i + '">' + A.esc(b.teks) + '</button>').join('') + '</div></div>';
    A.tutupModal = () => tutup(false);
    const tutup = (v) => { sc.remove(); document.removeEventListener('keydown', esc); res(v); };
    const esc = (e) => { if (e.key === 'Escape') tutup(false); };
    sc.addEventListener('click', (e) => { if (e.target === sc) return tutup(false); const b = e.target.closest('[data-i]'); if (b) tutup((o.aksi || [{ v: false }])[+b.dataset.i].v); });
    document.addEventListener('keydown', esc); document.body.appendChild(sc);
    const f = A.$('.btn:last-child', sc); if (f) f.focus();
    A.modalEl = sc;
  });
  A.konfirmasi = (judul, teks, label, cls) => A.modal({ judul, html: '<p class="muted">' + A.esc(teks) + '</p>', aksi: [{ teks: 'Batal', v: false, cls: 'sec' }, { teks: label || 'Ya, lanjut', v: true, cls: cls || 'pri' }] });

  A.salin = async (teks) => {
    try { await navigator.clipboard.writeText(teks); A.toast('Tersalin ke clipboard', 'ok'); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = teks; ta.style.position = 'fixed'; ta.style.opacity = 0; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} ta.remove();
      A.toast(ok ? 'Tersalin ke clipboard' : 'Gagal menyalin — salin manual', ok ? 'ok' : 'err'); return ok;
    }
  };
  A.unduhCSV = (nama, baris) => {
    const sel = (v) => { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const isi = 'sep=;\r\n' + baris.map((r) => r.map(sel).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + isi], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  A.confetti = (jml) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const w = document.createElement('div'); w.className = 'confetti'; const C = ['#FF3B6B', '#FF8A3D', '#FFD21F', '#22C55E', '#3BB8F5', '#8B4DE8'];
    for (let i = 0; i < (jml || 70); i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = C[i % 6]; e.style.width = (6 + Math.random() * 7) + 'px'; e.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); e.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg'); e.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; e.style.animationDelay = Math.random() * .5 + 's'; w.appendChild(e); }
    document.body.appendChild(w); setTimeout(() => w.remove(), 4200);
  };
  A.waLink = (wa, teks) => 'https://wa.me/' + String(wa || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(teks);
  A.tautanAnggota = (kode) => location.origin + location.pathname.replace(/index\.html$/, '') + '#/m/' + kode;
})();
