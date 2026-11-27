const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

// Ganti route /api/upload-cv secara bersih menggunakan pemotongan posisi fungsi
const startIdx = s.indexOf("app.post('/api/upload-cv'");
const endIdx = s.indexOf("app.post('/api/test-gmail'");

if (startIdx !== -1 && endIdx !== -1) {
  const cleanUploadRoute = `app.post('/api/upload-cv', async (req, res) => {
  try {
    const db = getDB();
    if (!db.currentUser) return res.json({ ok: false, msg: 'Sesi habis, silakan login ulang.' });
    if (!req.body || !req.body.base64) return res.json({ ok: false, msg: 'File PDF tidak terbaca.' });
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
    const safeEmail = db.currentUser.replace(/[^a-zA-Z0-9]/g, '_');
    const p = 'uploads/cv_' + safeEmail + '.pdf';
    fs.writeFileSync(p, Buffer.from(req.body.base64.split(',').pop(), 'base64'));
    db.users[db.currentUser].cvName = req.body.name || 'CV.pdf';
    db.users[db.currentUser].cvPath = p;
    setDB(db);
    let driveStatus = 'Lokal HP';
    try {
      await simpanKeDrive(db.users[db.currentUser], p, req.body.name || 'CV.pdf');
      driveStatus = 'Google Drive Cloud';
    } catch (e) {}
    res.json({ ok: true, cvName: (req.body.name || 'CV.pdf') + ' [' + driveStatus + ']' });
  } catch (e) {
    res.json({ ok: false, msg: e.message });
  }
});

`;
  s = s.slice(0, startIdx) + cleanUploadRoute + s.slice(endIdx);
}

// Pastikan saat /api/status dipanggil, jika cvPath hilang tapi ada di Drive, otomatis dipulihkan
s = s.replace(
  "app.get('/api/status', (req, res) => {",
  "app.get('/api/status', async (req, res) => {"
);
s = s.replace(
  "const db = getDB();",
  "const db = getDB(); if (db.currentUser && db.users[db.currentUser] && (!db.users[db.currentUser].cvPath || !fs.existsSync(db.users[db.currentUser].cvPath))) { await pulihkanDariDrive(db.users[db.currentUser]); setDB(db); }"
);

fs.writeFileSync('server.js', s);
console.log('PENYIMPANAN CV PERMANEN (LOKAL + GOOGLE DRIVE) BERHASIL DIPERBAIKI!');
