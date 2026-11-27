const fs = require('fs');

// 1. Tambahkan API /api/portal-connect & /api/portal-disconnect ke server.js
let s = fs.readFileSync('server.js', 'utf8');
s = "const { loginLangsungPortal } = require('./portal-login');\n" + s;

const apiRoutes = `
app.post('/api/portal-connect', async (req, res) => {
  const db = getDB();
  if (!db.currentUser) return res.json({ ok: false, msg: 'Silakan login ulang' });
  const u = db.users[db.currentUser];
  const { portal, email, password, modeGoogle } = req.body;
  const hasil = await loginLangsungPortal(portal, email || u.email, password, modeGoogle, u.accessToken);
  if (!hasil.ok) return res.json({ ok: false, msg: hasil.msg });
  if (!u.portalCookies) u.portalCookies = {};
  if (!u.portalMeta) u.portalMeta = {};
  u.portalCookies[portal] = hasil.cookie;
  u.portalMeta[portal] = { email: email || u.email, metode: hasil.metode, waktu: new Date().toLocaleDateString('id-ID') };
  setDB(db);
  res.json({ ok: true, msg: portal + ' berhasil ditautkan via ' + hasil.metode });
});

app.post('/api/portal-disconnect', (req, res) => {
  const db = getDB();
  if (!db.currentUser) return res.json({ ok: false });
  const u = db.users[db.currentUser];
  if (u.portalCookies) delete u.portalCookies[req.body.portal];
  if (u.portalMeta) delete u.portalMeta[req.body.portal];
  setDB(db);
  res.json({ ok: true });
});
`;
s = s.replace("app.post('/api/settings',", apiRoutes + "\napp.post('/api/settings',");
fs.writeFileSync('server.js', s);

// 2. Perbarui UI public/index.html dengan 5 tab bersih (Agen AI | Akun App | Filter | CV & Surat | Riwayat)
let h = fs.readFileSync('public/index.html', 'utf8');

h = h.replace(
  "grid-template-columns:repeat(4,1fr)",
  "grid-template-columns:repeat(5,1fr)"
);

h = h.replace(
  `<div class="tabs">
        <div class="tab active" onclick="tab('t1',this)">Agen AI</div>
        <div class="tab" onclick="tab('tFilter',this)">Filter Loker</div>
        <div class="tab" onclick="tab('t2',this)">CV & Surat</div>
        <div class="tab" onclick="tab('t3',this)">Riwayat</div>
      </div>`,
  `<div class="tabs">
        <div class="tab active" onclick="tab('t1',this)">Agen AI</div>
        <div class="tab" onclick="tab('tAkun',this)">Akun App</div>
        <div class="tab" onclick="tab('tFilter',this)">Filter</div>
        <div class="tab" onclick="tab('t2',this)">CV & Surat</div>
        <div class="tab" onclick="tab('t3',this)">Riwayat</div>
      </div>`
);

// Hapus kartu lama di tab CV & Surat dan ganti dengan Tab Khusus Akun App
h = h.replace(/<div class="card">\s*<b>3\. Koneksi Akun 7 Aplikasi[\s\S]*?Hubungkan Akun Aplikasi Ini<\/button>\s*<\/div>/, '');

const tabAkunHtml = `
      <!-- TAB BARU: KONEKSI AKUN APLIKASI PENCARI KERJA -->
      <div id="tAkun" class="card" style="display:none">
        <div style="margin-bottom:12px">
          <b style="font-size:16px">Tautkan Akun Aplikasi Loker</b>
          <div style="font-size:12px;color:var(--muted);margin-top:3px">Login dengan akun Google atau Email tiap aplikasi agar AI otomatis melamar memakai profilmu.</div>
        </div>
        <div id="listAppRows"></div>
      </div>

      <!-- MODAL LOGIN APLIKASI -->
      <div id="loginAppModal" class="modal" style="background:rgba(9,13,22,.96);justify-content:center;padding:18px">
        <div class="card" style="max-width:420px;width:100%;margin:0 auto">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <b id="mAppTitle" style="font-size:16px">Login Aplikasi</b>
            <span style="font-size:20px;cursor:pointer;padding:0 6px" onclick="loginAppModal.style.display='none'">✕</span>
          </div>
          <p style="font-size:12px;color:var(--muted);margin:0 0 14px 0">Pilih cara masuk ke akun <b id="mAppNameSub" style="color:#fff"></b> yang kamu gunakan:</p>
          <button class="btn-google" style="margin-bottom:12px" onclick="connectAppGoogle()">
            <span style="font-weight:800;color:#4285F4">G</span> Lanjutkan dengan Google (<span id="mGoogleMail"></span>)
          </button>
          <div style="text-align:center;font-size:11px;color:var(--muted);margin-bottom:12px">— ATAU MASUK DENGAN EMAIL & SANDI —</div>
          <input type="email" id="mAppEmail" placeholder="Email akun aplikasi...">
          <input type="password" id="mAppPass" placeholder="Kata sandi aplikasi...">
          <button class="btn-p" onclick="connectAppEmail()">Masuk & Tautkan Akun</button>
        </div>
      </div>
`;

