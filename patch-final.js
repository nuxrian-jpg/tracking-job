const fs = require('fs');

let s = fs.readFileSync('server.js', 'utf8');
if (!s.includes('/api/local-login')) {
  const localAuthRoutes = `
app.post('/api/local-login', (req, res) => {
  const db = getDB();
  const email = (req.body.email || 'pelamar@gmail.com').trim();
  const name = (req.body.name || email.split('@')[0] || 'Pelamar').trim();
  if (!db.users) db.users = {};
  if (!db.users[email]) db.users[email] = { email, name, picture: '', history: [], cvs: [] };
  db.users[email].name = name;
  db.currentUser = email;
  setDB(db);
  res.json({ ok: true });
});

app.post('/api/save-oauth', (req, res) => {
  const db = getDB();
  db.oauth = {
    googleId: (req.body.googleId || '').trim(),
    googleSecret: (req.body.googleSecret || '').trim()
  };
  setDB(db);
  res.json({ ok: true });
});
`;
  s = s.replace("app.post('/api/logout'", localAuthRoutes + "\napp.post('/api/logout'");
  fs.writeFileSync('server.js', s);
}

let h = fs.readFileSync('public/index.html', 'utf8');
if (!h.includes('inpLocalEmail')) {
  const oldLoginBtn = `Masuk dengan Google
      </button>`;
  const newLoginExtras = `Masuk dengan Google
      </button>
      <div style="margin:14px 0;font-size:11px;color:#94a3b8;font-weight:700">— ATAU MASUK LANGSUNG —</div>
      <input type="text" id="inpLocalName" placeholder="Nama Lengkap Pelamar">
      <input type="email" id="inpLocalEmail" placeholder="Alamat Email Anda (contoh: nama@gmail.com)">
      <button type="button" class="btn-b" onclick="localLogin()">Masuk ke Aplikasi</button>`;
  h = h.replace(oldLoginBtn, newLoginExtras);

  const localLoginFn = `
    async function localLogin() {
      const email = inpLocalEmail.value.trim() || 'pelamar@gmail.com';
      const name = inpLocalName.value.trim() || email.split('@')[0];
      await apiCall('/api/local-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email })
      });
      load();
    }
  `;
  h = h.replace('function loginGoogle()', localLoginFn + '\n    function loginGoogle()');
  fs.writeFileSync('public/index.html', h);
}
console.log('PATCH FINAL BERHASIL!');
