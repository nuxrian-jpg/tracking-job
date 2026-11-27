const fs = require('fs');
const zlib = require('zlib');

let pdfParseLib = null;
try { pdfParseLib = require('pdf-parse'); } catch (e) {}

// Ekstraktor Teks PDF Mandiri (Fallback jika pdf-parse tidak tersedia)
function extractPdfFallback(buf) {
  const raw = buf.toString('latin1');
  let collected = [];

  const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g;
  let m;
  while ((m = streamRegex.exec(raw)) !== null) {
    const chunk = Buffer.from(m[1], 'latin1');
    let inflated = null;
    try { inflated = zlib.inflateSync(chunk).toString('utf8'); } catch (e) {
      try { inflated = zlib.inflateRawSync(chunk).toString('utf8'); } catch (e2) {
        inflated = m[1];
      }
    }
    const tjMatches = inflated.match(/\(([^()\\]{2,})\)\s*Tj/g) || [];
    tjMatches.forEach(t => {
      const inner = t.replace(/^\(/, '').replace(/\)\s*Tj$/, '');
      collected.push(inner);
    });
    const tjArrMatches = inflated.match(/\[([^\]]{3,})\]\s*TJ/g) || [];
    tjArrMatches.forEach(arr => {
      const parts = arr.match(/\(([^()\\]+)\)/g) || [];
      collected.push(parts.map(p => p.slice(1, -1)).join(''));
    });
  }

  if (collected.join(' ').trim().length < 40) {
    const asciiWords = raw.match(/[A-Za-z0-9@._-]{3,}/g) || [];
    collected = asciiWords.filter(w => !/^(obj|endobj|stream|endstream|xref|trailer|startxref|Filter|FlateDecode|Length|Type|Page|Font)$/.test(w));
  }
  return collected.join(' ').replace(/\s+/g, ' ').trim();
}

async function extractPdfText(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return '';
  const buf = fs.readFileSync(filePath);
  if (pdfParseLib) {
    try {
      const parsed = await pdfParseLib(buf);
      if (parsed && parsed.text && parsed.text.trim().length > 20) {
        return parsed.text.replace(/\s+/g, ' ').trim();
      }
    } catch (e) {}
  }
  return extractPdfFallback(buf);
}

// Kamus Pemetaan Keahlian, Bidang Kerja & Karakter dari Isi CV
const DOMAIN_MAP = [
  {
    bidang: 'Administrasi & Data Entry',
    keywords: ['admin', 'administrasi', 'data entry', 'input data', 'excel', 'spreadsheet', 'word', 'office', 'arsip', 'dokumen', 'sekretaris', 'back office', 'rekap', 'accurate', 'sap'],
    traits: ['Teliti & Detail-Oriented', 'Mandiri / Back-Office', 'Cekatan & Disiplin']
  },
  {
    bidang: 'Teknisi, Jaringan & Kelistrikan',
    keywords: ['teknisi', 'listrik', 'electrical', 'wiring', 'instalasi', 'jaringan', 'network', 'mikrotik', 'cctv', 'maintenance', 'mekanik', 'ac', 'las', 'welder', 'hardware', 'lapangan'],
    traits: ['Teknis & Praktis', 'Cekatan & Disiplin', 'Analitis & Logis']
  },
  {
    bidang: 'IT, Software & Digital',
    keywords: ['it support', 'developer', 'programmer', 'web', 'javascript', 'node', 'html', 'css', 'android', 'aplikasi', 'database', 'sql', 'ui/ux', 'desain grafis', 'video editor', 'content creator', 'digital marketing'],
    traits: ['Analitis & Logis', 'Kreatif & Adaptif', 'Mandiri / Back-Office']
  },
  {
    bidang: 'Customer Service & Pelayanan',
    keywords: ['customer service', 'cs', 'pelayanan', 'resepsionis', 'kasir', 'front office', 'whatsapp', 'komunikasi', 'keluhan', 'registrasi', 'transaksi', 'helpdesk', 'call center'],
    traits: ['Tenang & Sabar', 'Komunikatif & Ramah', 'Teliti & Detail-Oriented']
  },
  {
    bidang: 'Gudang, Logistik & Produksi',
    keywords: ['gudang', 'warehouse', 'logistik', 'packing', 'stok', 'inventory', 'operator produksi', 'qc', 'quality control', 'forklift', 'pengiriman', 'kurir', 'driver'],
    traits: ['Cekatan & Disiplin', 'Teknis & Praktis', 'Teliti & Detail-Oriented']
  },
  {
    bidang: 'Keuangan, Akuntansi & HRD',
    keywords: ['akuntansi', 'accounting', 'finance', 'keuangan', 'pajak', 'kas', 'audit', 'hrd', 'rekrutmen', 'payroll', 'purchasing'],
    traits: ['Teliti & Detail-Oriented', 'Analitis & Logis', 'Mandiri / Back-Office']
  },
  {
    bidang: 'F&B, Retail & Penjualan',
    keywords: ['barista', 'waiter', 'kitchen', 'cook', 'store crew', 'pramuniaga', 'spg', 'spb', 'sales', 'marketing', 'retail', 'toko'],
    traits: ['Komunikatif & Ramah', 'Cekatan & Disiplin', 'Tenang & Sabar']
  }
];

