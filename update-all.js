const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');
s = "const { SEMUA_BIDANG, deteksiKotaTepat, cekWilayahSesuai, susunSuratOtomatis } = require('./smart-writer');\n" + s;

s = s.replace("const kwList = (u.keywords || 'Admin').split(',').map(x => x.trim()).filter(Boolean);",
  "const rawKw = (u.keywords || '').trim(); const isAllKw = !rawKw || rawKw.toLowerCase() === 'semua' || rawKw.toLowerCase() === 'all'; const kwList = isAllKw ? SEMUA_BIDANG : rawKw.split(',').map(x => x.trim()).filter(Boolean);");

s = s.replace("const areaList = WILAYAH_MAP[targetLoc.toLowerCase()] || [targetLoc];",
  "const areaList = (!targetLoc || targetLoc.toLowerCase() === 'semua') ? ['Indonesia'] : targetLoc.split(',').map(x => x.trim()).filter(Boolean);");

s = s.replace("if (!cekLokasiCocok(j.jobLoc, targetLoc)) {", "if (!cekWilayahSesuai(j.jobLoc, targetLoc)) {");
s = s.replace("if (!kwList.some(k => j.title.toLowerCase().includes(k.toLowerCase()))) {", "if (!isAllKw && !kwList.some(k => j.title.toLowerCase().includes(k.toLowerCase()))) {");

s = s.replace("await sendMail(u, em[0], `Lamaran Kerja: ${j.title} - ${u.name}`, rakitSurat(u, j.company, j.title));",
  "const kotaSurat = deteksiKotaTepat(j.jobLoc, targetLoc); await sendMail(u, em[0], `Lamaran Kerja: ${j.title} - ${u.name}`, susunSuratOtomatis(u, j.company, j.title, kotaSurat));");

s = s.replace("rakitSurat(u, 'PT Contoh Sejahtera', (u.keywords || 'Staff').split(',')[0].trim())",
  "susunSuratOtomatis(u, 'PT Contoh Sejahtera', (u.keywords && u.keywords.toLowerCase() !== 'semua' ? u.keywords.split(',')[0].trim() : 'Data Entry'), deteksiKotaTepat(u.location, u.location))");

fs.writeFileSync('server.js', s);

let h = fs.readFileSync('public/index.html', 'utf8');
h = h.replace(/placeholder="Posisi incaran[^"]*"/, 'placeholder="Posisi (ketik posisi atau ketik SEMUA untuk semua bidang pekerjaan)"');
h = h.replace(/placeholder="Kota penempatan[^"]*"/, 'placeholder="Kota/Kabupaten (misal: Malang, Surabaya atau ketik SEMUA se-Indonesia)"');
fs.writeFileSync('public/index.html', h);
console.log('SEMUA KOTA, BIDANG & PENYUSUN SURAT PINTAR AKTIF!');
