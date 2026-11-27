const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

// 1. Ubah judul kartu menjadi "WhatsApp" saja
h = h.replace(/WhatsApp Khusus HRD[^<]*/g, 'WhatsApp');
h = h.replace(/WhatsApp HRD[^<]*/g, 'WhatsApp');

// 2. Kembalikan input nomor telepon menjadi terlihat jelas & bisa diisi nomor apa saja
h = h.replace('type="password" id="inpWaPhone"', 'type="tel" id="inpWaPhone"');
h = h.replace(/placeholder="Nomor WhatsApp[^"]*"/g, 'placeholder="Masukkan nomor WhatsApp (misal: 08123456789)"');

// 3. Tampilkan nomor telepon yang terhubung di status
h = h.replace(
  "waStatusText.innerText='✓ Terhubung (Nomor Privat)';",
  "waStatusText.innerText='✓ Terhubung (+'+d.wa.phone+')';"
);

fs.writeFileSync('public/index.html', h);
console.log('WHATSAPP SEMUA NOMOR SIAP DIGUNAKAN!');
