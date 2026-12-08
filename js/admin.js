/* admin.js — halaman pengelola: dasbor, daftar & detail arisan, pembayaran, undian, laporan */
(function () {
  const A = window.A, $ = A.$, $$ = A.$$, esc = A.esc, ic = A.ic;
  const ang = (id) => (A.I.anggota && A.I.anggota.get(id)) || { nama: '?', wa: '', kode: '' };
  const arisanAda = (id) => A.I.arisan.get(id);
  const jenisLabel = (j) => j === 'urutan_tetap' ? 'Urutan Tetap' : 'Biasa';
  const chip = (c, t) => '<span class="chip ' + c + '">' + esc(t) + '</span>';
  const stLabel = { aktif: 'Aktif', 'sudah menang': 'Sudah Menang', menolak: 'Menolak', keluar: 'Keluar', selesai: 'Selesai' };
  const stChip = (st) => chip(st === 'sudah menang' ? 'sudah-menang' : st, stLabel[st] || st);
  const kepAktif = (id) => (A.I.kepA[id] || []).filter((k) => k.status !== 'keluar');
  const peserta = (a) => {
    const l = kepAktif(a.id).slice();
    if (a.jenis === 'urutan_tetap' && a.x.urutan) l.sort((u, v) => u.nomor_urut - v.nomor_urut);
    return l;
  };
  const lunas = (a, g, p) => A.I.bayar.has(a.id + '|' + g + '|' + p);
  const jmlLunas = (a, p) => kepAktif(a.id).filter((k) => lunas(a, k.id_anggota, p)).length;
  const persen = (a, b) => b ? Math.round(a / b * 100) : 0;
  const avatar = (n) => '<span class="avatar">' + esc(A.inisial(n)) + '</span>';
  const orang = (n, sub) => '<div class="person">' + avatar(n) + '<div><b>' + esc(n) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>';
  const kosong = (j, t, aksi) => '<div class="empty"><b>' + esc(j) + '</b>' + esc(t) + (aksi || '') + '</div>';
  const NAV = [['', 'Dasbor', 'dash'], ['arisan', 'Daftar Arisan', 'users'], ['pembayaran', 'Pembayaran', 'cash'], ['undian', 'Undian Spin', 'dice'], ['laporan', 'Riwayat & Laporan', 'doc']];
  const terakhir = () => { const id = localStorage.getItem('arisan-last'); if (id && arisanAda(id)) return id; const a = A.S.arisan.find((z) => z.status === 'aktif') || A.S.arisan[0]; return a && a.id; };
  const ingat = (id) => localStorage.setItem('arisan-last', id);

  let cur = null, aktifNav = null;

  // ---------- kerangka ----------
  function kerangka() {
    const root = $('#app');
    if ($('.app', root)) return;
    document.body.dataset.mode = 'admin';
    root.innerHTML = '<div class="app"><aside class="side"><div class="brand"><span class="logo"><img src="./icon.svg" alt=""></span>Arisan Online</div><nav class="nav" aria-label="Menu utama">' +
      NAV.map((n) => '<a href="#/admin' + (n[0] ? '/' + n[0] : '') + '" data-nav="' + n[0] + '">' + ic(n[2], 22) + '<span>' + n[1] + '</span></a>').join('') +
      '</nav></aside><div class="main"><header class="top"><span class="offline" id="chipOff" hidden>' + ic('warn', 14) + ' Offline — data tersimpan</span>' +
      '<button class="btn sm sec" id="btnPasang" data-act="pasang" hidden>' + ic('down', 16) + ' Pasang</button>' +
      '<button class="iconbtn" data-act="suara" data-suara-ic aria-label="Suara"></button><button class="iconbtn" data-act="tema" aria-label="Ganti tema" id="btnTema"></button>' +
      '<button class="who" data-act="akun" aria-label="Akun saya"><span class="nm">' + esc((A.sesi && A.sesi.nama) || 'Admin') + '</span><span class="avatar">' + (A.sesi && A.sesi.foto ? '<img src="' + esc(A.sesi.foto) + '" alt="" referrerpolicy="no-referrer">' : esc(A.inisial(A.sesi && A.sesi.nama))) + '</span></button>' +
      '<button class="iconbtn" data-act="keluar" aria-label="Keluar" title="Keluar">' + ic('out') + '</button></header><main class="content" id="konten" tabindex="-1"></main></div></div>';
    A.perbaruiTema();
  }
  A.on('sinkron', () => { const c = $('#chipOff'); if (c) c.hidden = !A.offline; });

  // ---------- render dengan menjaga posisi gulir & isian ----------
  function simpanForm(k) {
    const o = {}; $$('input[id],textarea[id],select[id]', k).forEach((e) => { o[e.id] = e.type === 'checkbox' ? e.checked : e.value; });
    const f = document.activeElement; o.__fokus = f && f.id && k.contains(f) ? { id: f.id, s: f.selectionStart, e: f.selectionEnd } : null;
    $$('input[type=radio]:checked', k).forEach((r) => { o['r:' + r.name] = r.value; });
    return o;
  }
  function pulihForm(k, o) {
    Object.keys(o).forEach((id) => {
      if (id === '__fokus') return;
      if (id.indexOf('r:') === 0) { const r = $('input[name="' + id.slice(2) + '"][value="' + o[id] + '"]', k); if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      const e = document.getElementById(id); if (!e) return;
      if (e.type === 'checkbox') e.checked = o[id]; else if (e.tagName === 'SELECT' ? [...e.options].some((x) => x.value === o[id]) : true) e.value = o[id];
    });
    if (o.__fokus) { const f = document.getElementById(o.__fokus.id); if (f) { f.focus(); try { f.setSelectionRange(o.__fokus.s, o.__fokus.e); } catch (x) {} } }
  }
  function render() {
    const k = $('#konten'); if (!k || !cur) return;
    if (cur.update) { cur.update(); return; }
    const sy = window.scrollY, sc = $$('.tblwrap', k).map((e) => e.scrollLeft), f = simpanForm(k);
    k.innerHTML = cur.html(); pulihForm(k, f);
    $$('.tblwrap', k).forEach((e, i) => { if (sc[i]) e.scrollLeft = sc[i]; });
    A.terapkanFilter(k); window.scrollTo(0, sy);
    if (cur.mount) cur.mount(k);
  }
  A.terapkanFilter = (root) => $$('[data-filter]', root || document).forEach((i) => saring(i));
  function saring(i) {
    const q = i.value.trim().toLowerCase();
    $$(i.dataset.filter + ' tbody tr').forEach((tr) => { tr.hidden = q && !tr.textContent.toLowerCase().includes(q); });
  }
  A.on('data', () => { if (A.sesi && document.body.dataset.mode === 'admin') render(); });
  A.perbaruiTema = () => {
    const g = document.documentElement.dataset.tema === 'gelap', b = $('#btnTema');
    if (b) b.innerHTML = ic(g ? 'sun' : 'moon', 22);
    A.audio && A.audio.ikon();
    $$('[data-tema-ic]').forEach((e) => { e.innerHTML = ic(g ? 'sun' : 'moon', 22); });
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = g ? '#0F1B2D' : '#1E3A5F';
  };

  // ---------- pintu masuk halaman ----------
  A.admin = {
    async tampil(p) {
      kerangka();
      const hal = p[0] || '';
      aktifNav = hal;
      $$('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === (hal === 'arisan' || hal === 'pembayaran' ? hal : hal)));
      if (cur && cur.unmount) cur.unmount();
      cur = null;
      const k = $('#konten');
      if (!A.ada()) {
        k.innerHTML = '<div class="skel" style="height:56px;width:260px;margin:14px 0 24px"></div><div class="grid g4"><div class="skel" style="height:150px"></div><div class="skel" style="height:150px"></div><div class="skel" style="height:150px"></div><div class="skel" style="height:150px"></div></div>';
        await A.muat(true);
        if (!A.ada()) { k.innerHTML = kosong('Tidak bisa memuat data', 'Periksa koneksi internet dan alamat GAS_URL, lalu coba lagi.', '<div style="margin-top:16px"><button class="btn pri" data-act="muat-ulang">' + ic('refresh', 18) + ' Coba lagi</button></div>'); return; }
      } else A.muat();   // segarkan di latar belakang (SWR) — tampilan tidak menunggu
      if (location.hash.indexOf('#/admin') !== 0 && location.hash !== '#/' && location.hash !== '') return;
      if (hal === '') cur = pgDasbor();
      else if (hal === 'arisan' && p[1] === 'baru') { cur = pgDaftar(); }
      else if (hal === 'arisan' && p[1]) { const a = arisanAda(p[1]); if (!a) { A.toast('Arisan tidak ditemukan', 'err'); return A.go('admin/arisan', true); } ingat(a.id); cur = pgDetail(a.id, p[2] || 'anggota'); }
      else if (hal === 'arisan') cur = pgDaftar();
      else if (hal === 'pembayaran') { const id = terakhir(); if (id) return A.go('admin/arisan/' + id + '/pembayaran', true); cur = pgKosongArisan('Pembayaran'); }
      else if (hal === 'undian') { const id = p[1] && arisanAda(p[1]) ? p[1] : terakhir(); if (!id) cur = pgKosongArisan('Undian Spin'); else { ingat(id); cur = pgUndian(id); } }
      else if (hal === 'laporan') cur = pgLaporan(p[1]);
      else return A.go('admin', true);
      k.innerHTML = ''; render(); window.scrollTo(0, 0); if (cur && cur.update && cur.mount) { }
      if (hal === 'arisan' && p[1] === 'baru') setTimeout(() => { const e = $('#fBuat'); e && e.scrollIntoView({ behavior: 'smooth' }); }, 60);
    },
    stop() { if (cur && cur.unmount) cur.unmount(); cur = null; }
  };

  function pgKosongArisan(j) {
    return { html: () => '<div class="pagehead"><div><div class="eyebrow">' + esc(j) + '</div><h1 class="title">' + esc(j) + '</h1></div></div><div class="card">' + kosong('Belum ada arisan', 'Buat arisan pertama Anda untuk mulai.', '<div style="margin-top:16px"><a class="btn acc" href="#/admin/arisan/baru">' + ic('plus', 18) + ' Buat Arisan Baru</a></div>') + '</div>' };
  }

  // ===================== DASBOR =====================
  function pgDasbor() {
    return { html() {
      const S = A.S, aktif = S.arisan.filter((a) => a.status === 'aktif'), hari = A.hariIni(), set = new Set();
      let belum = 0, minggu = 0;
      aktif.forEach((a) => {
        kepAktif(a.id).forEach((k) => { set.add(k.id_anggota); if (a.x.fase !== 'selesai' && !lunas(a, k.id_anggota, a.x.putaran)) belum++; });
        const d = A.selisihHari(hari, A.jadwal(a, a.x.putaran)); if (a.x.fase !== 'selesai' && d >= 0 && d <= 7) minggu++;
      });
      const kartu = (jd, ico, kls, val, sub, subKls) => '<div class="card stat"><div class="hd"><span>' + jd + '</span><span class="ico ' + kls + '">' + ic(ico, 24) + '</span></div><div class="val"><b class="tnum">' + val + '</b><span class="' + (subKls || '') + '">' + sub + '</span></div></div>';
      return '<div class="pagehead"><div><div class="eyebrow">Ringkasan Pengelola</div><h1 class="title">Dasbor Arisan</h1></div><a class="btn acc" href="#/admin/arisan/baru">' + ic('plus', 20) + ' Buat Arisan Baru</a></div>' +
        '<div class="grid g4">' + kartu('Arisan Aktif', 'layers', 'i-blue', aktif.length, 'Kelompok berjalan') + kartu('Total Anggota', 'users', 'i-sky', set.size, 'Peserta terdaftar') +
        kartu('Belum Bayar Bulan Ini', 'alert', 'i-peach', belum, 'Perlu pengingat', 'warn-tx') + kartu('Undian Minggu Ini', 'trophy', 'i-blue', minggu, 'Jadwal terdekat') + '</div>' +
        '<div class="spread" style="margin:36px 0 18px"><h2 class="sub">Daftar Arisan Aktif <span class="count">' + aktif.length + '</span></h2><a class="row" style="font-weight:600;color:var(--head)" href="#/admin/arisan">Lihat Semua ' + ic('next', 18) + '</a></div>' +
        (aktif.length ? '<div class="grid g2">' + aktif.map((a) => {
          const pr = a.x.fase === 'selesai' ? 100 : persen(a.x.putaran, a.jumlah_putaran);
          return '<div class="card acard" data-go="admin/arisan/' + a.id + '" tabindex="0" role="link"><div class="spread"><h3>' + esc(a.nama) + '</h3>' + chip(a.jenis === 'urutan_tetap' ? 'urutan_tetap' : 'biasa', jenisLabel(a.jenis)) + '</div>' +
            '<div class="muted" style="margin:2px 0 22px">Putaran ' + a.x.putaran + ' dari ' + a.jumlah_putaran + '</div><div class="spread" style="margin-bottom:8px"><span>Progres Putaran</span><b class="tnum">' + pr + '%</b></div>' +
            '<div class="progress"><i style="width:' + pr + '%"></i></div><div class="pill-info"><span>' + ic('cash', 20) + '<span class="tnum">' + A.rp(a.nominal) + '</span> <span class="muted" style="font-weight:400">/ bulan</span></span><span class="muted" style="font-weight:500">' + ic('users', 18) + ' ' + a.x.n + ' Anggota</span></div></div>';
        }).join('') + '</div>' : '<div class="card">' + kosong('Belum ada arisan aktif', 'Buat arisan baru untuk mulai mengelola iuran dan undian.') + '</div>');
    } };
  }

  // ===================== DAFTAR ARISAN + FORM =====================
  function pgDaftar() {
    return { html() {
      const S = A.S;
      return '<div class="card"><div class="spread" style="margin-bottom:22px"><div><div class="eyebrow">Direktori Kelompok</div><h1 class="title">Daftar Arisan</h1></div>' +
        '<label class="searchbox">' + ic('search', 20) + '<input type="search" id="cariA" data-filter="#tbArisan" placeholder="Cari nama arisan..." aria-label="Cari nama arisan"></label></div>' +
        (S.arisan.length ? '<div class="tblwrap"><table class="tbl" id="tbArisan"><thead><tr><th>Nama Arisan</th><th>Jenis</th><th class="r">Nominal Iuran</th><th class="c">Anggota</th><th class="r">Status</th><th class="r"><span class="sr">Aksi</span></th></tr></thead><tbody>' +
          S.arisan.map((a) => '<tr class="klik" data-go="admin/arisan/' + a.id + '" tabindex="0"><td><b>' + esc(a.nama) + '</b></td><td>' + chip(a.jenis === 'urutan_tetap' ? 'urutan_tetap' : 'biasa', jenisLabel(a.jenis)) + '</td><td class="r tnum">' + A.rp(a.nominal) + '</td><td class="c tnum">' + a.x.n + ' / ' + a.jumlah_anggota + '</td><td class="r">' + chip(a.status === 'selesai' ? 'selesai' : 'aktif', a.status === 'selesai' ? 'Selesai' : 'Aktif') + '</td><td class="r"><button class="btn sm sec danger" data-act="hapus-arisan" data-id="' + a.id + '" aria-label="Hapus arisan ' + esc(a.nama) + '" title="Hapus arisan">' + ic('trash', 16) + '</button></td></tr>').join('') +
          '</tbody></table></div>' : kosong('Belum ada arisan', 'Isi formulir di bawah untuk membuat arisan pertama.')) + '</div>' +
        '<div class="card" id="fBuat"><div class="eyebrow">Formulir Pendaftaran</div><h2 class="title" style="font-size:26px;margin-bottom:26px">Buat Arisan Baru</h2><div class="formgrid"><div>' +
        '<div class="field" style="margin-bottom:20px"><label for="fNama">Nama Arisan</label><input class="inp" id="fNama" maxlength="60" placeholder="Contoh: Arisan RT 05" autocomplete="off"><div class="err" id="eNama" hidden></div></div>' +
        '<div class="field" style="margin-bottom:20px"><label for="fNominal">Nominal Iuran (Rp)</label><input class="inp tnum" id="fNominal" inputmode="numeric" data-in="nominal" placeholder="Contoh: 500000" autocomplete="off"><div class="muted" id="hNominal" style="margin-top:6px"></div><div class="err" id="eNominal" hidden></div></div>' +
        '<div class="row" style="align-items:flex-start;gap:16px;flex-wrap:nowrap"><div class="field" style="flex:1"><label for="fJumlah">Jumlah Anggota</label><input class="inp tnum" id="fJumlah" type="number" min="2" max="200" value="10" inputmode="numeric"><div class="err" id="eJumlah" hidden></div></div>' +
        '<div class="field" style="flex:1"><label for="fTgl">Tanggal Mulai</label><input class="inp" id="fTgl" type="date" value="' + A.hariIni() + '"><div class="err" id="eTgl" hidden></div></div></div></div>' +
        '<div><span class="lbl">Jenis Arisan</span>' +
        '<label class="opt sel"><input type="radio" name="fJenis" value="biasa" checked data-act="jenis"><span class="oic">' + ic('dice', 24) + '</span><span><b>Arisan Biasa</b><span class="muted">Pemenang setiap putaran diundi langsung saat pertemuan.</span></span></label>' +
        '<label class="opt"><input type="radio" name="fJenis" value="urutan_tetap" data-act="jenis"><span class="oic">' + ic('list', 24) + '</span><span><b>Arisan Urutan Tetap</b><span class="muted">Urutan pemenang diundi sekali di awal pertemuan.</span></span></label></div></div>' +
        '<div class="row" style="justify-content:flex-end;margin-top:28px"><button class="btn acc" data-act="simpan-arisan" id="btnSimpan">' + ic('save', 20) + ' Simpan Arisan</button></div></div>';
    } };
  }
  const tampilErr = (id, msg) => { const e = $('#' + id); if (!e) return; e.hidden = !msg; e.innerHTML = msg ? ic('alert', 16) + ' ' + esc(msg) : ''; const inp = $('#' + id.replace(/^e/, 'f')); if (inp) inp.classList.toggle('bad', !!msg); };
  function validasiForm(semua) {
    const v = { nama: $('#fNama').value.trim(), nominal: Number($('#fNominal').value), jumlah: Math.floor(Number($('#fJumlah').value)), tgl: $('#fTgl').value, jenis: ($('input[name=fJenis]:checked') || {}).value };
    const raw = $('#fNominal').value; let ok = true;
    const e = (id, m, tampil) => { if (m) ok = false; if (tampil || semua) tampilErr(id, m); };
    e('eNama', v.nama.length < 3 ? 'Nama arisan minimal 3 karakter.' : '', $('#fNama').dataset.t);
    e('eNominal', !(v.nominal > 0) ? 'Nominal iuran harus lebih dari Rp 0' : '', $('#fNominal').dataset.t);
    e('eJumlah', !(v.jumlah >= 2 && v.jumlah <= 200) ? 'Jumlah anggota 2–200.' : '', $('#fJumlah').dataset.t);
    e('eTgl', !v.tgl ? 'Pilih tanggal mulai.' : '', $('#fTgl').dataset.t);
    $('#hNominal').textContent = raw && v.nominal > 0 ? A.rp(v.nominal) + ' per anggota / bulan' : '';
    return ok ? v : null;
  }
  Object.assign(A.ACT, {
    jenis: (el) => { $$('.opt').forEach((o) => o.classList.toggle('sel', o.querySelector('input').checked)); },
    'simpan-arisan': async (el) => {
      const v = validasiForm(true); if (!v) { A.toast('Periksa isian yang berwarna merah.', 'err'); return; }
      el.disabled = true; const t = el.innerHTML; el.innerHTML = '<span class="spinner"></span> Menyimpan…';
      const r = await A.postAman('buatArisan', { nama: v.nama, jenis: v.jenis, nominal: v.nominal, jumlah_anggota: v.jumlah, tanggal_mulai: v.tgl });
      el.disabled = false; el.innerHTML = t;
      if (!r.success) return A.toast(r.message, 'err');
      A.terapkan(r); A.toast('Arisan berhasil dibuat. Sekarang tambahkan peserta.', 'ok'); A.go('admin/arisan/' + r.id + '/anggota');
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.in === 'nominal') { t.value = t.value.replace(/\D/g, '').slice(0, 11); }
    if (t.closest && t.closest('#fBuat')) { t.dataset.t = '1'; validasiForm(false); }
  });

  // ===================== DETAIL ARISAN =====================
  function pgDetail(id, tab) {
    return { html() {
      const a = arisanAda(id); if (!a) return kosong('Arisan tidak ditemukan', '');
      const opsi = A.S.arisan.map((z) => '<option value="' + z.id + '"' + (z.id === id ? ' selected' : '') + '>' + esc(z.nama) + '</option>').join('');
      const tabs = [['anggota', 'Anggota'], ['pembayaran', 'Pembayaran'], ['undian', 'Undian']];
      return '<a class="back" href="#/admin/arisan">' + ic('back', 20) + ' Kembali ke Daftar Arisan</a>' +
        '<div class="card"><div class="spread" style="align-items:flex-start"><div><div class="row"><h1 class="title">' + esc(a.nama) + '</h1>' + chip(a.jenis === 'urutan_tetap' ? 'urutan_tetap' : 'biasa', jenisLabel(a.jenis)) + (a.status === 'selesai' ? chip('selesai', 'Selesai') : '') + '</div>' +
        '<div class="meta"><span>' + ic('cash', 20) + '<b class="tnum">' + A.rp(a.nominal) + '</b> <span class="muted">/ putaran</span></span><i class="dotsep"></i><span>' + ic('users', 20) + a.x.n + ' Anggota Aktif</span><i class="dotsep"></i><span>' + ic('cal', 20) + 'Setiap Tanggal ' + A.hariKe(a.tanggal_mulai) + '</span></div></div>' +
        '<div class="row"><select class="inp sm" id="selA" data-in="pindah" aria-label="Pindah arisan">' + opsi + '</select><button class="btn sec" data-act="ekspor" data-id="' + id + '">' + ic('down', 18) + ' Ekspor</button><button class="btn pri" data-act="ingatkan" data-id="' + id + '">' + ic('mega', 18) + ' Ingatkan Belum Lunas</button><button class="btn sec danger" data-act="hapus-arisan" data-id="' + id + '">' + ic('trash', 18) + ' Hapus Arisan</button></div></div></div>' +
        '<nav class="tabs" aria-label="Bagian arisan">' + tabs.map((t) => '<a href="#/admin/arisan/' + id + '/' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</a>').join('') + '</nav>' +
        (tab === 'pembayaran' ? tabBayar(a) : tab === 'undian' ? tabUndian(a) : tabAnggota(a));
    } };
  }

  function tabAnggota(a) {
    const l = peserta(a), mulai = (A.I.hasilA[a.id] || []).length > 0, penuh = l.length >= a.jumlah_anggota;
    const lain = A.S.anggota.filter((g) => !(A.I.kepA[a.id] || []).some((k) => k.id_anggota === g.id && k.status !== 'keluar'));
    const urut = a.jenis === 'urutan_tetap';
    return '<div class="card"><div class="spread" style="margin-bottom:18px"><h2 class="sub">Peserta <span class="count">' + l.length + ' / ' + a.jumlah_anggota + '</span></h2>' +
      '<label class="searchbox">' + ic('search', 20) + '<input type="search" id="cariG" data-filter="#tbAng" placeholder="Cari nama peserta..." aria-label="Cari nama peserta"></label></div>' +
      (l.length ? '<div class="tblwrap"><table class="tbl" id="tbAng"><thead><tr><th>Peserta</th>' + (urut ? '<th class="c">No. Urut</th>' : '') + '<th>Status</th><th class="r">Tautan Anggota</th></tr></thead><tbody>' + l.map((k) => {
        const g = ang(k.id_anggota);
        return '<tr><td>' + orang(g.nama, g.wa ? '+' + g.wa : 'Tanpa nomor WA') + '</td>' + (urut ? '<td class="c tnum">' + (k.nomor_urut || '–') + '</td>' : '') + '<td>' + stChip(k.status) + '</td><td class="r"><div class="row" style="justify-content:flex-end;gap:6px">' +
          '<button class="btn sm sec" data-act="salin-tautan" data-g="' + g.id + '" title="Salin tautan pribadi">' + ic('link', 16) + ' Salin</button>' +
          (g.wa ? '<button class="btn sm sec wa" data-act="wa-tautan" data-id="' + a.id + '" data-g="' + g.id + '" title="Kirim tautan lewat WhatsApp">' + ic('wa', 16) + ' WA</button>' : '') +
          (k.status === 'menolak' ? '<button class="btn sm sec" data-act="aktifkan" data-id="' + a.id + '" data-g="' + g.id + '">Aktifkan lagi</button>' : '') +
          '<button class="btn sm sec danger" data-act="keluarkan" data-id="' + a.id + '" data-g="' + g.id + '" aria-label="Hapus ' + esc(g.nama) + ' dari arisan" title="Hapus dari arisan">' + ic('trash', 16) + '</button>' + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' : kosong('Belum ada peserta', 'Tambahkan peserta di bawah.')) + '</div>' +
      '<div class="card"><h2 class="sub" style="margin-bottom:6px">Tambah Peserta</h2>' +
      '<p class="muted" style="margin-bottom:16px">Satu peserta per baris. Format: <b>Nama, 0812xxxx</b> (nomor WA opsional, dipakai untuk mengirim tautan pribadi).' +
        (mulai ? ' <b>Arisan sudah berjalan:</b> peserta baru langsung ikut undian berikutnya dan jumlah putaran bertambah' + (a.jenis === 'urutan_tetap' ? ' (urutan tetap: mendapat giliran paling akhir).' : '.') : '') + '</p>' +
        '<textarea class="inp" id="tNama" placeholder="Ibu Siti, 081234567890&#10;Pak Budi, 081234567891"></textarea>' +
        '<div class="row" style="margin-top:16px;justify-content:space-between"><div class="row">' + (lain.length ? '<select class="inp sm" id="sPilih" aria-label="Pilih dari anggota yang sudah ada"><option value="">Pilih dari anggota lain…</option>' + lain.map((g) => '<option value="' + g.id + '">' + esc(g.nama) + '</option>').join('') + '</select><button class="btn sm sec" data-act="tambah-ada" data-id="' + a.id + '">Tambahkan</button>' : '') + '</div>' +
        '<button class="btn acc" data-act="tambah-anggota" data-id="' + a.id + '">' + ic('plus', 18) + ' Tambah Peserta</button></div></div>';
  }

  function tabBayar(a) {
    const l = peserta(a), p = a.x.putaran, jp = a.jumlah_putaran, n = l.length, lns = jmlLunas(a, p), pr = persen(lns, n);
    const kol = []; for (let i = 1; i <= jp; i++) kol.push(i);
    return '<div class="card"><div class="spread" style="gap:18px"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="ico i-sky" style="width:44px;height:44px;border-radius:10px;display:grid;place-items:center">' + ic('badge', 22) + '</span><div><b style="font-size:18px">Putaran ' + p + ': ' + lns + ' / ' + n + ' Anggota Lunas <span class="muted tnum" style="font-weight:500">(' + A.rp(lns * a.nominal) + ' terkumpul)</span></b>' +
      '<div class="muted">Klik status pada tabel di bawah untuk memperbarui pembayaran secara langsung.</div></div></div><span class="chip aktif tnum" style="font-size:18px;font-weight:700;padding:8px 18px">' + pr + '%</span></div>' +
      '<div class="progress blu" style="margin-top:18px"><i style="width:' + pr + '%"></i></div></div>' +
      '<div class="card" style="padding:0;overflow:hidden"><div class="spread" style="padding:22px 24px"><h2 class="sub" style="font-size:20px">Matriks Pembayaran Iuran</h2><div class="row" style="gap:16px;font-size:13px"><span class="row" style="gap:6px"><i class="dotsep" style="background:#7CC8F2;width:10px;height:10px"></i>Lunas</span><span class="row" style="gap:6px"><i class="dotsep" style="background:#F9B79A;width:10px;height:10px"></i>Belum</span></div></div>' +
      (n ? '<div class="tblwrap"><table class="tbl mx"><thead><tr><th>Nama Anggota</th>' + kol.map((i) => '<th title="' + esc(A.tgl(A.jadwal(a, i))) + '"' + (i === p ? ' style="color:var(--head)"' : '') + '>Putaran ' + i + '</th>').join('') + '</tr></thead><tbody>' +
        l.map((k) => { const g = ang(k.id_anggota); return '<tr><td>' + orang(g.nama, a.jenis === 'urutan_tetap' && k.nomor_urut ? 'Urutan #' + k.nomor_urut : 'Anggota') + '</td>' + kol.map((i) => { const ok = lunas(a, g.id, i); return '<td class="' + (i === p ? 'cur' : '') + '"><button class="chip cell ' + (ok ? 'lunas' : 'belum') + '" data-act="bayar" data-id="' + a.id + '" data-g="' + g.id + '" data-p="' + i + '" aria-pressed="' + ok + '" aria-label="' + esc(g.nama) + ' putaran ' + i + ': ' + (ok ? 'lunas' : 'belum') + '">' + (ok ? ic('check', 14) + 'Lunas' : 'Belum') + '</button></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : kosong('Belum ada peserta', 'Tambahkan peserta di tab Anggota.')) + '</div>';
  }

  function tabUndian(a) {
    const hs = (A.I.hasilA[a.id] || []).slice().sort((u, v) => String(v.waktu).localeCompare(String(u.waktu)) || v.putaran - u.putaran);
    return '<div class="card"><div class="spread"><div><h2 class="sub">Undian</h2><p class="muted">' + (a.jenis === 'urutan_tetap' ? (a.x.urutan ? 'Urutan sudah diundi dan tidak dapat diulang.' : 'Urutan pemenang belum diundi.') : 'Putaran ' + a.x.putaran + ' dari ' + a.jumlah_putaran + (a.x.fase === 'selesai' ? ' — selesai' : '')) + '</p></div>' +
      '<a class="btn acc" href="#/admin/undian/' + a.id + '">' + ic('dice', 20) + ' Buka Layar Undian</a></div></div><div class="card">' + tabelRiwayat(hs, a) + '</div>';
  }
  function tabelRiwayat(hs, a) {
    if (!hs.length) return kosong('Belum ada undian', 'Hasil undian akan tampil di sini.');
    return '<div class="spread" style="margin-bottom:12px"><h2 class="sub" style="font-size:20px">Riwayat Undian</h2><label class="searchbox" style="height:44px">' + ic('search', 18) + '<input type="search" id="cariH" data-filter="#tbRiw" placeholder="Cari nama pemenang..." aria-label="Cari nama pemenang"></label></div>' +
      '<div class="tblwrap"><table class="tbl" id="tbRiw"><thead><tr><th>Putaran</th><th>Pemenang</th><th>Status</th><th>Percobaan</th><th class="r">Waktu</th></tr></thead><tbody>' +
      hs.map((h) => '<tr><td><b>Putaran ' + h.putaran + '</b></td><td>' + orang(ang(h.id_pemenang).nama) + '</td><td>' + chip(h.status, h.status === 'diterima' ? 'Diterima' : h.status === 'ditolak' ? 'Ditolak' : 'Menunggu') + '</td><td>' + (h.jenis === 'urutan' ? 'Undian urutan' : 'Undian ke-' + h.undian_ke) + '</td><td class="r tnum">' + esc(A.waktu(h.waktu)) + '</td></tr>').join('') + '</tbody></table></div>';
  }

  // ---------- aksi detail ----------
  function kirimPesanTautan(g, a) { return 'Halo ' + g.nama + ', ini tautan pribadi Anda untuk melihat jadwal, status iuran, dan menonton undian langsung "' + a.nama + '":\n' + A.tautanAnggota(g.kode); }
  function setLokalBayar(aid, gid, p, v) {
    const S = A.S, row = S.bayar.find((b) => b.id_arisan === aid && b.id_anggota === gid && b.putaran === p);
    if (row) row.lunas = v ? 1 : 0; else if (v) S.bayar.push({ id: 'tmp-' + aid + gid + p, id_arisan: aid, id_anggota: gid, putaran: p, tanggal_bayar: A.hariIni(), lunas: 1 });
    A.reindex(); render();
  }
  const pending = new Set();
  Object.assign(A.ACT, {
    bayar: async (el) => {
      const aid = el.dataset.id, gid = el.dataset.g, p = +el.dataset.p, key = aid + '|' + gid + '|' + p;
      if (pending.has(key)) return; pending.add(key);
      const was = A.I.bayar.has(key); setLokalBayar(aid, gid, p, !was);    // optimistis: tampil seketika
      const r = await A.postAman('setBayar', { arisanId: aid, anggotaId: gid, putaran: p, lunas: !was });
      pending.delete(key);
      A.S.bayar = A.S.bayar.filter((b) => String(b.id).indexOf('tmp-') !== 0);
      if (!r.success) { setLokalBayar(aid, gid, p, was); A.toast(r.message, 'err'); return; }
      A.terapkan(r);
    },
    'tambah-anggota': async (el) => {
      const baris = $('#tNama').value.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const i = s.indexOf(','); return i < 0 ? { nama: s } : { nama: s.slice(0, i).trim(), wa: s.slice(i + 1).trim() }; });
      if (!baris.length) return A.toast('Isi minimal satu nama peserta.', 'err');
      el.disabled = true; const r = await A.postAman('tambahAnggota', { arisanId: el.dataset.id, daftar: baris }); el.disabled = false;
      if (!r.success) return A.toast(r.message, 'err');
      $('#tNama').value = ''; A.terapkan(r); A.toast(r.tambah + ' peserta ditambahkan.', 'ok');
    },
    'tambah-ada': async (el) => {
      const v = $('#sPilih').value; if (!v) return A.toast('Pilih anggota dulu.', 'err');
      const g = ang(v), r = await A.postAman('tambahAnggota', { arisanId: el.dataset.id, daftar: [{ id: v, nama: g.nama }] });
      if (!r.success) return A.toast(r.message, 'err'); A.terapkan(r); A.toast(g.nama + ' ditambahkan.', 'ok');
    },
    keluarkan: async (el) => {
      const g = ang(el.dataset.g), a = arisanAda(el.dataset.id), jalan = (A.I.hasilA[a.id] || []).length > 0;
      if (!await A.konfirmasi('Hapus peserta dari arisan?', g.nama + ' akan dihapus dari arisan ini.' + (jalan ? ' Arisan sudah berjalan: riwayat bayar & undiannya tetap tersimpan, dan jumlah putaran menyesuaikan.' : ''), 'Ya, hapus', 'dng')) return;
      const r = await A.postAman('hapusPeserta', { arisanId: el.dataset.id, anggotaId: el.dataset.g }); if (!r.success) return A.toast(r.message, 'err'); A.terapkan(r);
    },
    'hapus-arisan': async (el) => {
      const a = arisanAda(el.dataset.id); if (!a) return;
      if (!await A.konfirmasi('Hapus arisan "' + a.nama + '"?', 'Semua peserta, pembayaran, dan riwayat undian arisan ini dihapus permanen dan tidak bisa dikembalikan.', 'Ya, hapus permanen', 'dng')) return;
      const r = await A.postAman('hapusArisan', { id: a.id }); if (!r.success) return A.toast(r.message, 'err');
      if (localStorage.getItem('arisan-last') === a.id) localStorage.removeItem('arisan-last');
      A.terapkan(r); A.toast('Arisan "' + a.nama + '" dihapus.', 'ok'); if (/#\/admin\/(arisan\/|undian)/.test(location.hash)) A.go('admin/arisan');
    },
    aktifkan: async (el) => { const r = await A.postAman('aktifkanLagi', { arisanId: el.dataset.id, anggotaId: el.dataset.g }); if (!r.success) return A.toast(r.message, 'err'); A.terapkan(r); A.toast('Peserta diaktifkan kembali.', 'ok'); },
    'salin-tautan': (el) => A.salin(A.tautanAnggota(ang(el.dataset.g).kode)),
    'wa-tautan': (el) => { const g = ang(el.dataset.g), a = arisanAda(el.dataset.id); window.open(A.waLink(g.wa, kirimPesanTautan(g, a)), '_blank', 'noopener'); },
    ingatkan: (el) => {
      const a = arisanAda(el.dataset.id), p = a.x.putaran, bl = peserta(a).filter((k) => !lunas(a, k.id_anggota, p));
      A.modal({ judul: 'Ingatkan Belum Lunas — Putaran ' + p, html: bl.length ? '<p class="muted" style="margin-bottom:12px">' + bl.length + ' peserta belum melunasi. Pesan WhatsApp sudah terisi otomatis.</p>' + bl.map((k) => { const g = ang(k.id_anggota); const pesan = 'Halo ' + g.nama + ', mengingatkan iuran arisan "' + a.nama + '" putaran ' + p + ' sebesar ' + A.rp(a.nominal) + '. Terima kasih 🙏'; return '<div class="hrow"><div><b>' + esc(g.nama) + '</b><small>' + (g.wa ? '+' + g.wa : 'Tidak ada nomor WA') + '</small></div>' + (g.wa ? '<a class="btn sm sec wa" target="_blank" rel="noopener" href="' + esc(A.waLink(g.wa, pesan)) + '">' + ic('wa', 16) + ' Kirim WA</a>' : '<span class="muted">—</span>') + '</div>'; }).join('') : '<p>' + ic('check', 18) + ' Semua peserta sudah lunas untuk putaran ini. 🎉</p>' });
    },
    ekspor: (el) => eksporCSV(arisanAda(el.dataset.id)),
    'muat-ulang': () => { location.reload(); },
    keluar: async () => { if (await A.konfirmasi('Keluar dari akun?', 'Anda perlu masuk lagi untuk mengelola arisan.', 'Keluar')) A.keluar(); },
    akun: () => {
      const s = A.sesi || {};
      A.modal({ judul: 'Akun saya', html: '<div class="person" style="margin-bottom:14px"><span class="avatar">' + esc(A.inisial(s.nama)) + '</span><div><b>' + esc(s.nama || '') + '</b><small>' + esc(s.email || '') + '</small></div></div>' +
        (s.pw ? '<p class="muted" style="margin-bottom:14px">Ubah nama pengguna dan/atau kata sandi. Semua perangkat lain akan keluar otomatis.</p>' +
          '<div class="field" style="margin-bottom:12px"><label for="aLama">Kata sandi saat ini</label><input class="inp" id="aLama" type="password" autocomplete="current-password"></div>' +
          '<div class="field" style="margin-bottom:12px"><label for="aUser">Nama pengguna baru <span class="muted">(opsional)</span></label><input class="inp" id="aUser" autocomplete="username" placeholder="' + esc(s.email || '') + '"></div>' +
          '<div class="field" style="margin-bottom:12px"><label for="aBaru">Kata sandi baru <span class="muted">(min. 8, huruf + angka)</span></label><input class="inp" id="aBaru" type="password" autocomplete="new-password"></div>' +
          '<div class="field"><label for="aBaru2">Ulangi kata sandi baru</label><input class="inp" id="aBaru2" type="password" autocomplete="new-password"></div>' +
          '<button class="btn pri block" style="margin-top:16px" data-act="simpan-akun">Simpan perubahan</button>' : '<p class="muted">Anda masuk dengan Google. Kata sandi dikelola oleh akun Google Anda.</p>'),
        aksi: [{ teks: 'Tutup', v: false, cls: 'sec' }] });
    },
    'simpan-akun': async (el) => {
      const lama = $('#aLama').value, baru = $('#aBaru').value, user = $('#aUser').value.trim();
      if (baru && baru !== $('#aBaru2').value) return A.toast('Kata sandi baru dan ulangannya tidak sama.', 'err');
      el.disabled = true; const r = await A.postAman('ubahAkun', { lama, baru, userBaru: user }); el.disabled = false;
      if (!r.success) return A.toast(r.message, 'err');
      A.simpanSesi({ t: r.token, nama: r.nama, email: r.email, foto: '', exp: r.exp, pw: true }); if (A.tutupModal) A.tutupModal(); A.toast('Akun diperbarui.', 'ok');
      const nm = $('.top .nm'); if (nm) nm.textContent = r.nama;
    },
    tema: () => { A.setTema(document.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap'); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset && e.target.dataset.in === 'pindah') { const t = (location.hash.match(/#\/admin\/arisan\/[^/]+\/([^/]+)/) || [])[1] || 'anggota'; A.go('admin/arisan/' + e.target.value + '/' + t); }
    if (e.target.id === 'selU') A.go('admin/undian/' + e.target.value);
  });

  function eksporCSV(a) {
    const l = peserta(a), kol = []; for (let i = 1; i <= a.jumlah_putaran; i++) kol.push(i);
    const hs = (A.I.hasilA[a.id] || []).slice().sort((u, v) => String(u.waktu).localeCompare(String(v.waktu)));
    const baris = [['Arisan', a.nama], ['Jenis', jenisLabel(a.jenis)], ['Nominal iuran', a.nominal], ['Tanggal mulai', a.tanggal_mulai], [],
      ['Nama', 'WA', 'Status'].concat(kol.map((i) => 'Putaran ' + i))]
      .concat(l.map((k) => { const g = ang(k.id_anggota); return [g.nama, g.wa, stLabel[k.status]].concat(kol.map((i) => lunas(a, g.id, i) ? 'Lunas' : 'Belum')); }))
      .concat([[], ['Riwayat Undian'], ['Putaran', 'Pemenang', 'Status', 'Undian ke', 'Waktu']])
      .concat(hs.map((h) => [h.putaran, ang(h.id_pemenang).nama, h.status, h.undian_ke, h.waktu]));
    A.unduhCSV('arisan-' + a.nama.replace(/[^\w]+/g, '-').toLowerCase() + '.csv', baris);
    A.toast('Berkas diunduh (bisa dibuka di Excel).', 'ok');
  }

  // ===================== UNDIAN (panggung roda) =====================
  function pgUndian(id) {
    let w = null, live = null, anim = false, busy = false, hidup = true;
    const A_ = () => arisanAda(id);
    const poolObj = () => A_().x.pool.map((i) => ({ id: i, nama: ang(i).nama }));
    const total = (a) => a.nominal * a.jumlah_putaran;
    function panel() {
      const a = A_(), x = a.x, sib = anim || busy;
      let hd, body;
      if (a.jenis === 'urutan_tetap') {
        const ord = (A.I.hasilA[a.id] || []).filter((h) => h.jenis === 'urutan').sort((u, v) => u.putaran - v.putaran);
        hd = '<span class="eyebrow">Undian Urutan</span>' + (sib ? chip('menunggu', 'Mengocok…') : x.urutan ? chip('diterima', 'Sudah diundi') : chip('menunggu', 'Belum diundi'));
        body = sib ? '<div class="win">…</div><p class="muted">Mengacak urutan pemenang.</p>' : x.urutan
          ? '<p class="muted">Urutan pemenang tiap bulan (tidak dapat diundi ulang):</p><ol class="ordlist">' + ord.map((h) => '<li><b>' + h.putaran + '</b><span style="flex:1"><b style="all:unset;font-weight:600">' + esc(ang(h.id_pemenang).nama) + '</b></span><span class="muted tnum">' + esc(A.tgl(A.jadwal(a, h.putaran))) + '</span></li>').join('') + '</ol>'
          : '<div class="win">—</div><p class="muted">Tekan <b>SPIN</b> untuk mengundi urutan pemenang. Hanya bisa dilakukan sekali.</p>';
      } else {
        const st = live && live.putaran >= 1 ? live.status : null;
        hd = '<span class="eyebrow">Hasil Undian</span>' + (sib ? chip('menunggu', 'Mengocok…') : st === 'ditolak' ? '<span class="chip ditolak">' + ic('refresh', 14) + ' Menolak, kocok ulang</span>' : st === 'menunggu' ? chip('menunggu', 'Menunggu keputusan') : st === 'diterima' ? chip('diterima', 'Diterima') : '');
        const nama = live && !sib ? ang(live.pemenang).nama : '—';
        const info = x.fase === 'selesai' ? '<p>Semua putaran sudah selesai. 🎉</p>' : (x.fase === 'siap' ? '<p class="muted">Putaran ke-' + x.putaran + ' siap diundi. Tekan <b>SPIN</b>.</p>' : '<p class="muted">Total dana putaran: <b class="tnum">' + A.rp(total(a)) + '</b></p>');
        const dec = !sib && live && live.status === 'menunggu' && x.fase === 'menunggu';
        body = '<div class="muted">Pemenang Terpilih' + (live && !sib && live.undianKe > 1 ? ' · undian ke-' + live.undianKe : '') + '</div><div class="win">' + (sib ? '<span class="spinner"></span>' : esc(nama)) + '</div>' + info +
          '<div class="btns"><button class="btn ok" data-act="putuskan" data-k="terima"' + (dec ? '' : ' disabled') + '>' + ic('check', 18) + ' Terima</button><button class="btn no" data-act="putuskan" data-k="tolak"' + (dec ? '' : ' disabled') + '>' + ic('x', 18) + ' Tolak</button>' +
          '<button class="btn pri full" data-act="kocok"' + (!sib && x.fase === 'ditolak' ? '' : ' disabled') + '>' + ic('dice', 18) + ' Kocok Ulang</button></div>';
      }
      return '<div class="hd">' + hd + '</div>' + body;
    }
    function upd() {
      const a = A_(); if (!a || !hidup) return; const x = a.x;
      const set = (s, h) => { const e = $(s); if (e) e.innerHTML = h; };
      set('#panelU', panel());
      const menang = kepAktif(id).filter((k) => k.status === 'sudah menang').length;
      set('#statU', '<span>' + ic('users', 20) + ' ' + x.n + ' Peserta Aktif' + (a.jenis === 'biasa' ? ' • ' + menang + ' Sudah Menang' : '') + '</span><span class="muted" style="color:#9DB4D6">Putaran ' + x.putaran + '/' + a.jumlah_putaran + '</span>');
      set('#headU', '<span><i></i>Putaran ke-' + x.putaran + ' • ' + esc(a.nama) + '</span>');
      const sp = $('#btnSpin');
      if (sp) { const bisa = !anim && !busy && (a.jenis === 'urutan_tetap' ? x.fase === 'belum_urutan' : (x.fase === 'siap' || x.fase === 'ditolak')); sp.disabled = !bisa; }
      if (w && !anim && !busy) {
        if (a.jenis === 'urutan_tetap') { if (live && live.kandidat) w.set(live.kandidat); else w.set(kepAktif(id).map((k) => ({ id: k.id_anggota, nama: ang(k.id_anggota).nama }))); }
        else if (x.fase === 'siap' || x.fase === 'ditolak') w.set(poolObj());
        else if (live) w.set(live.kandidat);
      }
      set('#riwU', tabelRiwayat((A.I.hasilA[id] || []).filter((h) => a.jenis === 'biasa' || false).sort((u, v) => String(v.waktu).localeCompare(String(u.waktu)) || v.putaran - u.putaran), a) || '');
      const r = $('#riwWrap'); if (r) r.hidden = a.jenis !== 'biasa' || !(A.I.hasilA[id] || []).length;
    }
    function rayakan(a, l) {
      A.audio.menang();
      const nama = ang(l.pemenang).nama;
      if (a.jenis === 'urutan_tetap') A.layarMenang({ judul: 'URUTAN SUDAH DIUNDI!', nama: nama, sub: 'Giliran pertama • ' + a.nama, tutup: 5000 });
      else A.layarMenang({ judul: 'SELAMAT!', nama: nama, sub: 'Putaran ke-' + l.putaran + ' • ' + a.nama + (l.undianKe > 1 ? ' • undian ke-' + l.undianKe : ''), dana: 'Total dana ' + A.rp(total(a)), tutup: 4800 });
    }
    async function kocok() {
      const a = A_(); if (busy || anim || !a) return;
      busy = true; w.idle(true); A.audio.buka(); A.audio.mulai(); upd();
      const r = await A.postAman(a.jenis === 'urutan_tetap' ? 'undiUrutan' : 'kocok', { arisanId: id });
      busy = false;
      if (!r.success) { w.idle(false); A.toast(r.message, 'err'); upd(); return; }
      anim = true; live = r.live; A.terapkan(r); upd();
      w.play(live, (snap) => { anim = false; upd(); if (!snap && hidup) rayakan(A_(), live); }, true);
    }
    async function putuskan(k) {
      if (busy || anim || !live) return;
      busy = true; upd();
      const r = await A.postAman('putuskan', { arisanId: id, putaran: live.putaran, undianKe: live.undianKe, keputusan: k });
      busy = false;
      if (!r.success) { A.toast(r.message, 'err'); upd(); return; }
      live = r.live; A.terapkan(r); upd();
      if (k === 'terima') { A.audio.terima(); A.confetti(); A.toast('Pemenang diterima. Putaran dicatat.', 'ok'); } else { A.audio.tolak(); A.toast('Pemenang menolak. Silakan kocok ulang.', 'ok'); }
    }
    return {
      html() {
        const a = A_(); if (!a) return kosong('Arisan tidak ditemukan', '');
        const opsi = A.S.arisan.map((z) => '<option value="' + z.id + '"' + (z.id === id ? ' selected' : '') + '>' + esc(z.nama) + '</option>').join('');
        return '<div class="pagehead"><div><div class="eyebrow">Undian Langsung</div><h1 class="title">Undian Spin</h1></div><select class="inp sm" id="selU" aria-label="Pilih arisan">' + opsi + '</select></div>' +
          '<section class="stage"><div class="pillhead" id="headU"></div><div class="stage-grid"><div id="wheelU"></div><div><div class="hasil" id="panelU"></div><div class="statline" id="statU"></div></div></div></section>' +
          '<div class="card" id="riwWrap" hidden><div id="riwU"></div></div>';
      },
      mount() {
        hidup = true; w = A.Wheel($('#wheelU'));
        w.center.innerHTML = '<button class="spinbtn" id="btnSpin" data-act="kocok" aria-label="Putar roda undian">SPIN</button>';
        upd();
        A.postAman('live', { id }).then((r) => {   // pulihkan keadaan terakhir (mis. setelah halaman dimuat ulang)
          if (!hidup || !r.success || !r.live) return;
          live = r.live; anim = A.nowServer() < live.mulai + live.durasi; upd();
          w.play(live, () => { anim = false; upd(); });
        });
        A.ACT.kocok = () => kocok(); A.ACT.putuskan = (el) => putuskan(el.dataset.k);
      },
      update() { if (!$('#wheelU')) { const k = $('#konten'); k.innerHTML = this.html(); this.mount(); return; } upd(); },
      unmount() { hidup = false; if (w) w.stop(); }
    };
  }

  // ===================== LAPORAN =====================
  function pgLaporan(idParam) {
    let sel = idParam, putaranSel = 0;
    return { html() {
      if (!A.S.arisan.length) return '<div class="card">' + kosong('Belum ada data', 'Buat arisan terlebih dahulu.') + '</div>';
      const a = arisanAda(sel) || arisanAda(terakhir()) || A.S.arisan[0]; sel = a.id;
      const p = putaranSel >= 1 && putaranSel <= a.jumlah_putaran ? putaranSel : a.x.putaran;
      const l = peserta(a), n = l.length, ln = jmlLunas(a, p), pr = persen(ln, n), blm = l.filter((k) => !lunas(a, k.id_anggota, p));
      const hs = (A.I.hasilA[a.id] || []).slice().sort((u, v) => String(v.waktu).localeCompare(String(u.waktu)) || v.putaran - u.putaran);
      const opsiA = A.S.arisan.map((z) => '<option value="' + z.id + '"' + (z.id === a.id ? ' selected' : '') + '>' + esc(z.nama) + ' (' + (z.jenis === 'urutan_tetap' ? 'Urutan Tetap' : 'Bulanan') + ')</option>').join('');
      let opsiP = ''; for (let i = 1; i <= a.jumlah_putaran; i++) opsiP += '<option value="' + i + '"' + (i === p ? ' selected' : '') + '>Putaran ' + i + ' · ' + esc(A.tglBulan(A.jadwal(a, i))) + '</option>';
      const kt = (jd, ico, kls, val, sub, merah) => '<div class="card stat"><div class="hd"><span class="eyebrow">' + jd + '</span><span class="ico ' + kls + '">' + ic(ico, 24) + '</span></div><div><b class="tnum" style="font-size:34px;line-height:40px;color:' + (merah ? 'var(--c-red)' : 'var(--head)') + '">' + val + '</b></div>' + sub + '</div>';
      return '<div class="pagehead"><div><div class="eyebrow">Ringkasan Keuangan</div><h1 class="title">Laporan Pembayaran</h1></div><div class="row"><select class="inp sm" id="lapA" data-in="lap" aria-label="Pilih arisan">' + opsiA + '</select><select class="inp sm" id="lapP" data-in="lap" aria-label="Pilih putaran">' + opsiP + '</select>' +
        '<button class="btn sec" data-act="ekspor" data-id="' + a.id + '">' + ic('down', 18) + ' Download Excel</button></div></div>' +
        '<div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">' + kt('Total Terkumpul', 'cash', 'i-blue', A.rp(ln * a.nominal), '<div class="muted">Dari ' + n + ' anggota aktif</div>') +
        kt('Tingkat Kelancaran', 'badge', 'i-sky', pr + '%', '<div class="progress" style="margin-top:6px"><i style="width:' + pr + '%"></i></div><div class="muted">' + ln + ' dari ' + n + ' sudah melunasi</div>') +
        kt('Total Tunggakan', 'alert', 'i-peach', A.rp(blm.length * a.nominal), '<div class="spread"><span class="muted">' + blm.length + ' anggota belum melunasi</span>' + (blm.length ? '<button class="chip ditolak" data-act="ingatkan" data-id="' + a.id + '">Perlu Tindakan</button>' : '') + '</div>', blm.length > 0) + '</div>' +
        '<div class="card" style="margin-top:36px"><div class="eyebrow">Log Kronologis</div><div class="spread" style="margin-bottom:14px"><h2 class="title" style="font-size:26px">Riwayat Undian</h2><span class="muted">' + (hs.length ? 'Menampilkan ' + hs.length + ' hasil undian' : '') + '</span></div>' + (a.jenis === 'urutan_tetap' && !hs.length ? kosong('Urutan belum diundi', 'Undi urutan di layar Undian Spin.') : tabelRiwayat(hs, a)) + '</div>' +
        '<div class="card"><h2 class="sub" style="margin-bottom:14px">Ringkasan Pembayaran per Arisan</h2><div class="tblwrap"><table class="tbl"><thead><tr><th>Arisan</th><th>Putaran</th><th class="c">Lunas</th><th class="r">Terkumpul</th><th class="r">Kelancaran</th></tr></thead><tbody>' +
        A.S.arisan.map((z) => { const nz = kepAktif(z.id).length, lz = jmlLunas(z, z.x.putaran); return '<tr class="klik" data-go="admin/arisan/' + z.id + '/pembayaran"><td><b>' + esc(z.nama) + '</b></td><td class="tnum">' + z.x.putaran + ' / ' + z.jumlah_putaran + '</td><td class="c tnum">' + lz + ' / ' + nz + '</td><td class="r tnum">' + A.rp(lz * z.nominal) + '</td><td class="r tnum">' + persen(lz, nz) + '%</td></tr>'; }).join('') + '</tbody></table></div></div>';
    }, mount() {
      A.ACT.pilihLap = () => { sel = $('#lapA').value; putaranSel = +$('#lapP').value; };
    }, setSel(a, p) { sel = a; putaranSel = p; } };
  }
  let lapAktif = () => cur;
  document.addEventListener('change', (e) => {
    const t = e.target; if (!(t.dataset && t.dataset.in === 'lap') || !cur || !cur.setSel) return;
    const baru = t.id === 'lapA'; cur.setSel($('#lapA').value, baru ? 0 : +$('#lapP').value); render();
  });
})();
