const fs = require('fs');

// 1. Perbarui smart-writer.js agar surat lamaran menyesuaikan CV terpilih & karakter pelamar
let sw = fs.readFileSync('smart-writer.js', 'utf8');
const smartLetterUpgrade = `
function susunSuratOtomatis(user, company, title, kota, selectedCv, matchInfo) {
  const nama = user.name || 'Pelamar';
  const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const kotaFix = kota || 'Malang';
  const skillsText = (matchInfo && matchInfo.matchedSkills && matchInfo.matchedSkills.length)
    ? matchInfo.matchedSkills.join(', ')
    : (selectedCv && selectedCv.analysis && selectedCv.analysis.skills && selectedCv.analysis.skills.length
        ? selectedCv.analysis.skills.slice(0, 4).join(', ')
        : '');
  const traitsText = (matchInfo && matchInfo.matchedTraits && matchInfo.matchedTraits.length)
    ? matchInfo.matchedTraits.join(', ')
    : (user.personality && user.personality.traits && user.personality.traits.length
        ? user.personality.traits.slice(0, 2).join(' dan ')
        : 'teliti, disiplin, dan bertanggung jawab');

  let baseTpl = (user.template || '').trim();
  if (!baseTpl) {
    baseTpl = \`Dengan hormat,\\n\\nBerdasarkan informasi lowongan pekerjaan yang tersedia, saya bermaksud mengajukan lamaran untuk posisi \${title} di \${company}. Saya memiliki karakter kerja yang \${traitsText}\${skillsText ? ' serta pengalaman/keahlian di bidang ' + skillsText : ''} yang relevan dengan kebutuhan perusahaan.\\n\\nSebagai bahan pertimbangan, bersama ini saya lampirkan CV saya. Besar harapan saya untuk dapat diberikan kesempatan mengikuti tahap seleksi selanjutnya.\\n\\nHormat saya,\\n\${nama}\`;
  } else {
    baseTpl = baseTpl
      .replace(/\\[posisi\\]|\\{posisi\\}/gi, title)
      .replace(/\\[perusahaan\\]|\\{perusahaan\\}/gi, company)
      .replace(/\\[kota\\]|\\{kota\\}/gi, kotaFix);
    if (!baseTpl.toLowerCase().includes(company.toLowerCase())) {
      baseTpl = \`\${kotaFix}, \${tgl}\\nKepada Yth. HRD \${company}\\n\\n\${baseTpl}\`;
    }
  }
  return baseTpl;
}
`;

sw = sw.replace(/function susunSuratOtomatis[\s\S]*?module\.exports/, smartLetterUpgrade + '\nmodule.exports');
fs.writeFileSync('smart-writer.js', sw);

// 2. Perbarui server.js untuk mendukung 1-4 CV, analisis PDF, karakter pelamar, deteksi penipuan & loker eror
let s = fs.readFileSync('server.js', 'utf8');

if (!s.includes('cv-brain')) {
  s = "const { extractPdfText, analyzeCvContent, getNormalizedCvs, pilihCvDanKarakterTerbaik } = require('./cv-brain');\n" +
      "const { analisisKeamananDanStatusLoker } = require('./fraud-detector');\n" + s;
}

