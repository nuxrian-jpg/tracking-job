const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

// 1. Hapus kolom "Urutan berdasarkan"
h = h.replace(/<div class="f-sec">\s*<div class="f-title">Urutan berdasarkan<\/div>[\s\S]*?<\/div>\s*/g, '');

// 2. Bersihkan referensi fUrutan di JavaScript agar tombol Simpan & Atur ulang berjalan normal
h = h.replace(/fUrutan\.value\s*=\s*'relevan';\s*/g, '');
h = h.replace(/fUrutan\.value\s*=\s*f\.urutan\s*\|\|\s*'relevan';\s*/g, '');
h = h.replace(/urutan:\s*fUrutan\.value,\s*/g, '');

// 3. Perbarui label Benefit
h = h.replace(
  /grpBenefit:\s*\[[^\]]*\]/,
  "grpBenefit: ['BPJS Kesehatan', 'THR / Bonus', 'Makan siang', 'Jaminan Hari Tua (JHT)']"
);

fs.writeFileSync('public/index.html', h);
console.log('FILTER BERHASIL DIPERBARUI!');
