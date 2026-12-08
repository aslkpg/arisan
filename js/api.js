/* api.js — komunikasi GAS (GET/POST text/plain), jam server, penyimpanan data (SWR), polling adaptif */
(function () {
  const A = window.A;
  const GAS = () => (window.APP_CONFIG || {}).GAS_URL || '';
  let offset = 0, epoch = 0;
  const inflight = {};
  A.nowServer = () => Date.now() + offset;
  A.gasSiap = () => /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[^/]+\/exec/.test(GAS());

  function catat(res, t0) { if (res && res.t) offset = res.t - (t0 + Date.now()) / 2; return res; }
  async function http(url, opt) {
    const ac = new AbortController(), id = setTimeout(() => ac.abort(), 28000);
    try { const r = await fetch(url, Object.assign({ signal: ac.signal }, opt)); return await r.json(); }
    finally { clearTimeout(id); }
  }

  // GET dengan deduplikasi in-flight (request kembar menumpang promise yang sama)
  A.get = (action, params, retry) => {
    params = params || {};
    const k = epoch + '|' + action + '|' + JSON.stringify(params);
    if (inflight[k]) return inflight[k];
    const u = new URL(GAS()); u.searchParams.set('action', action);
    Object.keys(params).forEach((p) => params[p] != null && u.searchParams.set(p, params[p]));
    const t0 = Date.now();
    const p = http(u.toString()).then((r) => catat(r, t0)).catch(async (e) => {
      if (retry === undefined || retry > 0) { await A.sleep(700); delete inflight[k]; return A.get(action, params, (retry === undefined ? 1 : retry) - 1); }
      throw e;
    });
    inflight[k] = p; const bersih = () => { delete inflight[k]; }; p.then(bersih, bersih);
    return p;
  };
  A.post = async (action, data) => {
    epoch++;
    const t0 = Date.now();
    const res = catat(await http(GAS(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, t: A.sesi && A.sesi.t, data: data || {} }) }), t0);
    if (res && res.auth) A.keluar(true);
    return res;
  };
  A.postAman = (action, data) => A.post(action, data).catch(() => ({ success: false, message: 'Tidak bisa terhubung ke server. Periksa internet Anda.' }));

  // ---------- sesi admin ----------
  try { A.sesi = JSON.parse(localStorage.getItem('arisan-sesi') || 'null'); if (A.sesi && A.sesi.exp < Date.now()) A.sesi = null; } catch (e) { A.sesi = null; }
  A.simpanSesi = (s) => { A.sesi = s; localStorage.setItem('arisan-sesi', JSON.stringify(s)); };
  A.keluar = (otomatis) => {
    A.sesi = null; localStorage.removeItem('arisan-sesi'); localStorage.removeItem('arisan-snap');
    A.S = { ver: '', arisan: [], anggota: [], kep: [], bayar: [], hasil: [] }; A.reindex();
    if (otomatis) A.toast('Sesi berakhir, silakan masuk lagi.', 'err');
    location.hash = '#/'; A.emit('route');
  };

  // ---------- penyimpanan data admin ----------
  const KEYF = {
    arisan: (o) => o.id, anggota: (o) => o.id, kep: (o) => o.id_arisan + '|' + o.id_anggota,
    bayar: (o) => o.id, hasil: (o) => o.id_arisan + '|' + o.putaran + '|' + o.undian_ke
  };
  const TBL = Object.keys(KEYF);
  A.S = { ver: '', arisan: [], anggota: [], kep: [], bayar: [], hasil: [] };
  A.I = {};
  A.reindex = () => {
    const S = A.S, I = A.I = { kepA: {}, hasilA: {} };
    I.arisan = new Map(S.arisan.map((a) => [a.id, a]));
    I.anggota = new Map(S.anggota.map((g) => [g.id, g]));
    S.kep.forEach((k) => { (I.kepA[k.id_arisan] = I.kepA[k.id_arisan] || []).push(k); });
    S.hasil.forEach((h) => { (I.hasilA[h.id_arisan] = I.hasilA[h.id_arisan] || []).push(h); });
    I.bayar = new Map(S.bayar.filter((b) => b.lunas === 1).map((b) => [b.id_arisan + '|' + b.id_anggota + '|' + b.putaran, b]));
  };
  A.ada = () => A.S.ver !== '';
  const simpan = A.debounce(() => { try { localStorage.setItem('arisan-snap', JSON.stringify(A.S)); } catch (e) {} }, 400);
  try { const c = JSON.parse(localStorage.getItem('arisan-snap') || 'null'); if (c && c.ver && A.sesi) { A.S = c; } } catch (e) {}
  A.reindex();

  A.terapkan = (res) => {
    if (res.snap) { A.S = Object.assign({ ver: res.ver }, res.snap); A.reindex(); simpan(); A.emit('data'); return; }   // baris dihapus: ganti seluruh data
    const S = A.S;
    TBL.forEach((t) => {
      const kf = KEYF[t], up = (res.d && res.d[t]) || [];
      if (!up.length) return;
      const pos = new Map(S[t].map((o, i) => [kf(o), i]));
      up.forEach((o) => { const i = pos.get(kf(o)); if (i === undefined) { pos.set(kf(o), S[t].length); S[t].push(o); } else S[t][i] = o; });
    });
    if (res.prev === S.ver) S.ver = res.ver; else A.muat(true);   // ada perubahan lain di antaranya → sinkron penuh
    A.reindex(); simpan(); A.emit('data');
  };

  let sedangMuat = null;
  A.muat = (paksa) => {
    if (!A.sesi) return Promise.resolve(false);
    if (sedangMuat) return sedangMuat;
    sedangMuat = A.post('snapshot', { have: paksa ? '' : A.S.ver, paksa: paksa === 'server' }).then((r) => {
      if (!r.success) throw new Error(r.message);
      A.offline = false;
      if (!r.same) { A.S = Object.assign({ ver: r.ver }, r.snap); A.reindex(); simpan(); A.emit('data'); }
      A.emit('sinkron'); return true;
    }).catch(() => { A.offline = true; A.emit('sinkron'); return false; }).finally(() => { sedangMuat = null; });
    return sedangMuat;
  };

  // polling adaptif: berhenti saat tab tidak terlihat, melambat saat tidak ada aktivitas
  let aktifTerakhir = Date.now(), pollTimer = 0;
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => addEventListener(e, () => { aktifTerakhir = Date.now(); }, { passive: true }));
  A.mulaiPoll = (fn, cepat, lambat) => {
    A.hentiPoll(); let berhenti = false;
    const loop = async () => {
      if (berhenti) return;
      if (document.visibilityState === 'visible') { try { await fn(); } catch (e) {} }
      pollTimer = setTimeout(loop, Date.now() - aktifTerakhir > 120000 ? lambat : cepat);
    };
    pollTimer = setTimeout(loop, cepat);
    A._stopPoll = () => { berhenti = true; clearTimeout(pollTimer); };
    document.addEventListener('visibilitychange', A._vis = () => { if (document.visibilityState === 'visible') { aktifTerakhir = Date.now(); fn(); } });
  };
  A.hentiPoll = () => { if (A._stopPoll) A._stopPoll(); if (A._vis) document.removeEventListener('visibilitychange', A._vis); A._stopPoll = A._vis = null; };

  // ---------- data anggota ----------
  A.M = null;
  A.muatAnggota = async (k) => {
    const r = await A.get('member', { k });
    if (!r.success) { const e = new Error(r.message || 'Tautan tidak valid.'); e.valid = true; throw e; }
    A.M = { k, ver: r.ver, me: r.me, arisan: r.arisan };
    try { localStorage.setItem('arisan-m-' + k, JSON.stringify(A.M)); } catch (e) {}
    A.emit('data'); return A.M;
  };
  A.cacheAnggota = (k) => { try { const c = JSON.parse(localStorage.getItem('arisan-m-' + k) || 'null'); if (c && c.k === k) A.M = c; } catch (e) {} return A.M; };
})();