// Ganti alur scan() dengan pengecekan Loker Eror/Tutup, Detektor Penipuan, dan Pemilihan CV + Karakter
const oldLoopBody = s.slice(s.indexOf('for (const j of kandidatBaru'), s.indexOf('setDB(db);\n    }\n  } catch (e)'));
const newLoopBody = `for (const j of kandidatBaru.slice(0, 10)) {
      if (!botRunning) break;
      if (!cekWilayahSesuai(j.jobLoc, targetLoc)) continue;
      if (hindariList.some(h => j.title.toLowerCase().includes(h.toLowerCase()))) continue;
      if (!isAllKw && !kwList.some(k => j.title.toLowerCase().includes(k.toLowerCase()))) continue;

      let rawPageHtml = '';
      let bodyText = '';
      let desc = (j.snippet || '').toLowerCase();
      let httpStatus = 200;

      try {
        const d = await axios.get(j.link, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36' },
          timeout: 7000,
          validateStatus: () => true
        });
        httpStatus = d.status || 200;
        rawPageHtml = String(d.data || '');
        bodyText = cheerio.load(rawPageHtml)('body').text().replace(/\\s+/g, ' ').trim();
        desc += ' ' + bodyText.toLowerCase();
      } catch (errFetch) {
        if (errFetch.code === 'ENOTFOUND' || errFetch.code === 'ECONNREFUSED') httpStatus = 404;
      }

      // 1. Cek apakah loker tutup / sistem eror / tidak bisa dilamar
      const cekAman = analisisKeamananDanStatusLoker({ ...j, desc }, rawPageHtml, bodyText, httpStatus);
      if (!cekAman.safe) {
        if (cekAman.jenis === 'PENIPUAN') {
          log(\`[DIBLOKIR PENIPUAN] \${j.fullTitle} (\${j.company}) -> \${cekAman.alasan}\`);
        } else {
          log(\`[DILEWATI TUTUP/EROR] \${j.fullTitle} -> \${cekAman.alasan}\`);
        }
        continue;
      }

      if (hindariList.some(h => desc.includes(h.toLowerCase()))) continue;
      if (cekFilterLengkap(desc, j.title, u)) continue;

      // 2. Pilih CV paling tepat (dari 1-4 CV) & cocokan sifat/karakter pelamar
      const matchResult = pilihCvDanKarakterTerbaik({ ...j, desc }, u);
      if (!matchResult.ok) {
        log(\`[LEWATI KRITERIA/KARAKTER] \${j.fullTitle} -> \${matchResult.reason}\`);
        continue;
      }

      const activeCv = matchResult.selectedCv;
      const userWithBestCv = activeCv
        ? { ...u, cvPath: activeCv.path, cvName: activeCv.name }
        : u;

      const kotaSurat = deteksiKotaTepat(j.jobLoc, targetLoc);
      const suratFinal = susunSuratOtomatis(u, j.company, j.title, kotaSurat, activeCv, matchResult);
      const hasilAksi = [];

      // 3. Kirim via Browser Chromium (Aplikasi Tertaut) memakai CV terpilih
      try {
        const resPortal = await lamarRealDiBrowser(j, userWithBestCv, suratFinal, log);
        if (resPortal.ok) hasilAksi.push(resPortal.msg);
      } catch (e) {}

      // 4. Kirim via WhatsApp + CV terpilih
      const teksGabungan = (j.snippet || '') + ' ' + rawPageHtml;
      const waMatch = teksGabungan.match(/(?:wa\\.me\\/|whatsapp[^0-9+]{0,15}|hp[^0-9+]{0,10}|wa[^0-9+]{0,10})((?:\\+62|62|0)8[1-9][0-9\\s-]{7,13})/i);
      if (waMatch && getWaState().status === 'connected') {
        try {
          const waOk = await kirimLamaranWa(waMatch[1], suratFinal, userWithBestCv.cvPath, userWithBestCv.cvName);
          if (waOk) hasilAksi.push(\`WhatsApp (\${waMatch[1].trim()})\`);
        } catch (e) {}
      }

      // 5. Kirim via Gmail + CV terpilih
      const em = teksGabungan.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/);
      if (em && !em[0].includes('sentry') && !em[0].includes('example') && userWithBestCv.cvPath && fs.existsSync(userWithBestCv.cvPath)) {
        try {
          await sendMail(userWithBestCv, em[0], \`Lamaran Kerja: \${j.title} - \${u.name}\`, suratFinal);
          hasilAksi.push(\`Email + \${activeCv ? 'CV #' + activeCv.slot : 'CV'} (\${em[0]})\`);
        } catch (e) {}
      }

      const isSelesai = hasilAksi.length > 0;
      const cat = isSelesai ? 'selesai' : 'belum_selesai';
      const infoCvBadge = activeCv ? \`[CV #\${activeCv.slot}: \${activeCv.label || activeCv.name}] \` : '';
      const st = isSelesai
        ? \`\${infoCvBadge}Terkirim via \${hasilAksi.join(' & ')} (\${matchResult.reason})\`
        : \`\${infoCvBadge}Aman & sesuai karakter — butuh isi formulir pendaftaran / jawab pertanyaan HRD di \${j.sumber}\`;

      log(\`[\${isSelesai ? 'SELESAI' : 'BELUM SELESAI'}] \${j.fullTitle} -> \${infoCvBadge}\${matchResult.reason}\`);
      u.history.unshift({
        id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        category: cat,
        time: new Date().toLocaleString('id-ID'),
        title: j.fullTitle,
        company: j.company,
        loc: j.jobLoc,
        status: st,
        link: j.link
      });
      `;

