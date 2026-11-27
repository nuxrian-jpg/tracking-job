const fs = require('fs');

// 1. Hapus nomor dari surat lamaran otomatis di smart-writer.js
if (fs.existsSync('smart-writer.js')) {
  let sw = fs.readFileSync('smart-writer.js', 'utf8');
  sw = sw.replace('\\nNo. HP/WhatsApp: 0851-9624-1349', '').replace(/0851-9624-1349/g, '');
  fs.writeFileSync('smart-writer.js', sw);
}

// 2. Hapus tampilan nomor & sensor kolom input di public/index.html
if (fs.existsSync('public/index.html')) {
  let h = fs.readFileSync('public/index.html', 'utf8');
  h = h.replace(/WhatsApp Khusus HRD \(0851-9624-1349\)/g, 'WhatsApp Khusus HRD');
  h = h.replace(/value="0851-9624-1349"/g, 'value=""');
  h = h.replace(/type="tel" id="inpWaPhone"/g, 'type="password" id="inpWaPhone"');
  h = h.replace("waStatusText.innerText='✓ Terhubung (+'+d.wa.phone+')';", "waStatusText.innerText='✓ Terhubung (Nomor Privat)';");
  h = h.replace(/0851-9624-1349/g, '');
  fs.writeFileSync('public/index.html', h);
}

// 3. Hapus catatan nomor mentah di database.json
if (fs.existsSync('database.json')) {
  const db = JSON.parse(fs.readFileSync('database.json', 'utf8'));
  delete db.hrdWaNumber;
  if (db.users) {
    Object.values(db.users).forEach(u => {
      delete u.hrdWaNumber;
      delete u.waPhone;
    });
  }
  fs.writeFileSync('database.json', JSON.stringify(db, null, 2));
}

console.log('NOMOR PRIBADI BERHASIL DIHAPUS & DISEMBUNYIKAN!');