h = h.replace('<!-- TAB 1: AGEN AI -->', tabAkunHtml + '\n      <!-- TAB 1: AGEN AI -->');
h = h.replace("['t1','tFilter','t2','t3']", "['t1','tAkun','tFilter','t2','t3']");

const jsAkunRows = `
    const APPS_UI = [
      { name: 'KitaLulus', color: '#f97316', icon: 'KL' },
      { name: 'JobStreet', color: '#e11d48', icon: 'JS' },
      { name: 'Glints TapLoker', color: '#0284c7', icon: 'GL' },
      { name: 'LinkedIn', color: '#2563eb', icon: 'in' },
      { name: 'SIAPkerja', color: '#0d9488', icon: 'SK' },
      { name: 'Dealls Jobs', color: '#7c3aed', icon: 'DL' },
      { name: 'Cari Lowongan', color: '#4b5563', icon: 'CL' }
    ];
    let currentTargetApp = '', cachedUserEmail = '', portalMetaCache = {};

    function renderAppRows() {
      if (!document.getElementById('listAppRows')) return;
      listAppRows.innerHTML = APPS_UI.map(app => {
        const meta = portalMetaCache[app.name];
        const linked = !!meta;
        return \`<div style="display:flex;align-items:center;justify-content:space-between;padding:12px;background:#090d16;border:1px solid \${linked?'#10b981':'#1f2937'};border-radius:12px;margin-bottom:9px">
          <div style="display:flex;align-items:center;gap:11px">
            <div style="width:38px;height:38px;border-radius:10px;background:\${app.color};color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0">\${app.icon}</div>
            <div>
              <div style="font-weight:700;font-size:13px">\${app.name}</div>
              <div style="font-size:11px;color:\${linked?'#10b981':'#9ca3af'}">\${linked ? '✓ Terhubung (' + meta.metode + ')' : 'Belum ditautkan'}</div>
            </div>
          </div>
          \${linked
            ? \`<button onclick="disconnectApp('\${app.name}')" style="width:auto;padding:7px 11px;background:#1f2937;color:#f87171;font-size:11px">Putus</button>\`
            : \`<button onclick="openAppLogin('\${app.name}')" style="width:auto;padding:7px 13px;background:#7c3aed;color:#fff;font-size:12px">Login</button>\`
          }
        </div>\`;
      }).join('');
    }

    function openAppLogin(name) {
      currentTargetApp = name;
      mAppTitle.innerText = 'Hubungkan ' + name;
      mAppNameSub.innerText = name;
      mGoogleMail.innerText = cachedUserEmail;
      mAppEmail.value = cachedUserEmail;
      mAppPass.value = '';
      loginAppModal.style.display = 'flex';
    }

    async function connectAppGoogle() {
      const r = await (await fetch('/api/portal-connect', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ portal: currentTargetApp, email: cachedUserEmail, modeGoogle: true })
      })).json();
      alert(r.msg);
      loginAppModal.style.display = 'none';
      load();
    }

    async function connectAppEmail() {
      if (!mAppEmail.value || !mAppPass.value) return alert('Isi email dan kata sandi terlebih dahulu!');
      const r = await (await fetch('/api/portal-connect', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ portal: currentTargetApp, email: mAppEmail.value, password: mAppPass.value, modeGoogle: false })
      })).json();
      alert(r.msg);
      if (r.ok) { loginAppModal.style.display = 'none'; load(); }
    }

    async function disconnectApp(name) {
      await fetch('/api/portal-disconnect', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ portal: name })
      });
      load();
    }
`;

h = h.replace('async function load(){', jsAkunRows + '\n    async function load(){');
h = h.replace('uEmail.innerText = d.user.email;', 'uEmail.innerText = d.user.email; cachedUserEmail = d.user.email; portalMetaCache = d.user.portalMeta || {}; renderAppRows();');

fs.writeFileSync('public/index.html', h);
console.log('TAB AKUN APP DENGAN LOGIN GOOGLE & EMAIL SIAP!');
