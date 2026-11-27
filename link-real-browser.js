const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

s = "const { loginRealPortal, lamarRealDiBrowser } = require('./real-browser');\n" + s;

// Sambungkan proses login di tab Akun App ke Chromium sungguhan
s = s.replace(
  "const hasil = await loginLangsungPortal(portal, email || u.email, password, modeGoogle, u.accessToken);",
  "const realRes = await loginRealPortal(portal, email || u.email, password, log); const hasil = realRes.ok ? { ok: true, cookie: 'chromium_session_active', metode: (modeGoogle ? 'Google SSO' : 'Email') + ' (' + realRes.cookieCount + ' sesi tersimpan)' } : { ok: false, msg: realRes.msg };"
);

// Sambungkan proses melamar AI ke Chromium sungguhan
s = s.replace(
  "const resPortal = await lamarKeAkunPortal(j, u, suratFinal);",
  "const resPortal = await lamarRealDiBrowser(j, u, suratFinal, log);"
);

fs.writeFileSync('server.js', s);
console.log('MESIN BROWSER CHROMIUM SUNGGUHAN AKTIF!');
