const SEMUA_BIDANG = [
  'Data Entry', 'Staff Administrasi', 'Admin Gudang', 'Operator Produksi',
  'IT Support', 'Teknisi Jaringan', 'Teknisi Listrik', 'Customer Service',
  'Quality Control', 'Logistik', 'Desain Grafis', 'Digital Marketing',
  'Web Developer', 'Akuntansi', 'Purchasing', 'Resepsionis'
];

const PETA_KOTA = {
  'klojen': 'Malang', 'blimbing': 'Malang', 'lowokwaru': 'Malang',
  'sukun': 'Malang', 'kedungkandang': 'Malang', 'kepanjen': 'Malang',
  'singosari': 'Malang', 'lawang': 'Malang', 'pakis': 'Malang',
  'karangploso': 'Malang', 'dau': 'Malang', 'turen': 'Malang',
  'gondanglegi': 'Malang', 'dampit': 'Malang', 'batu': 'Batu',
  'malang': 'Malang', 'surabaya': 'Surabaya', 'sidoarjo': 'Sidoarjo',
  'gresik': 'Gresik', 'pasuruan': 'Pasuruan', 'mojokerto': 'Mojokerto',
  'kediri': 'Kediri', 'blitar': 'Blitar', 'tulungagung': 'Tulungagung',
  'jember': 'Jember', 'banyuwangi': 'Banyuwangi', 'madiun': 'Madiun',
  'jakarta': 'Jakarta', 'bogor': 'Bogor', 'depok': 'Depok',
  'tangerang': 'Tangerang', 'bekasi': 'Bekasi', 'bandung': 'Bandung',
  'cimahi': 'Cimahi', 'cikarang': 'Cikarang', 'karawang': 'Karawang',
  'semarang': 'Semarang', 'solo': 'Surakarta', 'surakarta': 'Surakarta',
  'yogyakarta': 'Yogyakarta', 'sleman': 'Sleman', 'bantul': 'Bantul',
  'denpasar': 'Denpasar', 'badung': 'Badung', 'makassar': 'Makassar',
  'medan': 'Medan', 'batam': 'Batam', 'palembang': 'Palembang',
  'balikpapan': 'Balikpapan', 'samarinda': 'Samarinda', 'jayapura': 'Jayapura'
};

function deteksiKotaTepat(jobLoc, targetLoc) {
  const gabungan = `${jobLoc || ''} ${targetLoc || ''}`.toLowerCase();
  for (const [kunci, kota] of Object.entries(PETA_KOTA)) {
    if (gabungan.includes(kunci)) return kota;
  }
  const pertama = String(targetLoc || 'Malang').split(',')[0].trim();
  return pertama || 'Malang';
}

function cekWilayahSesuai(jobLoc, targetLoc) {
  if (!targetLoc || /semua|indonesia/i.test(targetLoc)) return true;
  const locLow = String(jobLoc || '').toLowerCase().trim();
  if (!locLow || /remote|wfh|work from home|indonesia|global/i.test(locLow)) return true;

  const targetArr = targetLoc.toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
  for (const t of targetArr) {
    if (locLow.includes(t) || t.includes(locLow)) return true;
    const induk = PETA_KOTA[t];
    if (induk && locLow.includes(induk.toLowerCase())) return true;
  }
  if (targetArr.some(t => ['malang', 'surabaya', 'sidoarjo', 'gresik', 'kediri', 'pasuruan'].includes(t))) {
    if (locLow.includes('jawa timur') || locLow.includes('east java')) return true;
  }
  return false;
}

function susunSuratOtomatis(user, company, title, kota, selectedCv, matchInfo) {
  const nama = (user && user.name) ? user.name : 'Pelamar';
  const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const kotaFix = kota || 'Malang';
  const perusahaan = (company && company.trim()) ? company.trim() : 'Perusahaan Bapak/Ibu';
  const posisi = (title && title.trim()) ? title.trim() : 'Posisi yang Dibuka';

  const skillsText = (matchInfo && Array.isArray(matchInfo.matchedSkills) && matchInfo.matchedSkills.length)
    ? matchInfo.matchedSkills.join(', ')
    : (selectedCv && selectedCv.analysis && Array.isArray(selectedCv.analysis.skills) && selectedCv.analysis.skills.length
        ? selectedCv.analysis.skills.slice(0, 4).join(', ')
        : '');

  const traitsText = (matchInfo && Array.isArray(matchInfo.matchedTraits) && matchInfo.matchedTraits.length)
    ? matchInfo.matchedTraits.slice(0, 2).join(' dan ')
    : (user && user.personality && Array.isArray(user.personality.traits) && user.personality.traits.length
        ? user.personality.traits.slice(0, 2).join(' dan ')
        : 'teliti, disiplin, dan bertanggung jawab');

  let baseTpl = (user && user.template) ? user.template.trim() : '';
  if (!baseTpl) {
    return `${kotaFix}, ${tgl}\n\nKepada Yth.\nHRD ${perusahaan}\nDi Tempat\n\nDengan hormat,\n\nBerdasarkan informasi lowongan pekerjaan yang tersedia, saya bermaksud mengajukan lamaran untuk posisi ${posisi} di ${perusahaan}. Saya memiliki karakter kerja yang ${traitsText}${skillsText ? ' serta kompetensi di bidang ' + skillsText : ''} yang sesuai dengan kebutuhan perusahaan.\n\nSebagai bahan pertimbangan, bersama ini saya lampirkan CV saya. Besar harapan saya untuk dapat diberikan kesempatan mengikuti tahap seleksi selanjutnya.\n\nHormat saya,\n${nama}`;
  }

  baseTpl = baseTpl
    .replace(/\[posisi\]|\{posisi\}/gi, posisi)
    .replace(/\[perusahaan\]|\{perusahaan\}/gi, perusahaan)
    .replace(/\[kota\]|\{kota\}/gi, kotaFix);

  if (!baseTpl.toLowerCase().includes(perusahaan.toLowerCase())) {
    baseTpl = `${kotaFix}, ${tgl}\nKepada Yth. HRD ${perusahaan}\n\n${baseTpl}`;
  }
  return baseTpl;
}

module.exports = { SEMUA_BIDANG, deteksiKotaTepat, cekWilayahSesuai, susunSuratOtomatis };
