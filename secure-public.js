const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

if (!s.includes('***TERSIMPAN***')) {
  const guardMiddleware = `
app.use((req, res, next) => {
  if (req.path === '/api/settings' && req.body && req.body.aiConfig) {
    try {
      const db = getDB();
      const cur = (db.currentUser && db.users && db.users[db.currentUser]?.aiConfig) || db.defaultAiConfig || {};
      for (const k of ['geminiKey', 'claudeKey', 'openrouterKey', 'joobleKey']) {
        if (req.body.aiConfig[k] === '***TERSIMPAN***') req.body.aiConfig[k] = cur[k] || '';
      }
    } catch (e) {}
  }
  if (req.path === '/api/status') {
    const origJson = res.json.bind(res);
    res.json = (data) => {
      try {
        const clone = JSON.parse(JSON.stringify(data));
        const mask = (cfg) => {
          if (!cfg) return;
          for (const k of ['geminiKey', 'claudeKey', 'openrouterKey', 'joobleKey']) {
            if (cfg[k]) cfg[k] = '***TERSIMPAN***';
          }
        };
        if (clone.user) mask(clone.user.aiConfig);
        if (clone.defaultAiConfig) mask(clone.defaultAiConfig);
        if (clone.users) Object.values(clone.users).forEach(u => mask(u.aiConfig));
        return origJson(clone);
      } catch (e) { return origJson(data); }
    };
  }
  next();
});
`;
  s = s.replace("app.get('/api/status'", guardMiddleware + "\napp.get('/api/status'");
  fs.writeFileSync('server.js', s);
}
console.log('PELINDUNG KUNCI API PUBLIK AKTIF!');
