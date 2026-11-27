const fs = require('fs');

// 1. Perbaiki link redirect di multi-engine.js agar tidak putih kosong saat dibuka di HP
let m = fs.readFileSync('multi-engine.js', 'utf8');
m = m.replace(
  "link: link.startsWith('//') ? 'https:' + link : link,",
  "link: (link.includes('uddg=') ? decodeURIComponent(link.split('uddg=')[1].split('&')[0]) : (link.startsWith('//') ? 'https:' + link : link)),"
);
fs.writeFileSync('multi-engine.js', m);

// 2. Perbaiki logika surat wajib isi & pemisahan jalur Portal vs Email HRD di server.js
let s = fs.readFileSync('server.js', 'utf8');

const suratBaru = `function rakitSurat(user, perusahaan, posisi) {
  const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const defaultIsi = 'Dengan hormat,\\n\\nBerdasarkan informasi lowongan pekerjaan yang saya peroleh, saya bermaksud mengajukan lamaran pekerjaan di ' + perusahaan + ' untuk menempati posisi ' + posisi + '.\\n\\nSaya merupakan lulusan SMK yang memiliki semangat kerja tinggi, disiplin, jujur, serta mampu bekerja secara individu maupun dalam tim. Sebagai bahan pertimbangan Bapak/Ibu HRD, bersama email ini saya lampirkan Curriculum Vitae (CV) dan dokumen pendukung lainnya.\\n\\nBesar harapan saya untuk dapat diberikan kesempatan mengikuti tahap wawancara agar dapat menjelaskan potensi diri saya secara langsung. Atas perhatian dan kesempatan yang Bapak/Ibu berikan, saya ucapkan terima kasih.';
  const isiFinal = (user.coverLetter && user.coverLetter.trim().length > 15) ? user.coverLetter.trim() : defaultIsi;
  return (user.location || 'Malang') + ', ' + tgl + '\\n\\nKepada Yth.\\nHRD / Tim Rekrutmen ' + perusahaan + '\\nDi Tempat\\n\\nPerihal: Lamaran Pekerjaan — Posisi ' + posisi + '\\n\\n' + isiFinal + '\\n\\nHormat saya,\\n' + (user.name || 'Pelamar') + '\\nEmail: ' + (user.email || '');
}`;

s = s.replace(/function rakitSurat[\s\S]*?\n\}/, suratBaru);
s = s.replace("if (!u.cvPath || !fs.existsSync(u.cvPath)) return log('Unggah CV PDF terlebih dahulu.');", "// CV opsional untuk portal, wajib hanya saat kirim email");
s = s.replace("let st = 'Lolos Filter & Tercatat';", "let st = 'Siap Lamar via Profil ' + j.sumber;");
s = s.replace("if (em) {", "if (em && u.cvPath && fs.existsSync(u.cvPath)) {");
s = s.replace("st = `Terkirim Gmail (${em[0]})`;", "st = `Terkirim Email + CV (${em[0]})`; } else if (em) { st = `Ada Email (${em[0]}) - Unggah CV untuk kirim otomatis`;");

fs.writeFileSync('server.js', s);
console.log('LOGIKA SURAT LENGKAP & LINK PORTAL DIPERBAIKI!');
