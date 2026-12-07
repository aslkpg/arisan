/* member.js — tampilan anggota (tanpa login, lewat tautan pribadi): jadwal, status bayar, undian langsung */
(function () {
  const A = window.A, $ = A.$, esc = A.esc, ic = A.ic;
  let kode = '', cur = null;
  const chip = (c, t) => '<span class="chip ' + c + '">' + esc(t) + '</span>';
  const namaDi = (a, id) => (a.peserta.find((z) => z.id === id) || { nama: '?' }).nama;
  const head = (judul, sub, kembali) => '<div class="mhead"><div>' + (kembali ? '<a class="row muted" href="' + kembali + '" style="gap:6px;margin-bottom:6px">' + ic('back', 16) + ' Kembali</a>' : '') + '<h1>' + esc(judul) + '</h1><p>' + sub + '</p></div><div class="row" style="gap:8px;flex-wrap:nowrap"><button class="iconbtn" data-act="suara" data-suara-ic aria-label="Suara"></button><button class="iconbtn" data-act="tema" data-tema-ic aria-label="Ganti tema"></button></div></div>';

  function shell(html) {
    const root = $('#app'); document.body.dataset.mode = 'member';
    root.innerHTML = '<div class="mwrap" id="mroot">' + html + '</div>'; A.perbaruiTema();
  }
  function galat(msg) { shell('<div class="mcard" style="margin-top:40px;text-align:center"><h3>Tautan tidak bisa dibuka</h3><p class="muted">' + esc(msg) + '</p><p class="muted" style="margin-top:10px">Minta tautan pribadi yang benar kepada pengelola arisan.</p></div>'); }

  A.member = {
    async tampil(p) {
      A.member.stop(); kode = p[1];
      const id = p[2], live = p[3] === 'live';
      cur = { id, live };
      const dari = A.cacheAnggota(kode);
      if (dari) gambar(); else shell('<div class="skel" style="height:70px;margin:22px 0"></div><div class="skel" style="height:170px;margin-bottom:18px"></div><div class="skel" style="height:110px"></div>');
      try { await A.muatAnggota(kode); } catch (e) {
        if (e.valid) { localStorage.removeItem('arisan-m-' + kode); A.M = null; return galat(e.message); }
        if (!dari) return galat('Tidak bisa terhubung ke server. Periksa internet Anda lalu muat ulang.');
      }
      gambar();
      if (!live) A.mulaiPoll(async () => { const r = await A.get('ver'); if (A.M && r.ver && r.ver !== A.M.ver) await A.muatAnggota(kode); }, 15000, 45000);
    },
    stop() { A.hentiPoll(); if (cur && cur.stop) cur.stop(); cur = null; }
  };
  A.on('data', () => { if (document.body.dataset.mode === 'member' && cur && !cur.live && A.M) gambar(true); });

  function gambar(diam) {
    const M = A.M; if (!M || !cur) return;
    const a = cur.id && M.arisan.find((z) => z.id === cur.id);
    if (cur.id && !a) { A.go('m/' + kode, true); return; }
    if (cur.live && a) { if (!cur.mounted) { cur.mounted = true; tampilLive(a); } return; }
    if (a) return detail(a);
    if (M.arisan.length === 1) { A.go('m/' + kode + '/' + M.arisan[0].id, true); return; }
    const sy = scrollY;
    shell(head('Arisan Saya', 'Halo, ' + esc(M.me.nama) + ' 👋') + (M.arisan.length ? M.arisan.map((z) =>
      '<div class="mcard listcard" data-go="m/' + kode + '/' + z.id + '" tabindex="0" role="link"><div><h3>' + esc(z.nama) + '</h3><div class="muted">' + A.rp(z.nominal) + ' / bulan · Putaran ' + z.x.putaran + ' dari ' + z.jp + '</div></div>' + ic('next', 20) + '</div>').join('')
      : '<div class="mcard muted">Anda belum terdaftar di arisan mana pun.</div>')); scrollTo(0, sy);
  }

  function detail(a) {
    const M = A.M, x = a.x, p = x.putaran, urut = a.jenis === 'urutan_tetap', selesai = x.fase === 'selesai';
    const bayar = a.bayar.find((b) => b.p === p);
    const diterima = a.hasil.filter((h) => h.s === 'diterima');
    const doneP = (i) => urut ? (x.urutan && (i < p || selesai)) : diterima.some((h) => h.p === i);
    let tl = ''; for (let i = 1; i <= a.jp; i++) {
      const now = !selesai && i === p, done = doneP(i) && !now;
      tl += '<li class="' + (now ? 'now' : done ? 'done' : '') + '"><span class="nd"></span><div><b>Putaran ' + i + '</b><small>' + esc(A.tgl(A.jadwal(a, i))) + '</small></div><span class="tag ' + (now ? 'now' : done ? 'done' : '') + '">' + (now ? 'Berlangsung' : done ? 'Selesai' : 'Akan Datang') + '</span></li>';
    }
    let hasil;
    if (urut) {
      const ord = a.hasil.filter((h) => h.j === 'urutan').sort((u, v) => u.p - v.p);
      hasil = ord.length ? '<h3>Urutan Pemenang</h3>' + ord.map((h) => '<div class="hrow"><div><b>' + esc(namaDi(a, h.id)) + '</b><small>Putaran ' + h.p + ' • ' + esc(A.tgl(A.jadwal(a, h.p))) + '</small></div>' + (h.id === M.me.id ? chip('aktif', 'Giliran Anda') : '') + '</div>').join('') : '<h3>Urutan Pemenang</h3><p class="muted">Urutan belum diundi. Tonton undiannya secara langsung.</p>';
    } else {
      const l = a.hasil.filter((h) => h.s !== 'menunggu').sort((u, v) => (v.p - u.p) || (v.u - u.u)).slice(0, 6);
      hasil = '<h3>Hasil Undian Terakhir</h3>' + (l.length ? l.map((h) => '<div class="hrow"><div><b>' + esc(namaDi(a, h.id)) + '</b><small>Putaran ' + h.p + ' • undian ke-' + h.u + (h.w ? ' • ' + esc(A.waktu(h.w)) : '') + '</small></div>' + chip(h.s, h.s === 'diterima' ? 'Diterima' : 'Ditolak') + '</div>').join('') : '<p class="muted">Belum ada undian.</p>');
    }
    const sy = scrollY;
    shell(head(a.nama, 'Halo, ' + esc(M.me.nama) + ' 👋', M.arisan.length > 1 ? '#/m/' + kode : '') +
      '<div class="mcard"><div class="spread"><span class="badge">' + (selesai ? 'SELESAI' : 'PUTARAN ' + p) + '</span><span class="muted">Live Streaming</span></div>' +
      (selesai ? '<div class="next-title">Arisan sudah selesai 🎉</div>' : '<div class="next-title">Jadwal Undian Berikutnya</div><div class="row" style="gap:8px;margin-bottom:16px;color:var(--accent-d)">' + ic('cal', 20) + '<span style="color:var(--tx)">' + esc(A.tglHari(A.jadwal(a, p))) + '</span></div>') +
      '<a class="btn acc block" href="#/m/' + kode + '/' + a.id + '/live">' + ic('play', 18) + ' Tonton Undian Live</a></div>' +
      (bayar ? '<div class="paybox ok"><span class="ck">' + ic('check', 28) + '</span><div><small>Status Pembayaran Saya</small><b>LUNAS — Putaran ' + p + '</b><span class="d tnum">' + A.rp(a.nominal) + (bayar.tgl ? ' • Dibayar ' + esc(A.tgl(bayar.tgl)) : '') + '</span></div></div>'
        : '<div class="paybox no"><span class="ck">' + ic('alert', 28) + '</span><div><small>Status Pembayaran Saya</small><b>BELUM LUNAS — Putaran ' + p + '</b><span class="d tnum">' + A.rp(a.nominal) + ' • Hubungi pengelola setelah membayar</span></div></div>') +
      '<div class="mcard"><h3>Jadwal Putaran</h3><ul class="tl">' + tl + '</ul></div><div class="mcard">' + hasil + '</div>'); scrollTo(0, sy);
  }

  // ---------- undian langsung ----------
  function tampilLive(a0) {
    const M = A.M; let w, live = null, played = '', anim = false, hidup = true, tetap = 0;
    shell(head(a0.nama, 'Halo, ' + esc(M.me.nama) + ' 👋', '#/m/' + kode + '/' + a0.id) +
      '<div class="mcard mlive"><div class="spread" style="margin-bottom:14px"><b>Undian Live</b><span class="livetag"><i></i>LIVE</span></div><div class="muted" id="mHead" style="margin-bottom:22px"></div><div id="mWheel"></div>' +
      '<p class="muted" style="margin-top:20px">' + ic('eye', 16) + ' Mode Penonton • Disiarkan langsung oleh Admin</p></div><div class="mcard" id="mPanel"></div>');
    w = A.Wheel($('#mWheel'), { terang: true });
    w.center.innerHTML = '<button class="spinbtn live" disabled>LIVE</button>';
    const aa = () => A.M.arisan.find((z) => z.id === a0.id) || a0;
    function idleCands() { const a = aa(); const l = a.jenis === 'urutan_tetap' ? a.peserta : a.peserta.filter((z) => a.x.pool.indexOf(z.id) > -1); w.set(l.map((z) => ({ id: z.id, nama: z.nama }))); }
    function panel() {
      const a = aa(), x = a.x; let h;
      const menang = a.peserta.filter((z) => z.status === 'sudah menang').length;
      const pil = '<div class="row muted" style="gap:8px;margin-top:18px">' + ic('users', 18) + ' ' + x.n + ' Peserta Aktif' + (a.jenis === 'biasa' ? ' • ' + menang + ' Sudah Menang' : '') + ' • Putaran ' + x.putaran + '/' + a.jp + '</div>';
      $('#mHead').innerHTML = ic('confetti', 18) + ' Putaran ke-' + x.putaran + ' • ' + esc(a.nama);
      const suara = A.audio.aktif && !A.audio.siap() ? '<button class="btn sec block" style="margin-top:16px" data-act="buka-suara">' + ic('vol', 18) + ' Ketuk untuk mengaktifkan suara</button>' : '';
      if (!live) h = '<div class="eyebrow">Menunggu Undian</div><div style="font-size:20px;font-weight:700;margin:8px 0;color:var(--head)">Admin belum memulai undian</div><div class="row muted" style="gap:8px"><span class="spinner"></span> Layar ini otomatis berubah saat undian dimulai.</div>';
      else if (anim) h = '<div class="eyebrow">Pemenang Terpilih</div><div style="font-size:26px;font-weight:700;margin:8px 0">Mengocok…</div><div class="row muted" style="gap:8px"><span class="spinner"></span> Roda sedang berputar</div>';
      else if (live.jenis === 'urutan') {
        h = '<div class="eyebrow">Urutan Pemenang</div><ol class="ordlist">' + live.urutan.map((id, i) => '<li><b>' + (i + 1) + '</b><span style="flex:1;font-weight:600">' + esc(namaDi(a, id)) + '</span><span class="muted">' + esc(A.tgl(A.jadwal(a, i + 1))) + '</span></li>').join('') + '</ol>';
      } else {
        const st = live.status, nama = namaDi(a, live.pemenang);
        h = '<div class="spread"><span class="eyebrow">Pemenang Terpilih</span>' + ic('trophy', 26) + '</div><div style="font-size:30px;font-weight:800;margin:6px 0;color:var(--head)">' + esc(nama) + '</div><div class="muted">Total dana putaran: <b class="tnum">' + A.rp(a.nominal * a.jp) + '</b></div>' +
          '<div style="margin-top:18px">' + (st === 'menunggu' ? '<div class="row muted" style="gap:10px"><span class="spinner"></span> Menunggu konfirmasi admin…</div>' : st === 'diterima' ? chip('diterima', 'Diterima — selamat! 🎉') : chip('ditolak', 'Menolak — admin akan mengocok ulang')) + '</div>';
      }
      $('#mPanel').innerHTML = h + pil + suara; A.audio.ikon();
    }
    function terima(r) {
      if (!hidup || !r.success) return;
      if (r.ver !== A.M.ver) A.muatAnggota(kode).then(() => hidup && panel());
      const l = r.live;
      if (!l) { if (!w.sibuk) idleCands(); live = null; panel(); return; }
      if (l.spinId !== played) {
        played = l.spinId; live = l; tetap = 0; anim = A.nowServer() < l.mulai + l.durasi; panel();
        w.play(l, (snap) => {
          anim = false; panel(); if (snap || !hidup) return;
          const a = aa(), saya = l.pemenang === M.me.id;
          if (l.status === 'ditolak') { A.audio.tolak(); return; }
          A.audio.menang();
          if (l.jenis === 'urutan') A.layarMenang({ judul: 'URUTAN SUDAH DIUNDI!', nama: namaDi(a, l.urutan[0]), sub: 'Giliran pertama • ' + a.nama + (l.urutan.indexOf(M.me.id) > -1 ? ' • Anda urutan ke-' + (l.urutan.indexOf(M.me.id) + 1) : ''), tutup: 6500 });
          else A.layarMenang({ judul: saya ? 'SELAMAT, ANDA TERPILIH! 🎉' : 'SELAMAT!', nama: namaDi(a, l.pemenang), sub: 'Putaran ke-' + l.putaran + ' • ' + a.nama, dana: 'Total dana ' + A.rp(a.nominal * a.jp), tutup: 6500 });
        });
      } else if (live && (l.rev !== live.rev || l.status !== live.status)) {
        const baru = l.status; live = l; panel();
        if (baru === 'diterima') { A.audio.terima(); A.confetti(); } else if (baru === 'ditolak') A.audio.tolak();
      }
    }
    idleCands(); panel();
    const ambil = () => A.get('live', { id: a0.id, k: kode }).then(terima);
    ambil().catch(() => {});
    A.mulaiPoll(() => ambil(), 2500, 8000);
    const lepas = A.on('suara', () => panel()); const stop0 = cur.stop;
    cur.stop = () => { hidup = false; w.stop(); lepas(); };
  }
})();
