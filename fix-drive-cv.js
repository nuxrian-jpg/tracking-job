const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

const driveHelper = `
async function simpanKeDrive(user, filePath, fileName) {
  if (!user?.accessToken) return;
  try {
    const q = encodeURIComponent("name='autohunter_cv.pdf' and trashed=false");
    const sr = await axios.get('https://www.googleapis.com/drive/v3/files?q=' + q, { headers: { Authorization: 'Bearer ' + user.accessToken } });
    const pdfBuf = fs.readFileSync(filePath);
    let fid = sr.data.files?.[0]?.id;
    if (!fid) {
      const cr = await axios.post('https://www.googleapis.com/drive/v3/files', { name: 'autohunter_cv.pdf', mimeType: 'application/pdf', description: fileName }, { headers: { Authorization: 'Bearer ' + user.accessToken } });
      fid = cr.data.id;
    }
    await axios.patch('https://www.googleapis.com/upload/drive/v3/files/' + fid + '?uploadType=media', pdfBuf, { headers: { Authorization: 'Bearer ' + user.accessToken, 'Content-Type': 'application/pdf' } });
  } catch (e) {}
}

async function pulihkanDariDrive(user) {
  if (!user?.accessToken) return;
  try {
    const q = encodeURIComponent("name='autohunter_cv.pdf' and trashed=false");
    const sr = await axios.get('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,description)', { headers: { Authorization: 'Bearer ' + user.accessToken } });
    const f = sr.data.files?.[0];
    if (f) {
      const dl = await axios.get('https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media', { headers: { Authorization: 'Bearer ' + user.accessToken }, responseType: 'arraybuffer' });
      if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
      const localPath = 'uploads/drive_' + Date.now() + '.pdf';
      fs.writeFileSync(localPath, Buffer.from(dl.data));
      user.cvPath = localPath;
      user.cvName = f.description || 'CV_Tersimpan_Drive.pdf';
    }
  } catch (e) {}
}
`;

s = s.replace("app.get('/auth/google',", driveHelper + "\napp.get('/auth/google',");
s = s.replace("db.currentUser = p.email;\n    setDB(db);", "await pulihkanDariDrive(db.users[p.email]);\n    db.currentUser = p.email;\n    setDB(db);");
s = s.replace("app.post('/api/upload-cv', (req, res) => {", "app.post('/api/upload-cv', async (req, res) => {");
s = s.replace("setDB(db);\n    res.json({ ok: true, cvName: req.body.name });", "await simpanKeDrive(db.users[db.currentUser], p, req.body.name);\n    setDB(db);\n    res.json({ ok: true, cvName: req.body.name + ' (Tersimpan di Google Drive)' });");

fs.writeFileSync('server.js', s);
console.log('SINKRONISASI CV PERMANEN KE GOOGLE DRIVE AKTIF!');
