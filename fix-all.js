const fs = require('fs');

// 1. Pastikan database.json valid & memiliki oauth
let db = fs.existsSync('database.json') ? JSON.parse(fs.readFileSync('database.json')) : { oauth: {}, currentUser: null, users: {} };
if (!db.users) db.users = {};
fs.writeFileSync('database.json', JSON.stringify(db, null, 2));

// 2. Perbaiki route upload-cv di server.js
let s = fs.readFileSync('server.js', 'utf8');
s = s.replace(/app\.use\(express\.json\([^\)]*\)\);/, 'app.use(express.json({limit:"25mb"}));');
s = s.replace(/app\.post\(['"]\/api\/upload-cv['"][\s\S]*?\}\);/, `app.post('/api/upload-cv', (req, res) => {
  try {
    const db = loadDB();
    if (!db.currentUser) return res.json({ ok: false, msg: 'Silakan login ulang' });
    const { name, base64 } = req.body;
    if (!name || !base64) return res.json({ ok: false, msg: 'File kosong' });
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
    const filePath = 'uploads/' + Date.now() + '-' + name.replace(/[^a-zA-Z0-9._-]/g, '_');
    fs.writeFileSync(filePath, Buffer.from(base64.split(',').pop(), 'base64'));
    db.users[db.currentUser].cvName = name;
    db.users[db.currentUser].cvPath = filePath;
    saveDB(db);
    res.json({ ok: true, cvName: name });
  } catch (e) { res.json({ ok: false, msg: e.message }); }
});`);
fs.writeFileSync('server.js', s);

// 3. Perbaiki fungsi upCV di public/index.html tanpa merusak fungsi load()
let h = fs.readFileSync('public/index.html', 'utf8');
h = h.replace('accept=".pdf"', '');
h = h.replace(/async function upCV\(\)[\s\S]*?async function testGmail/, `async function upCV() {
  const f = document.getElementById('cvFile').files[0];
  if (!f) return alert('Pilih file PDF terlebih dahulu!');
  const r = new FileReader();
  r.onload = async () => {
    const res = await fetch('/api/upload-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: f.name, base64: r.result })
    });
    const d = await res.json();
    alert(d.ok ? 'BERHASIL! CV tersimpan: ' + d.cvName : 'Gagal: ' + (d.msg || 'Error'));
    load();
  };
  r.readAsDataURL(f);
}
async function testGmail`);
fs.writeFileSync('public/index.html', h);
console.log('SEMUA SIAP!');