if (oldLoopBody && oldLoopBody.length > 100) {
  s = s.replace(oldLoopBody, newLoopBody);
}

// Perbarui /api/upload-cv untuk mendukung hingga 4 CV (slot 1..4) & membaca isi PDF
const oldUploadRoute = s.slice(s.indexOf("app.post('/api/upload-cv'"), s.indexOf("app.post('/api/test-gmail'"));
const newUploadRoute = `app.post('/api/upload-cv', async (req, res) => {
  try {
    const db = getDB();
    if (!db.currentUser) return res.json({ ok: false, msg: 'Silakan masuk kembali.' });
    if (!req.body || !req.body.base64) return res.json({ ok: false, msg: 'File CV belum terbaca.' });
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

    const u = db.users[db.currentUser];
    if (!Array.isArray(u.cvs)) u.cvs = getNormalizedCvs(u);

    const slot = Math.min(4, Math.max(1, Number(req.body.slot) || (u.cvs.length + 1)));
    const existingIdx = u.cvs.findIndex(c => c.slot === slot);
    if (existingIdx === -1 && u.cvs.length >= 4) {
      return res.json({ ok: false, msg: 'Maksimal 4 CV. Ganti salah satu slot CV yang ada.' });
    }

    const safeEmail = db.currentUser.replace(/[^a-zA-Z0-9]/g, '_');
    const p = \`uploads/cv_\${safeEmail}_slot\${slot}.pdf\`;
    fs.writeFileSync(p, Buffer.from(req.body.base64.split(',').pop(), 'base64'));

    const rawText = await extractPdfText(p);
    const customLabel = (req.body.label || '').trim();
    const analysis = analyzeCvContent(rawText, req.body.name || \`CV_\${slot}.pdf\`, customLabel);
    const finalLabel = customLabel || analysis.topBidang;

    const cvObj = {
      slot,
      label: finalLabel,
      name: req.body.name || \`CV_\${slot}.pdf\`,
      path: p,
      analysis
    };

    if (existingIdx !== -1) u.cvs[existingIdx] = cvObj;
    else u.cvs.push(cvObj);
    u.cvs.sort((a, b) => a.slot - b.slot);

    // Tetap isi legacy field untuk kompatibilitas
    u.cvName = u.cvs[0].name;
    u.cvPath = u.cvs[0].path;
    setDB(db);

    if (slot === 1) {
      try { await simpanKeDrive(u, p, cvObj.name); } catch (e) {}
    }

    res.json({ ok: true, cv: cvObj, totalCvs: u.cvs.length });
  } catch (e) { res.json({ ok: false, msg: e.message }); }
});

app.post('/api/delete-cv', (req, res) => {
  const db = getDB();
  if (!db.currentUser) return res.json({ ok: false });
  const u = db.users[db.currentUser];
  if (!Array.isArray(u.cvs)) u.cvs = getNormalizedCvs(u);
  if (u.cvs.length <= 1) {
    return res.json({ ok: false, msg: 'Minimal 1 CV harus tetap tersimpan agar AI bisa melamar.' });
  }
  const slot = Number(req.body.slot);
  u.cvs = u.cvs.filter(c => c.slot !== slot);
  u.cvName = u.cvs[0] ? u.cvs[0].name : '';
  u.cvPath = u.cvs[0] ? u.cvs[0].path : '';
  setDB(db);
  res.json({ ok: true });
});

`;

if (oldUploadRoute && oldUploadRoute.length > 50) {
  s = s.replace(oldUploadRoute, newUploadRoute);
}

// Pastikan /api/status mengembalikan array u.cvs yang sudah dinormalisasi
s = s.replace(
  "res.json({ loggedIn: !!db.currentUser,",
  "if (db.currentUser && db.users[db.currentUser]) { db.users[db.currentUser].cvs = getNormalizedCvs(db.users[db.currentUser]); } res.json({ loggedIn: !!db.currentUser,"
);

fs.writeFileSync('server.js', s);
console.log('OTAK MULTI-CV (1-4 CV), KARAKTER PELAMAR & ANTI-PENIPUAN AKTIF!');
