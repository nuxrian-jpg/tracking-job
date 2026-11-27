const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

// 1. Ubah nama tab & rapikan ukuran font tab agar muat 5 kolom di layar HP
h = h.replace(
  /\.tab\{[\s\S]*?\}/,
  `.tab{
      padding:8px 3px;
      text-align:center;
      font-size:11px;
      line-height:1.2;
      font-weight:600;
      color:#475569;
      border-radius:10px;
      cursor:pointer;
      transition:all .2s ease;
      display:flex;
      align-items:center;
      justify-content:center;
    }`
);
h = h.replace('>Akun App<', '>Aplikasi Tertaut<');
h = h.replace('>CV & Surat<', '>CV<');
h = h.replace('Tautkan Akun Aplikasi Loker', 'Aplikasi Tertaut');

// 2. Hapus kata PDF pada status dan tombol unggah CV
h = h.replace('CV PDF<br>', 'CV<br>');
h = h.replace('1. Unggah Curriculum Vitae (PDF)', '1. Unggah CV');
h = h.replace('Simpan CV PDF', 'Simpan CV');
h = h.replace('Pilih file PDF dulu!', 'Pilih file CV dulu!');

// 3. Ganti inisial huruf dengan logo SVG masing-masing aplikasi
const logoDataCode = `const APPS_UI = [
      {
        name: 'KitaLulus',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="19" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/><path d="M14 11v18M14 20l9-8M17 18l8 10" stroke="#1d4ed8" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><polygon points="26,9 27.5,12.5 31,13 28.2,15.3 29,18.8 26,16.8 23,18.8 23.8,15.3 21,13 24.5,12.5" fill="#f97316"/></svg>'
      },
      {
        name: 'JobStreet',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#be125c"/><circle cx="20" cy="11" r="4.2" fill="#38bdf8"/><circle cx="15" cy="12.5" r="1.5" fill="#93c5fd"/><circle cx="25" cy="12.5" r="1.5" fill="#93c5fd"/><text x="20" y="27" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800" font-family="sans-serif">jobs</text></svg>'
      },
      {
        name: 'Glints TapLoker',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#0284c7"/><polygon points="20,5 21.6,8.5 25.4,9 22.6,11.6 23.3,15.3 20,13.5 16.7,15.3 17.4,11.6 14.6,9 18.4,8.5" fill="#facc15"/><text x="20" y="24.5" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="800" font-family="sans-serif">glints</text><text x="20" y="31.5" text-anchor="middle" fill="#e0f2fe" font-size="5.5" font-weight="600" font-family="sans-serif">TapLoker</text></svg>'
      },
      {
        name: 'LinkedIn',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#0a66c2"/><text x="20" y="27" text-anchor="middle" fill="#ffffff" font-size="19" font-weight="800" font-family="sans-serif">in</text></svg>'
      },
      {
        name: 'SIAPkerja',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="19" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1.5"/><circle cx="20" cy="20" r="3" fill="#0d9488"/><path d="M20 9c4 0 6 3 4 7l-4 4V9zm11 11c0 4-3 6-7 4l-4-4h11zM20 31c-4 0-6-3-4-7l4-4v11zM9 20c0-4 3-6 7-4l4 4H9z" fill="#14b8a6"/></svg>'
      },
      {
        name: 'Dealls Jobs',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#6d28d9"/><text x="20" y="23.5" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="sans-serif">Dealls!</text></svg>'
      },
      {
        name: 'Cari Lowongan',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="19" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1.5"/><path d="M13 21a7 7 0 0 1 14 0" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="18" r="2" fill="#0f172a"/><rect x="18.6" y="21.5" width="2.8" height="7.5" rx="1.4" fill="#0f172a"/></svg>'
      }
    ];`;

h = h.replace(/const APPS_UI = \[[\s\S]*?\];/, logoDataCode);
h = h.replace(
  /<div style="width:38px;height:38px;border-radius:10px;background:\$\{app\.color\};[\s\S]*?\$\{app\.icon\}<\/div>/,
  `<div style="width:40px;height:40px;flex-shrink:0;display:flex;align-items:center;justify-content:center">\${app.svg}</div>`
);

fs.writeFileSync('public/index.html', h);
console.log('LOGO APLIKASI, TAB APLIKASI TERTAUT & LABEL CV DIPERBARUI!');
