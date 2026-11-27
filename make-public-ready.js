const fs = require('fs');

// 1. Update server.js untuk Multi-User Session & Port Cloud (process.env.PORT)
let s = fs.readFileSync('server.js', 'utf8');

if (!s.includes('AsyncLocalStorage')) {
  s = `const { AsyncLocalStorage } = require('async_hooks');\nconst sessionStore = new AsyncLocalStorage();\n` + s;
}

s = s.replace(/const PORT = process\.env\.PORT \|\| 3000;\n?/g, '');
s = s.replace(
  /app\.listen\(3000,\s*(?:'0\.0\.0\.0',\s*)?\(\)\s*=>/g,
  "const PORT = process.env.PORT || 3000;\napp.listen(PORT, '0.0.0.0', () =>"
);

if (!s.includes('sessionStore.run')) {
  s = s.replace(
    "app.use(express.json());",
    `app.use(express.json());
app.use('/api', (req, res, next) => {
  const sess = String(req.headers['x-user-session'] || req.query.session || '').trim().toLowerCase();
  sessionStore.run(sess || null, next);
});`
  );
}

s = s.replace(
  /function getDB\(\)\s*\{[\s\S]*?\n\}/,
  `function getDB() {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(DB, 'utf8')); }
  catch (e) {
    try { raw = JSON.parse(fs.readFileSync(DB_BAK, 'utf8')); }
    catch (e2) { raw = { oauth: { googleId: '', googleSecret: '' }, users: {}, currentUser: null, botRunning: false }; }
  }
  const activeSess = sessionStore.getStore();
  if (activeSess !== undefined) {
    raw.currentUser = (activeSess && raw.users && raw.users[activeSess]) ? activeSess : null;
  }
  return raw;
}`
);

s = s.replace(
  /res\.redirect\('\/'\);/g,
  "res.redirect(req.user?.email ? '/?login_user=' + encodeURIComponent(req.user.email) : '/');"
);

fs.writeFileSync('server.js', s);

// 2. Update public/index.html agar tiap pengunjung memakai sesi browser masing-masing
let h = fs.readFileSync('public/index.html', 'utf8');
if (!h.includes('tj_session_email')) {
  const sessionHelper = `
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('login_user')) {
      localStorage.setItem('tj_session_email', urlParams.get('login_user').trim().toLowerCase());
      window.history.replaceState({}, '', '/');
    }
    function getSessionHeaders(extra = {}) {
      const em = localStorage.getItem('tj_session_email') || '';
      return Object.assign({ 'x-user-session': em }, extra);
    }
  `;
  h = h.replace('<script>', '<script>\n' + sessionHelper);
  h = h.replace(
    /async function apiCall\(url,\s*opt\s*=\s*\{\}\)\s*\{/,
    `async function apiCall(url, opt = {}) {
      opt.headers = getSessionHeaders(opt.headers || {});`
  );
  h = h.replace(
    /fetch\('\/api\/upload-cv',\s*\{\s*method:\s*'POST',\s*body:\s*fd\s*\}\)/g,
    "fetch('/api/upload-cv', { method: 'POST', headers: getSessionHeaders(), body: fd })"
  );
  h = h.replace(
    "await apiCall('/api/local-login', {",
    "localStorage.setItem('tj_session_email', email.toLowerCase());\n      await apiCall('/api/local-login', {"
  );
  h = h.replace(
    "await apiCall('/api/logout', { method: 'POST' });",
    "localStorage.removeItem('tj_session_email');\n      await apiCall('/api/logout', { method: 'POST' });"
  );
  fs.writeFileSync('public/index.html', h);
}
console.log('MODE PUBLIK MULTI-USER SIAP!');
