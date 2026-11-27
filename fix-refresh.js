const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

const refreshFn = `
async function pastikanTokenValid(db, email) {
  const u = db.users[email];
  if (!u || !u.refreshToken) return;
  try {
    const r = await axios.post('https://oauth2.googleapis.com/token', {
      client_id: db.oauth.googleId,
      client_secret: db.oauth.googleSecret,
      refresh_token: u.refreshToken,
      grant_type: 'refresh_token'
    });
    if (r.data.access_token) {
      u.accessToken = r.data.access_token;
      setDB(db);
    }
  } catch (e) {}
}
`;

s = s.replace("const setDB = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));", "const setDB = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));\n" + refreshFn);
s = s.replace("db.users[p.email].accessToken = t.data.access_token;", "db.users[p.email].accessToken = t.data.access_token;\n    if (t.data.refresh_token) db.users[p.email].refreshToken = t.data.refresh_token;");
s = s.replace("async function sendMail(user, to, sub, text) {", "async function sendMail(user, to, sub, text) {\n  const dbTmp = getDB(); await pastikanTokenValid(dbTmp, user.email); user.accessToken = dbTmp.users[user.email].accessToken;");
s = s.replace("async function simpanKeDrive(user, filePath, fileName) {", "async function simpanKeDrive(user, filePath, fileName) {\n  const dbTmp = getDB(); await pastikanTokenValid(dbTmp, user.email); user.accessToken = dbTmp.users[user.email].accessToken;");

fs.writeFileSync('server.js', s);
console.log('AUTO-REFRESH TOKEN GOOGLE AKTIF!');
