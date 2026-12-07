/* app.js — router hash, tema, masuk admin, PWA, delegasi klik */
(function () {
  const A = window.A, $ = A.$, esc = A.esc, ic = A.ic;
  const root = $('#app');

  A.go = (path, ganti) => { const h = '#/' + path; if (ganti) location.replace(h); else location.hash = h; };
  A.setTema = (t) => { document.documentElement.dataset.tema = t; try { localStorage.setItem('arisan-tema', t); } catch (e) {} A.perbaruiTema && A.perbaruiTema(); };
  A.setTema((() => { try { return localStorage.getItem('arisan-tema') || 'terang'; } catch (e) { return 'terang'; } })());

  function route() {
    const p = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    A.hentiPoll(); A.member.stop();
    if (!A.gasSiap()) return setup();
    if (p[0] === 'm' && p[1]) { A.admin.stop(); return A.member.tampil(p); }
    if (!A.sesi) { A.admin.stop(); return masuk(); }
    if (!p[0] || p[0] === 'admin') {
      A.admin.tampil(p.slice(1)).then(() => A.mulaiPoll(async () => { const r = await A.get('ver'); if (r.ver && r.ver !== A.S.ver) await A.muat(); }, 20000, 60000));
      return;
    }
    A.go('admin', true);
  }
  A.on('route', route);
  addEventListener('hashchange', route);

  function setup() {
    document.body.dataset.mode = 'masuk';
    root.innerHTML = '<div class="masuk"><div class="card"><h2 class="sub">Satu langkah lagi</h2><p class="muted" style="margin:10px 0 14px">Alamat backend belum diisi. Buka berkas <code>js/config.js</code> lalu ganti <code>GAS_URL</code> dengan URL Web App Google Apps Script (berakhiran <code>/exec</code>), lalu muat ulang halaman.</p><p class="muted">Panduan lengkap ada di <code>PANDUAN-INSTALASI.md</code>.</p></div></div>';
  }

  // ---------- masuk pengelola ----------
  function masuk() {
    document.body.dataset.mode = 'masuk';
    root.innerHTML = '<div class="masuk"><div class="card"><div class="brand"><span class="logo"><img src="./icon.svg" alt=""></span>Arisan Online</div>' +
      '<h1 class="title" style="font-size:24px">Masuk Pengelola</h1><p class="muted" style="margin:6px 0 20px">Hanya akun pengelola yang terdaftar yang dapat mengelola arisan.</p>' +
      '<div id="gBtn" style="min-height:44px;display:flex;justify-content:center"><div class="muted" id="gMsg"><span class="spinner"></span> Menyiapkan login Google…</div></div>' +
      '<div class="sep">atau</div><details id="dar"><summary class="lnk">Masuk dengan akses darurat</summary><div style="margin-top:14px">' +
      '<label class="lbl" for="dUser">Nama pengguna</label><input class="inp" id="dUser" autocomplete="username" value="darurat" style="margin-bottom:12px"><label class="lbl" for="dPass">Kata sandi</label><input class="inp" id="dPass" type="password" autocomplete="current-password" style="margin-bottom:14px">' +
      '<button class="btn pri block" data-act="login-darurat">Masuk</button></div></details>' +
      '<p class="muted" style="margin-top:22px;font-size:13px">Anggota arisan? Buka tautan pribadi yang dikirim pengelola — tidak perlu login.</p></div></div>';
    A.get('config').then((c) => {
      const msg = $('#gMsg'); if (!msg) return;
      if (!c.clientId) { msg.textContent = 'Login Google belum diaktifkan oleh pengelola. Gunakan akses darurat.'; $('#dar').open = true; return; }
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => {
        google.accounts.id.initialize({ client_id: c.clientId, callback: async (r) => { const res = await A.postAman('loginGoogle', { idToken: r.credential }); sukses(res); } });
        $('#gBtn').innerHTML = ''; google.accounts.id.renderButton($('#gBtn'), { theme: 'outline', size: 'large', width: 320, text: 'signin_with', locale: 'id' });
      };
      s.onerror = () => { msg.textContent = 'Tidak bisa memuat login Google. Gunakan akses darurat.'; $('#dar').open = true; };
      document.head.appendChild(s);
    }).catch(() => { const m = $('#gMsg'); if (m) m.textContent = 'Tidak bisa terhubung ke server.'; $('#dar').open = true; });
  }
  function sukses(r) {
    if (!r.success) return A.toast(r.message, 'err');
    A.simpanSesi({ t: r.token, nama: r.nama, email: r.email, foto: r.foto, exp: r.exp });
    A.go('admin', true); route();
  }
  A.ACT['login-darurat'] = async (el) => {
    el.disabled = true; const r = await A.postAman('loginDarurat', { user: $('#dUser').value, pass: $('#dPass').value }); el.disabled = false; sukses(r);
  };

  // ---------- delegasi klik ----------
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    const act = e.target.closest('[data-act]');
    if (act && A.ACT[act.dataset.act]) { if (act.tagName !== 'INPUT') e.preventDefault(); A.ACT[act.dataset.act](act, e); return; }
    if (go && !e.target.closest('a,button')) A.go(go.dataset.go);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const go = e.target.closest && e.target.closest('[data-go]'); if (go && e.target === go) A.go(go.dataset.go); }
    if (e.key === 'Enter' && e.target.id === 'dPass') A.ACT['login-darurat']($('[data-act=login-darurat]'));
  });
  document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.filter) { const q = e.target.value.trim().toLowerCase(); A.$$(e.target.dataset.filter + ' tbody tr').forEach((tr) => { tr.hidden = !!q && !tr.textContent.toLowerCase().includes(q); }); } });

  // ---------- PWA ----------
  let pasang = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pasang = e; const b = $('#btnPasang'); if (b) b.hidden = false; });
  A.ACT.pasang = async () => { if (!pasang) return; pasang.prompt(); await pasang.userChoice; pasang = null; const b = $('#btnPasang'); if (b) b.hidden = true; };
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  addEventListener('online', () => { if (A.sesi) A.muat(); });

  route();
})();
