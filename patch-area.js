const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

const helperArea = `
const WILAYAH_MAP = {
  malang: ['malang', 'kedungkandang', 'blimbing', 'lowokwaru', 'klojen', 'sukun', 'singosari', 'lawang', 'kepanjen', 'pakis', 'pakisaji', 'dau', 'karangploso', 'tumpang', 'wagir', 'bululawang', 'gondanglegi', 'turen', 'dampit', 'sumberpucung', 'batu', 'junrejo', 'bumiaji'],
  surabaya: ['surabaya', 'rungkut', 'gubeng', 'wonokromo', 'sukolilo', 'tegalsari', 'genteng', 'bubutan', 'simokerto', 'semampir', 'pabean', 'krembangan', 'kenjeran', 'bulak', 'tambaksari', 'mulyorejo', 'tenggilis', 'gunung anyar', 'jambangan', 'gayungan', 'wonocolo', 'wiyung', 'karangpilang', 'dukuh pakis', 'sawahan', 'sukomanunggal', 'tandes', 'asemrowo', 'benowo', 'pakal', 'lakarsantri', 'sambikerep', 'waru', 'sidoarjo']
};
function cekLokasiCocok(jobLoc, targetLoc) {
  const jl = jobLoc.toLowerCase();
  const tl = targetLoc.toLowerCase();
  if (jl.includes(tl)) return true;
  for (const [kota, daftarArea] of Object.entries(WILAYAH_MAP)) {
    if (tl.includes(kota)) {
      return daftarArea.some(area => jl.includes(area));
    }
  }
  return false;
}
`;

s = s.replace('// 1. FILTER KETAT LOKASI', helperArea + '\n      // 1. FILTER KETAT LOKASI');
s = s.replace('if (!j.jobLoc.toLowerCase().includes(targetLoc.toLowerCase())) {', 'if (!cekLokasiCocok(j.jobLoc, targetLoc)) {');
fs.writeFileSync('server.js', s);
console.log('FILTER KECAMATAN MALANG & SURABAYA AKTIF!');
