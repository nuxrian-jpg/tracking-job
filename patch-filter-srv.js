const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

const filterCheck = `
function cekFilterLengkap(desc, title, u) {
  const f = u.filters || {};
  const teks = (title + ' ' + desc).toLowerCase();
  // Cek Tipe Pekerjaan (Remote/On-Site/Hybrid)
  if (f.tipe && f.tipe.length > 0) {
    const cocokTipe = f.tipe.some(t => {
      if (t === 'Remote') return /\b(remote|wfh|work from home)\b/.test(teks);
      if (t === 'Hybrid') return /\b(hybrid)\b/.test(teks);
      if (t === 'On-Site') return !/\b(remote|wfh)\b/.test(teks) || /\b(on-site|onsite|wfo)\b/.test(teks);
      return true;
    });
    if (!cocokTipe) return 'Tipe kerja tidak cocok';
  }
  // Cek Jenis Pekerjaan (Full Time, Magang, Kontrak, Paruh waktu, Freelance)
  if (f.jenis && f.jenis.length > 0) {
    const cocokJenis = f.jenis.some(j => {
      if (j === 'Magang') return /\b(magang|intern|internship)\b/.test(teks);
      if (j === 'Paruh waktu') return /\b(part time|paruh waktu)\b/.test(teks);
      if (j === 'Freelance') return /\b(freelance|lepas)\b/.test(teks);
      if (j === 'Kontrak') return /\b(kontrak|contract)\b/.test(teks);
      if (j === 'Full Time') return !/\b(magang|intern|part time|freelance)\b/.test(teks) || /\b(full time|fulltime|tetap)\b/.test(teks);
      return true;
    });
    if (!cocokJenis) return 'Jenis kerja tidak cocok';
  }
  // Cek Tingkat Pengalaman (SMA/K wajib lolos jika dipilih)
  const expList = f.pengalaman || ['SMA/K'];
  if (expList.includes('SMA/K') && !expList.some(x => x.includes('Years') || x.includes('Kuliah'))) {
    const butuhTinggi = /\\b(s1|s2|sarjana|diploma|d3|d4|bachelor|master)\\b/.test(teks);
    const terimaSmk = /\\b(smk|sma|sederajat|slta|lulusan baru|fresh grad)\\b/.test(teks);
    if (butuhTinggi && !terimaSmk) return 'Syarat pendidikan bukan SMA/K';
  }
  return null;
}
`;

s = s.replace('async function scan() {', filterCheck + '\nasync function scan() {');
s = s.replace(
  "const targetLoc = (u.location || 'Malang').trim();",
  "const locChips = (u.filters?.lokasi || []); const targetLoc = locChips.length ? locChips.join(', ') : (u.location || 'Malang').trim();"
);
s = s.replace(
  "const butuhTinggi = /\\b(s1|s2|sarjana|diploma|d3|d4|bachelor|master)\\b/.test(desc);",
  "const gagalFilter = cekFilterLengkap(desc, j.title, u); if (gagalFilter) { log('Lewati (' + gagalFilter + '): ' + j.fullTitle); continue; } const butuhTinggi = false;"
);

fs.writeFileSync('server.js', s);
console.log('BACKEND FILTER LENGKAP SIAP!');