const TRAIT_JOB_SIGNALS = {
  'Teliti & Detail-Oriented': ['teliti', 'detail', 'akurat', 'data', 'admin', 'laporan', 'audit', 'qc', 'quality', 'input', 'arsip', 'keuangan'],
  'Tenang & Sabar': ['sabar', 'pelayanan', 'customer', 'cs', 'helpdesk', 'resepsionis', 'keluhan', 'support', 'admin'],
  'Analitis & Logis': ['analisis', 'analitis', 'logika', 'sistem', 'it', 'data', 'network', 'jaringan', 'teknis', 'problem solving'],
  'Teknis & Praktis': ['teknisi', 'instalasi', 'listrik', 'jaringan', 'mesin', 'maintenance', 'perbaikan', 'lapangan', 'operasional', 'gudang'],
  'Komunikatif & Ramah': ['komunikasi', 'komunikatif', 'ramah', 'pelanggan', 'customer', 'tim', 'koordinasi', 'presentasi', 'pelayanan'],
  'Mandiri / Back-Office': ['mandiri', 'back office', 'data entry', 'remote', 'wfh', 'administrasi', 'dokumentasi', 'operator'],
  'Cekatan & Disiplin': ['cekatan', 'disiplin', 'target', 'tepat waktu', 'operasional', 'produksi', 'gudang', 'fast paced'],
  'Kreatif & Adaptif': ['kreatif', 'desain', 'konten', 'content', 'video', 'sosial media', 'inovatif', 'adaptif']
};

function analyzeCvContent(rawText, fileName, customLabel = '') {
  const combined = `${customLabel} ${fileName} ${rawText}`.toLowerCase();
  const matchedDomains = [];
  const detectedSkills = new Set();
  const inferredTraits = new Set();

  for (const dom of DOMAIN_MAP) {
    const hits = dom.keywords.filter(kw => combined.includes(kw));
    if (hits.length > 0) {
      matchedDomains.push({ bidang: dom.bidang, score: hits.length, hits });
      hits.forEach(h => detectedSkills.add(h));
      dom.traits.forEach(t => inferredTraits.add(t));
    }
  }

  matchedDomains.sort((a, b) => b.score - a.score);

  // Deteksi tingkat pendidikan di CV
  let pendidikan = 'SMA/SMK Sederajat';
  if (/\b(s1|sarjana|bachelor)\b/.test(combined)) pendidikan = 'S1 / Sarjana';
  else if (/\b(d3|diploma)\b/.test(combined)) pendidikan = 'D3 / Diploma';

  const topBidang = matchedDomains.length
    ? matchedDomains.slice(0, 2).map(d => d.bidang).join(' & ')
    : (customLabel || 'Umum / Operasional');

  const skillsArr = Array.from(detectedSkills).slice(0, 12);
  const traitsArr = Array.from(inferredTraits).slice(0, 4);

  return {
    topBidang,
    pendidikan,
    skills: skillsArr,
    traits: traitsArr.length ? traitsArr : ['Cekatan & Disiplin', 'Teliti & Detail-Oriented'],
    rawSnippet: rawText.slice(0, 500),
    summary: `Cocok untuk: ${topBidang} | Keahlian: ${skillsArr.length ? skillsArr.join(', ') : (customLabel || 'Umum')} | Karakter CV: ${(traitsArr.length ? traitsArr : ['Disiplin']).join(', ')}`
  };
}

// Memastikan daftar CV (Min 1, Max 4) selalu siap
function getNormalizedCvs(user) {
  if (!user) return [];
  if (Array.isArray(user.cvs) && user.cvs.length > 0) {
    return user.cvs.filter(c => c && c.path && fs.existsSync(c.path)).slice(0, 4);
  }
  if (user.cvPath && fs.existsSync(user.cvPath)) {
    const fallbackAnalysis = analyzeCvContent('', user.cvName || 'CV Utama', 'CV Utama');
    return [{
      slot: 1,
      label: 'CV Utama',
      name: user.cvName || 'CV_Utama.pdf',
      path: user.cvPath,
      analysis: fallbackAnalysis
    }];
  }
  return [];
}

