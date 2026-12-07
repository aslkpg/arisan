/* menang.js — layar kemenangan layar penuh (admin & anggota) */
(function () {
  const A = window.A, esc = A.esc;
  let timer = 0, tutupFn = null;
  A.layarMenang = (o) => new Promise((res) => {
    if (tutupFn) tutupFn();
    const el = document.createElement('div'); el.className = 'win-overlay'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Pemenang undian');
    const bintang = Array.from({ length: 16 }, (_, i) => '<i style="left:' + (4 + (i * 6.1) % 92) + '%;top:' + (8 + (i * 37) % 80) + '%;animation-delay:' + (i * 0.17).toFixed(2) + 's"></i>').join('');
    el.innerHTML = '<div class="win-rays"></div><div class="win-stars">' + bintang + '</div><div class="win-box">' +
      '<div class="win-trophy">' + A.ic('trophy', 112) + '</div><div class="win-sel">' + esc(o.judul || 'SELAMAT!') + '</div>' +
      '<div class="win-nama">' + esc(o.nama) + '</div>' + (o.sub ? '<div class="win-sub">' + esc(o.sub) + '</div>' : '') +
      (o.dana ? '<div class="win-dana">' + esc(o.dana) + '</div>' : '') + '<button class="btn acc win-btn" data-act="tutup-menang">Lanjutkan</button></div>';
    const tutup = () => { clearTimeout(timer); el.classList.add('keluar'); document.removeEventListener('keydown', esc_); setTimeout(() => el.remove(), 280); tutupFn = null; res(); };
    const esc_ = (e) => { if (e.key === 'Escape') tutup(); };
    tutupFn = tutup; A.ACT['tutup-menang'] = tutup;
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.win-rays,.win-stars')) tutup(); });
    document.addEventListener('keydown', esc_); document.body.appendChild(el);
    A.confetti(120); setTimeout(() => A.confetti(90), 900); setTimeout(() => A.confetti(90), 1900);
    timer = setTimeout(tutup, o.tutup || 5500);
    const b = el.querySelector('.win-btn'); if (b) b.focus({ preventScroll: true });
  });
})();
