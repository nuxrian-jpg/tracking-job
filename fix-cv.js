const fs = require('fs');

// 1. Perbaiki server.js (tambahkan limit 25MB & route upload base64 yang aman)
let srv = fs.readFileSync('server.js', 'utf8');
srv = srv.replace('app.use(express.json());', 'app.use(express.json({ limit: "25mb" }));');
srv = srv.replace("app.post('/api/upload-cv'", "app.post('/api/upload-cv-old'");

const newRoute = `
app.post('/api/upload-cv', (req, res) => {
  try {
    const db = loadDB();
    if (!db.currentUser) return res.json({ ok: false, msg: 'Sesi habis, silakan login ulang.' });
    const { name, base64 } = req.body;
    if (!name || !base64) return res.json({ ok: false, msg: 'File kosong atau gagal dibaca.' });
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
    const cleanB64 = base64.split(',').pop();
    const safeName = Date.now() + '-' + name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = 'uploads/' + safeName;
    fs.writeFileSync(filePath, Buffer.from(cleanB64, 'base64'));
    db.users[db.currentUser].cvName = name;
    db.users[db.currentUser].cvPath = filePath;
    saveDB(db);
    res.json({ ok: true, cvName: name });
  } catch (e) {
    res.json({ ok: false, msg: e.message });
  }
});
`;
srv = srv.replace('app.listen(', newRoute + '\napp.listen(');
fs.writeFileSync('server.js', srv);

// 2. Perbaiki public/index.html (ganti fungsi upCV menjadi FileReader)
let html = fs.readFileSync('public/index.html', 'utf8');
html = html.replace('accept=".pdf"', '');
html = html.replace('async function upCV()', 'async function upCV_old()');

const newJs = `
async function upCV() {
  const f = document.getElementById('cvFile').files[0];
  if (!f) return alert('Pilih file PDF dari HP kamu terlebih dahulu!');
  const reader = new FileReader();
  reader.onload = async function() {
    try {
      const resp = await fetch('/api/upload-cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: f.name, base64: reader.result })
      });
      const d = await resp.json();
      alert(d.ok ? 'BERHASIL! CV tersimpan: ' + d.cvName : 'Gagal: ' + (d.msg || 'Error'));
      load();
    } catch (err) {
      alert('Error jaringan: ' + err.message);
    }
  };
  reader.readAsDataURL(f);
}
`;
html = html.replace('</script>', newJs + '\n</script>');
fs.writeFileSync('public/index.html', html);
console.log('SUKSES DIPERBAIKI!');
