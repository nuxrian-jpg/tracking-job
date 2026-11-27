const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

const blokirCheck = `
      const hindariList = (u.filters && u.filters.hindari) ? u.filters.hindari : [];
      if (hindariList.some(h => j.title.toLowerCase().includes(h.toLowerCase()))) {
        log('Lewati (Pekerjaan tidak disukai): ' + j.fullTitle);
        continue;
      }
`;

s = s.replace(
  "if (!isAllKw && !kwList.some(k => j.title.toLowerCase().includes(k.toLowerCase()))) {",
  blokirCheck + "\n      if (!isAllKw && !kwList.some(k => j.title.toLowerCase().includes(k.toLowerCase()))) {"
);

s = s.replace(
  "const gagalFilter = cekFilterLengkap(desc, j.title, u);",
  "if (hindariList.some(h => desc.includes(h.toLowerCase()))) { log('Lewati (Deskripsi memuat pekerjaan tidak disukai): ' + j.fullTitle); continue; }\n        const gagalFilter = cekFilterLengkap(desc, j.title, u);"
);

fs.writeFileSync('server.js', s);
console.log('FILTER PEKERJAAN YANG TIDAK DISUKAI AKTIF DI SERVER!');
