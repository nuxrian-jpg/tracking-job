function analisisKeamananDanStatusLoker(job, rawHtml = '', bodyText = '', httpStatus = 200) {
  const title = (job.title || '').toLowerCase();
  const company = (job.company || '').toLowerCase();
  const link = (job.link || '').toLowerCase();
  const text = `${title} ${company} ${job.snippet || ''} ${bodyText}`.toLowerCase();

  if ([404, 410, 500, 502, 503, 504].includes(httpStatus)) {
    return { safe: false, jenis: 'SISTEM_EROR_TUTUP', alasan: `Halaman loker tidak tersedia (HTTP ${httpStatus})` };
  }

  const polaTutupAtauEror = [
    'lowongan ditutup', 'lowongan sudah ditutup', 'lowongan sudah berakhir',
    'posisi sudah terisi', 'tidak lagi menerima lamaran', 'lowongan tidak ditemukan',
    'halaman tidak ditemukan', 'lowongan kedaluwarsa', 'masa berlaku lowongan habis',
    'kuota pelamar terpenuhi', 'kesalahan sistem', 'gangguan server',
    'sedang dalam perbaikan', 'under maintenance', '502 bad gateway',
    '503 service unavailable', '500 internal server error', '404 not found',
    'job closed', 'no longer accepting applications', 'this job has expired',
    'job has expired', 'position has been filled', 'job not found',
    'posting has ended', 'application closed'
  ];

  const hitTutup = polaTutupAtauEror.find(p => text.includes(p));
  if (hitTutup) {
    return { safe: false, jenis: 'SISTEM_EROR_TUTUP', alasan: `Loker tutup/bermasalah ("${hitTutup}")` };
  }

  let skorRisiko = 0;
  const redFlags = [];

  const polaBiaya = [
    'biaya administrasi', 'biaya seragam', 'biaya materai', 'biaya training',
    'biaya pelatihan', 'transfer biaya', 'uang jaminan', 'deposit awal',
    'beli starter kit', 'pembelian produk awal', 'rekening pribadi',
    'biaya tes kesehatan', 'biaya medical check up', 'biaya akomodasi',
    'dikenakan biaya', 'membayar biaya pendaftaran'
  ];
  const hitBiaya = polaBiaya.find(p => text.includes(p));
  if (hitBiaya) { skorRisiko += 90; redFlags.push(`Memungut biaya (${hitBiaya})`); }

  if (/(tiket pesawat|agen travel|biro perjalanan|reservasi hotel).*(reimburse|penggantian biaya|ditalangi|transfer dulu|refund)/i.test(text)) {
    skorRisiko += 95;
    redFlags.push('Modus tiket/travel reimburse palsu');
  }

  const perusahaanBesar = /(pertamina|freeport|antam|pln|kereta api indonesia|pt kai|garuda indonesia|angkasa pura|astra|unilever|bank bri|bank bca|bank mandiri|bank bni|telkom indonesia|indofood|wings group|djarum|gudang garam|sampoerna|shopee|tokopedia|gojek|grab)/i;
  const emailGratisan = /@(gmail\.com|yahoo\.com|yahoo\.co\.id|hotmail\.com|outlook\.com|ymail\.com)\b/i;
  if (perusahaanBesar.test(`${title} ${company}`) && emailGratisan.test(text)) {
    skorRisiko += 85;
    redFlags.push('Nama perusahaan besar memakai email gratisan');
  }

  const polaIlegal = [
    'like dan subscribe', 'misi harian', 'komisi tugas', 'deposit saldo',
    'slot gacor', 'situs judi', 'togel', 'kasino', 'admin slot', 'operator judi',
    'pinjol ilegal', 'money game', 'skema ponzi', 'investasi bodong'
  ];
  const hitIlegal = polaIlegal.find(p => text.includes(p));
  if (hitIlegal) { skorRisiko += 100; redFlags.push(`Indikasi penipuan/ilegal (${hitIlegal})`); }

  const polaPhishing = [
    'pin atm', 'kode otp', 'password m-banking', 'foto kartu atm',
    'kode cvv', 'nomor kartu kredit', 'foto selfie ktp dan kk',
    'buka rekening baru untuk syarat'
  ];
  const hitPhish = polaPhishing.find(p => text.includes(p));
  if (hitPhish) { skorRisiko += 95; redFlags.push(`Phishing data keuangan (${hitPhish})`); }

  if (/(tanpa wawancara langsung kerja|pasti diterima 100%|kerja 1 jam dapat jutaan|gaji (20|30|40|50) juta tanpa pengalaman)/i.test(text)) {
    skorRisiko += 75;
    redFlags.push('Janji gaji/lolos tidak realistis');
  }

  if (/(\.blogspot\.|\.wordpress\.|\.xyz\/|\.top\/|\.click\/|\.gq\/|\.tk\/)/.test(link)) {
    skorRisiko += 65;
    redFlags.push('Domain tidak resmi');
  }

  if (skorRisiko >= 60) {
    return { safe: false, jenis: 'PENIPUAN', skorRisiko, alasan: `Loker Palsu/Penipuan: ${redFlags.join('; ')}` };
  }

  return { safe: true, jenis: 'AMAN', skorRisiko, catatan: 'Terverifikasi aman' };
}

module.exports = { analisisKeamananDanStatusLoker };