// Memilih CV Terbaik (dari 1-4 CV) & Mengevaluasi Kecocokan Karakter Pelamar
function pilihCvDanKarakterTerbaik(job, user) {
  const cvs = getNormalizedCvs(user);
  const jobText = `${job.title} ${job.company} ${job.snippet || ''} ${job.desc || ''}`.toLowerCase();

  // 1. Evaluasi Kecocokan Sifat & Karakter Pelamar
  const pers = user.personality || {};
  const userTraits = Array.isArray(pers.traits) && pers.traits.length
    ? pers.traits
    : (cvs[0]?.analysis?.traits || ['Teliti & Detail-Oriented', 'Cekatan & Disiplin']);
  const avoidTraits = Array.isArray(pers.avoidTraits) ? pers.avoidTraits : [];

  // Cek apakah lowongan bertentangan langsung dengan karakter yang dihindari pelamar
  for (const av of avoidTraits) {
    const avLow = av.toLowerCase();
    if (avLow.includes('hard selling') && /\b(sales lapangan|door to door|kanvas|canvassing|b2c sales)\b/.test(jobText)) {
      return { ok: false, reason: `Tidak cocok karakter: Loker menuntut penjualan lapangan/hard-selling` };
    }
    if (avLow.includes('telemarketing') && /\b(telemarketing|cold calling|telesales)\b/.test(jobText)) {
      return { ok: false, reason: `Tidak cocok karakter: Loker berbasis telemarketing/cold calling` };
    }
    if (avLow.includes('shift malam') && /\b(shift malam|night shift|lembur wajib malam)\b/.test(jobText)) {
      return { ok: false, reason: `Tidak cocok karakter: Loker mewajibkan shift malam` };
    }
    if (avLow.includes('kolektor') && /\b(kolektor|debt collector|penagihan)\b/.test(jobText)) {
      return { ok: false, reason: `Tidak cocok karakter: Loker penagihan/kolektor` };
    }
  }

  let charHits = 0;
  const matchedTraits = [];
  for (const tr of userTraits) {
    const signals = TRAIT_JOB_SIGNALS[tr] || [];
    if (signals.some(sig => jobText.includes(sig))) {
      charHits++;
      matchedTraits.push(tr);
    }
  }
  const charScore = Math.min(100, 55 + charHits * 15);

  if (cvs.length === 0) {
    return {
      ok: true,
      selectedCv: null,
      cvScore: 50,
      charScore,
      matchedTraits,
      reason: `Karakter cocok (${matchedTraits.join(', ') || userTraits[0]})`
    };
  }

  // 2. Bandingkan setiap CV (CV 1 s/d CV 4) dengan kebutuhan kriteria loker
  let bestCv = cvs[0];
  let bestScore = -1;
  let bestMatchedSkills = [];

  for (const cv of cvs) {
    const an = cv.analysis || analyzeCvContent('', cv.name, cv.label);
    const labelWords = `${cv.label || ''} ${an.topBidang || ''}`.toLowerCase().split(/[\s,&/()-]+/).filter(w => w.length > 2);
    const skillWords = an.skills || [];

    let score = 0;
    const hitList = [];

    for (const lw of labelWords) {
      if (jobText.includes(lw)) {
        score += 18;
        hitList.push(lw);
      }
    }
    for (const sk of skillWords) {
      if (jobText.includes(sk.toLowerCase())) {
        score += 14;
        hitList.push(sk);
      }
    }

    // Bonus jika karakter pada CV cocok dengan loker
    const cvTraitMatch = (an.traits || []).filter(t => matchedTraits.includes(t)).length;
    score += cvTraitMatch * 10;

    if (score > bestScore) {
      bestScore = score;
      bestCv = cv;
      bestMatchedSkills = Array.from(new Set(hitList)).slice(0, 5);
    }
  }

  // Jika user mengunggah lebih dari 1 CV khusus (misal CV A & CV B) dan tidak ada satupun kecocokan bidang/skill
  if (cvs.length > 1 && bestScore === 0) {
    return {
      ok: false,
      reason: `Kriteria loker tidak sesuai dengan keahlian pada ${cvs.length} CV yang tersimpan`
    };
  }

  const finalCvScore = Math.min(100, Math.max(60, 50 + bestScore));
  return {
    ok: true,
    selectedCv: bestCv,
    cvScore: finalCvScore,
    charScore,
    matchedTraits,
    matchedSkills: bestMatchedSkills,
    reason: `CV #${bestCv.slot} (${bestCv.label || bestCv.name}) cocok ${finalCvScore}% | Karakter: ${matchedTraits.join(', ') || userTraits[0]}`
  };
}

module.exports = { extractPdfText, analyzeCvContent, getNormalizedCvs, pilihCvDanKarakterTerbaik };
