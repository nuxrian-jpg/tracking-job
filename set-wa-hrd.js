const fs = require('fs');

// 1. Simpan nomor khusus HRD ke database.json
if (fs.existsSync('database.json')) {
  const db = JSON.parse(fs.readFileSync('database.json', 'utf8'));
  db.hrdWaNumber = '0851-9624-1349';
  if (db.currentUser && db.users && db.users[db.currentUser]) {
    db.users[db.currentUser].hrdWaNumber = '0851-9624-1349';
  }
  fs.writeFileSync('database.json', JSON.stringify(db, null, 2));
}

// 2. Pastikan handshake WA menunggu sinyal siap sebelum meminta kode 8 digit
if (fs.existsSync('wa-client.js')) {
  let wc = fs.readFileSync('wa-client.js', 'utf8');
  wc = wc.replace('(qr || connection === \'connecting\')', 'qr');
  fs.writeFileSync('wa-client.js', wc);
}

// 3. Cantumkan nomor 0851-9624-1349 pada tanda tangan surat lamaran otomatis
if (fs.existsSync('smart-writer.js')) {
  let sw = fs.readFileSync('smart-writer.js', 'utf8');
  if (!sw.includes('0851-9624-1349')) {
    sw = sw.replace(
      "Hormat saya,\\n${user.name || 'Pelamar'}",
      "Hormat saya,\\n${user.name || 'Pelamar'}\\nNo. HP/WhatsApp: 0851-9624-1349"
    );
    fs.writeFileSync('smart-writer.js', sw);
  }
}

// 4. Isi otomatis nomor 0851-9624-1349 di tampilan tab Aplikasi Tertaut
if (fs.existsSync('public/index.html')) {
  let h = fs.readFileSync('public/index.html', 'utf8');
  h = h.replace(
    'id="inpWaPhone" placeholder="Nomor WhatsApp (misal: 087761344084)"',
    'id="inpWaPhone" value="0851-9624-1349" placeholder="Nomor WhatsApp Khusus HRD"'
  );
  h = h.replace(
    'WhatsApp HRD (Tanpa QR)',
    'WhatsApp Khusus HRD (0851-9624-1349)'
  );
  fs.writeFileSync('public/index.html', h);
}

console.log('NOMOR WHATSAPP KHUSUS HRD (0851-9624-1349) SIAP DITAUTKAN!');
