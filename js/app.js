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

  // ---------- masuk pengelola: username + kata sandi (utama), Google (opsional) ----------
  function masuk() {
    document.body.dataset.mode = 'masuk';
    root.innerHTML = '<div class="masuk"><div class="card"><div class="brand"><span class="logo"><img src="./icon.svg" alt=""></span>Arisan Online</div>' +
      '<h1 class="title" style="font-size:24px">Masuk Pengelola</h1><p class="muted" style="margin:6px 0 20px">Masukkan nama pengguna dan kata sandi yang dibuat saat setup.</p>' +
      '<div class="field" style="margin-bottom:14px"><label for="lUser">Nama pengguna</label><input class="inp" id="lUser" autocomplete="username" autocapitalize="none" spellcheck="false" autofocus></div>' +
      '<div class="field" style="margin-bottom:18px"><label for="lPass">Kata sandi</label><div style="position:relative"><input class="inp" id="lPass" type="password" autocomplete="current-password" style="padding-right:48px">' +
      '<button type="button" class="iconbtn" data-act="lihat-sandi" aria-label="Tampilkan kata sandi" style="position:absolute;right:2px;top:2px;width:44px;height:44px">' + ic('eye', 20) + '</button></div></div>' +
      '<button class="btn pri block" data-act="login" id="btnLogin">Masuk</button>' +
      '<div id="gWrap" hidden><div class="sep">atau</div><div id="gBtn" style="display:flex;justify-content:center;min-height:44px"></div></div>' +
      '<p class="muted" style="margin-top:22px;font-size:13px">Anggota arisan? Buka tautan pribadi yang dikirim pengelola — tidak perlu login.</p></div></div>';
    // Google hanya muncul bila pengelola mengisi GOOGLE_CLIENT_ID di backend
    A.get('config', {}, 0).then((c) => {
      if (!c.google || !c.clientId || !$('#gWrap')) return;
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => {
        if (!$('#gBtn')) return;
        google.accounts.id.initialize({ client_id: c.clientId, callback: async (r) => sukses(await A.postAman('loginGoogle', { idToken: r.credential })) });
        google.accounts.id.renderButton($('#gBtn'), { theme: 'outline', size: 'large', width: 320, text: 'signin_with', locale: 'id' }); $('#gWrap').hidden = false;
      };
      document.head.appendChild(s);
    }).catch(() => {});
  }
  function sukses(r) {
    if (!r.success) return A.toast(r.message, 'err');
    A.simpanSesi({ t: r.token, nama: r.nama, email: r.email, foto: r.foto, exp: r.exp, pw: !!r.pw });
    A.go('admin', true); route();
  }
  A.ACT.login = async (el) => {
    const u = $('#lUser').value.trim(), p = $('#lPass').value;
    if (!u || !p) return A.toast('Isi nama pengguna dan kata sandi.', 'err');
    el.disabled = true; const t = el.textContent; el.innerHTML = '<span class="spinner"></span> Masuk…';
    const r = await A.postAman('login', { user: u, pass: p });
    el.disabled = false; el.textContent = t; sukses(r);
  };
  A.ACT['lihat-sandi'] = () => { const i = $('#lPass'); i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); };

  // ---------- delegasi klik ----------
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    const act = e.target.closest('[data-act]');
    if (act && A.ACT[act.dataset.act]) { if (act.tagName !== 'INPUT') e.preventDefault(); A.ACT[act.dataset.act](act, e); return; }
    if (go && !e.target.closest('a,button')) A.go(go.dataset.go);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const go = e.target.closest && e.target.closest('[data-go]'); if (go && e.target === go) A.go(go.dataset.go); }
    if (e.key === 'Enter' && (e.target.id === 'lPass' || e.target.id === 'lUser')) A.ACT.login($('#btnLogin'));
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
