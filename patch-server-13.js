const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

s = s.replace(
  "const realRes = await loginRealPortal(portal, email || u.email, password, log);",
  "const realRes = await loginRealPortal(portal, email || u.email, password, log, !!modeGoogle);"
);
s = s.replace("Memindai 7 platform", "Memindai 13 platform");

fs.writeFileSync('server.js', s);
console.log('SERVER & ENGINE 13 PLATFORM SIAP!');
