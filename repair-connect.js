const fs = require('fs');

let db = { oauth: { googleId: '', googleSecret: '' }, users: {}, currentUser: null, botRunning: false };
for (const f of ['database.json', 'database.backup.json']) {
  try {
    if (fs.existsSync(f)) {
      const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (parsed && typeof parsed === 'object') { db = Object.assign(db, parsed); break; }
    }
  } catch (e) {}
}
if (!db.oauth) db.oauth = { googleId: '', googleSecret: '' };
if (!db.users) db.users = {};
fs.writeFileSync('database.json', JSON.stringify(db, null, 2));
fs.writeFileSync('database.backup.json', JSON.stringify(db, null, 2));

if (!fs.existsSync('wa-client.js')) {
  fs.writeFileSync('wa-client.js', `
let state = { status: 'disconnected', phone: '', pairingCode: '' };
module.exports = {
  getWaState: () => state,
  mintaKodePairingWa: async () => ({ ok: false, msg: 'Silakan tautkan ulang nomor WhatsApp' }),
  kirimLamaranWa: async () => false,
  putusWa: async () => { state = { status: 'disconnected', phone: '', pairingCode: '' }; }
};`);
}

let srv = fs.readFileSync('server.js', 'utf8');
srv = srv.replace(/app\.listen\(3000,\s*\(\)\s*=>/g, "app.listen(3000, '0.0.0.0', () =>");
srv = srv.replace(
  /function getDB\(\)\s*\{[\s\S]*?\n\}/,
  `function getDB() {
  try { return JSON.parse(fs.readFileSync(DB, 'utf8')); }
  catch (e) {
    try {
      if (fs.existsSync(DB_BAK)) {
        const bak = JSON.parse(fs.readFileSync(DB_BAK, 'utf8'));
        fs.writeFileSync(DB, JSON.stringify(bak, null, 2));
        return bak;
      }
    } catch (e2) {}
    const def = { oauth: { googleId: '', googleSecret: '' }, users: {}, currentUser: null, botRunning: false };
    fs.writeFileSync(DB, JSON.stringify(def, null, 2));
    return def;
  }
}`
);
fs.writeFileSync('server.js', srv);
console.log('PERBAIKAN SELESAI');
