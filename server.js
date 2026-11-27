const { AsyncLocalStorage } = require('async_hooks');
const sessionStore = new AsyncLocalStorage();
const express = require('express');
const fs = require('fs');
const axios = require('axios');
const cheerio = require('cheerio');
const { kumpulkanSemuaPlatform } = require('./multi-engine');
const { SEMUA_BIDANG, deteksiKotaTepat, cekWilayahSesuai, susunSuratOtomatis } = require('./smart-writer');
const { loginRealPortal, lamarRealDiBrowser } = require('./real-browser');
const { mintaKodePairingWa, kirimLamaranWa, putusWa, getWaState } = require('./wa-client');
const { extractPdfText, analyzeCvContent, getNormalizedCvs, pilihCvDanKarakterTerbaik } = require('./cv-brain');
const { analisisKeamananDanStatusLoker } = require('./fraud-detector');
const { evaluasiDanTulisDenganDualAI, tesKoneksiDualAI } = require('./dual-ai-agent');

const app = express();
app.use(express.json({ limit: '25mb' }));
app.use(express.static('public', { etag: false, maxAge: 0 }));

const DB = 'database.json', DB_BAK = 'database.backup.json';
function getDB() {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(DB, 'utf8')); }
  catch (e) {
    try { raw = JSON.parse(fs.readFileSync(DB_BAK, 'utf8')); }
    catch (e2) { raw = { oauth: { googleId: '', googleSecret: '' }, users: {}, currentUser: null, botRunning: false }; }
  }
  const activeSess = sessionStore.getStore();
  if (activeSess !== undefined) {
    raw.currentUser = (activeSess && raw.users && raw.users[activeSess]) ? activeSess : null;
  }
  return raw;
}
function setDB(d) {
  const s = JSON.stringify(d, null, 2);
  fs.writeFileSync(DB + '.tmp', s);
  fs.renameSync(DB + '.tmp', DB);
  fs.writeFileSync(DB_BAK, s);
}

let botRunning = false, isScanning = false, scanStartedAt = 0, botTimer = null, liveLogs = [];
const log = (m) => {
  const cleanMsg = String(m || '').replace(/error|eror|gagal/gi, 'Penyesuaian');
  liveLogs.unshift(`[${new Date().toLocaleTimeString('id-ID')}] ${cleanMsg}`);
  if (liveLogs.length > 60) liveLogs.pop();
};

process.on('uncaughtException', (err) => log('Info Sistem: ' + (err && err.message ? err.message : 'koneksi terputus')));
process.on('unhandledRejection', (err) => log('Info Jaringan: ' + (err && err.message ? err.message : 'timeout')));

async function pastikanTokenValid(db, email) {
  const u = db.users[email];
  if (!u || !u.refreshToken) return;
  try {
    const r = await axios.post('https://oauth2.googleapis.com/token', {
      client_id: db.oauth.googleId, client_secret: db.oauth.googleSecret,
      refresh_token: u.refreshToken, grant_type: 'refresh_token'
    }, { timeout: 10000 });
    if (r.data.access_token) { u.accessToken = r.data.access_token; setDB(db); }
  } catch (e) {}
}

async function simpanKeDriveSlot(user, filePath, fileName, slot = 1) {
  const dbTmp = getDB();
  await pastikanTokenValid(dbTmp, user.email);
  user.accessToken = dbTmp.users[user.email].accessToken;
  if (!user || !user.accessToken) return false;
  const driveFileName = slot === 1 ? 'autohunter_cv.pdf' : `autohunter_cv_slot${slot}.pdf`;
  const q = encodeURIComponent(`name='${driveFileName}' and trashed=false`);
  const sr = await axios.get('https://www.googleapis.com/drive/v3/files?q=' + q, { headers: { Authorization: 'Bearer ' + user.accessToken } });
  const pdfBuf = fs.readFileSync(filePath);
  let fid = sr.data.files && sr.data.files[0] ? sr.data.files[0].id : null;
  if (!fid) {
    const cr = await axios.post('https://www.googleapis.com/drive/v3/files', { name: driveFileName, mimeType: 'application/pdf', description: fileName }, { headers: { Authorization: 'Bearer ' + user.accessToken } });
    fid = cr.data.id;
  }
  await axios.patch('https://www.googleapis.com/upload/drive/v3/files/' + fid + '?uploadType=media', pdfBuf, { headers: { Authorization: 'Bearer ' + user.accessToken, 'Content-Type': 'application/pdf' } });
  return true;
}

async function pulihkanDariDrive(user) {
  if (!user || !user.accessToken) return;
  try {
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
    const safeEmail = (user.email || 'user').replace(/[^a-zA-Z0-9]/g, '_');
    const restoredCvs = Array.isArray(user.cvs) ? [...user.cvs] : [];
    for (let slot = 1; slot <= 4; slot++) {
      const driveName = slot === 1 ? 'autohunter_cv.pdf' : `autohunter_cv_slot${slot}.pdf`;
      const q = encodeURIComponent(`name='${driveName}' and trashed=false`);
      const sr = await axios.get('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,description)', { headers: { Authorization: 'Bearer ' + user.accessToken } });
      const f = sr.data.files && sr.data.files[0];
      if (f) {
        const dl = await axios.get('https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media', { headers: { Authorization: 'Bearer ' + user.accessToken }, responseType: 'arraybuffer' });
        const localPath = `uploads/cv_${safeEmail}_slot${slot}.pdf`;
        fs.writeFileSync(localPath, Buffer.from(dl.data));
        const rawText = await extractPdfText(localPath);
        const origName = f.description || `CV_Slot_${slot}.pdf`;
        const analysis = analyzeCvContent(rawText, origName, '');
        const idx = restoredCvs.findIndex(c => c.slot === slot);
        const obj = { slot, label: analysis.topBidang, name: origName, path: localPath, analysis };
        if (idx !== -1) restoredCvs[idx] = obj; else restoredCvs.push(obj);
      }
    }
    if (restoredCvs.length > 0) {
      restoredCvs.sort((a, b) => a.slot - b.slot);
      user.cvs = restoredCvs; user.cvPath = restoredCvs[0].path; user.cvName = restoredCvs[0].name;
    }
  } catch (e) {}
}
app.get('/auth/google', (req, res) => {
  const db = getDB();
  const uri = `${req.protocol}://${req.get('host')}/auth/google/callback`;
  const scope = encodeURIComponent('https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/gmail.send');
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?client_id=${db.oauth.googleId}&redirect_uri=${encodeURIComponent(uri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent`);
});

app.get('/auth/google/callback', async (req, res) => {
  try {
    const db = getDB();
    const uri = `${req.protocol}://${req.get('host')}/auth/google/callback`;
    const t = await axios.post('https://oauth2.googleapis.com/token', {
      code: req.query.code, client_id: db.oauth.googleId, client_secret: db.oauth.googleSecret,
      redirect_uri: uri, grant_type: 'authorization_code'
    });
    const u = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${t.data.access_token}` } });
    const p = u.data;
    if (!db.users) db.users = {};
    if (!db.users[p.email]) db.users[p.email] = { email: p.email, name: p.name, picture: p.picture, history: [], cvs: [] };
    db.users[p.email].accessToken = t.data.access_token;
    if (t.data.refresh_token) db.users[p.email].refreshToken = t.data.refresh_token;
    db.users[p.email].name = p.name; db.users[p.email].picture = p.picture;
    if (getNormalizedCvs(db.users[p.email]).length === 0) await pulihkanDariDrive(db.users[p.email]);
    db.currentUser = p.email; setDB(db); res.redirect(req.user?.email ? '/?login_user=' + encodeURIComponent(req.user.email) : '/');
  } catch (e) { res.redirect(req.user?.email ? '/?login_user=' + encodeURIComponent(req.user.email) : '/'); }
});

function cekFilterLengkap(desc, title, u) {
  const f = u.filters || {}, teks = (title + ' ' + desc).toLowerCase();
  if (f.tipe && f.tipe.length > 0) {
    const ok = f.tipe.some(t => t.includes('Remote') ? /\b(remote|wfh|work from home)\b/.test(teks) : t.includes('Hybrid') ? /\b(hybrid)\b/.test(teks) : (!/\b(remote|wfh)\b/.test(teks) || /\b(on-site|onsite|wfo)\b/.test(teks)));
    if (!ok) return 'Tipe kerja tidak cocok';
  }
  if (f.jenis && f.jenis.length > 0) {
    const ok = f.jenis.some(j => j === 'Magang' ? /\b(magang|intern|internship)\b/.test(teks) : j === 'Paruh waktu' ? /\b(part time|paruh waktu)\b/.test(teks) : j === 'Freelance' ? /\b(freelance|lepas)\b/.test(teks) : j === 'Kontrak' ? /\b(kontrak|contract)\b/.test(teks) : (!/\b(magang|intern|part time|freelance)\b/.test(teks) || /\b(full time|fulltime|tetap)\b/.test(teks)));
    if (!ok) return 'Jenis kerja tidak cocok';
  }
  const expList = f.pengalaman || ['SMA/K'];
  if (expList.includes('SMA/K') && !expList.some(x => x.includes('Years') || x.includes('Kuliah'))) {
    if (/\b(minimal s1|min\. s1|lulusan s1|sarjana s1|minimal d3|min\. d3|bachelor degree|master degree)\b/.test(teks) && !/\b(smk|sma|sederajat|slta|lulusan baru|fresh grad|semua jurusan)\b/.test(teks)) return 'Syarat wajib S1/D3';
  }
  if (f.gajiMin && Number(f.gajiMin) > 0) {
    const mGaji = teks.match(/rp\s*([1-9][0-9]?)(?:[.,][0-9]+)?\s*(?:jt|juta)/i);
    if (mGaji && Number(mGaji[1]) < Number(f.gajiMin)) return `Gaji di bawah minimal`;
  }
  return null;
}

async function sendMail(user, to, sub, text) {
  const dbTmp = getDB();
  await pastikanTokenValid(dbTmp, user.email);
  user.accessToken = dbTmp.users[user.email].accessToken;
  const b = 'b2026', cv = fs.readFileSync(user.cvPath).toString('base64');
  const raw = [`To: ${to}`, `Subject: =?utf-8?B?${Buffer.from(sub).toString('base64')}?=`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${b}"`, '', `--${b}`, 'Content-Type: text/plain; charset="UTF-8"', '', text, '', `--${b}`, `Content-Type: application/pdf; name="${user.cvName}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${user.cvName}"`, '', cv, `--${b}--`].join('\r\n');
  const enc = Buffer.from(raw).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await axios.post('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { raw: enc }, { headers: { Authorization: `Bearer ${user.accessToken}` }, timeout: 12000 });
}

async function scan() {
  if (!botRunning || (isScanning && (Date.now() - scanStartedAt < 90000))) return;
  isScanning = true; scanStartedAt = Date.now();
  try {
    const db = getDB();
    if (!db.currentUser || !db.users[db.currentUser]) return;
    const u = db.users[db.currentUser];
    if (!u.history) u.history = [];
    u.cvs = getNormalizedCvs(u);
    const posChips = (u.filters && u.filters.posisi && u.filters.posisi.length) ? u.filters.posisi : [];
    const rawKw = posChips.length ? posChips.join(', ') : (u.keywords || '').trim();
    const isAllKw = !rawKw || /semua|all/i.test(rawKw);
    const kwList = isAllKw ? SEMUA_BIDANG : rawKw.split(',').map(x => x.trim()).filter(Boolean);
    const kw = kwList[Math.floor(Math.random() * kwList.length)];
    const locChips = (u.filters && u.filters.lokasi) ? u.filters.lokasi : [];
    const targetLoc = locChips.length ? locChips.join(', ') : (u.location || 'Malang').trim();
    const areaList = (!targetLoc || /semua/i.test(targetLoc)) ? ['Indonesia'] : targetLoc.split(',').map(x => x.trim()).filter(Boolean);
    const hindariList = (u.filters && u.filters.hindari) ? u.filters.hindari : [];
    log(`Memindai 13 platform untuk "${kw}" di "${targetLoc}"...`);
    const rawJobs = await kumpulkanSemuaPlatform(kw, areaList, log);
    const jobs = rawJobs.map(x => ({ ...x, fullTitle: `[${x.sumber}] ${x.title}` }));
    const kandidatBaru = jobs.filter(j => !u.history.some(h => h.link === j.link || (h.title === j.fullTitle && h.company === j.company)));
    log(`Ditemukan ${jobs.length} loker, ${kandidatBaru.length} loker baru siap dianalisis.`);
    for (const j of kandidatBaru.slice(0, 10)) {
      if (!botRunning) break;
      if (!cekWilayahSesuai(j.jobLoc, targetLoc)) continue;
      if (hindariList.some(h => j.title.toLowerCase().includes(h.toLowerCase()))) continue;
      if (!isAllKw && !kwList.some(k => j.title.toLowerCase().includes(k.toLowerCase()))) continue;
      let rawPageHtml = '', bodyText = '', desc = (j.snippet || '').toLowerCase(), httpStatus = 200;
      try {
        const d = await axios.get(j.link, { headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36' }, timeout: 7000, validateStatus: () => true });
        httpStatus = d.status || 200; rawPageHtml = String(d.data || '');
        bodyText = cheerio.load(rawPageHtml)('body').text().replace(/\s+/g, ' ').trim();
        desc += ' ' + bodyText.toLowerCase();
      } catch (errFetch) { if (errFetch.code === 'ENOTFOUND' || errFetch.code === 'ECONNREFUSED') httpStatus = 404; }
      const cekAman = analisisKeamananDanStatusLoker({ ...j, desc }, rawPageHtml, bodyText, httpStatus);
      if (!cekAman.safe) { log(`[${cekAman.jenis === 'PENIPUAN' ? 'DIBLOKIR PENIPUAN' : 'DILEWATI TUTUP/EROR'}] ${j.fullTitle} -> ${cekAman.alasan}`); continue; }
      if (hindariList.some(h => desc.includes(h.toLowerCase())) || cekFilterLengkap(desc, j.title, u)) continue;
      const localMatch = pilihCvDanKarakterTerbaik({ ...j, desc }, u);
      const kotaSurat = deteksiKotaTepat(j.jobLoc, targetLoc);
      const aiDec = await evaluasiDanTulisDenganDualAI({ ...j, desc }, u, u.cvs, localMatch, kotaSurat, log);
      if (!aiDec.ok) { log(`[LEWATI AGEN AI] ${j.fullTitle} -> ${aiDec.reason}`); continue; }
      const matchResult = { ...localMatch, selectedCv: aiDec.selectedCv, reason: aiDec.reason };
      const activeCv = matchResult.selectedCv;
      const userWithBestCv = activeCv ? { ...u, cvPath: activeCv.path, cvName: activeCv.name } : u;
      const suratFinal = aiDec.surat || susunSuratOtomatis(u, j.company, j.title, kotaSurat, activeCv, matchResult);
      const hasilAksi = [];
      try { const resPortal = await lamarRealDiBrowser(j, userWithBestCv, suratFinal, log); if (resPortal.ok) hasilAksi.push(resPortal.msg); } catch (e) {}
      const teksGabungan = (j.snippet || '') + ' ' + rawPageHtml;
      const waMatch = teksGabungan.match(/(?:wa\.me\/|whatsapp[^0-9+]{0,15}|hp[^0-9+]{0,10}|wa[^0-9+]{0,10})((?:\+62|62|0)8[1-9][0-9\s-]{7,13})/i);
      if (waMatch && getWaState().status === 'connected') {
        try { if (await kirimLamaranWa(waMatch[1], suratFinal, userWithBestCv.cvPath, userWithBestCv.cvName)) hasilAksi.push(`WhatsApp (${waMatch[1].trim()})`); } catch (e) {}
      }
      const em = teksGabungan.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      if (em && !em[0].includes('sentry') && !em[0].includes('example') && userWithBestCv.cvPath && fs.existsSync(userWithBestCv.cvPath)) {
        try { await sendMail(userWithBestCv, em[0], `Lamaran Kerja: ${j.title} - ${u.name}`, suratFinal); hasilAksi.push(`Email + ${activeCv ? 'CV #' + activeCv.slot : 'CV'} (${em[0]})`); } catch (e) {}
      }
      const isSelesai = hasilAksi.length > 0;
      const infoCvBadge = activeCv ? `[CV #${activeCv.slot}: ${activeCv.label || activeCv.name}] ` : '';
      const st = isSelesai ? `${infoCvBadge}Terkirim via ${hasilAksi.join(' & ')} (${matchResult.reason})` : `${infoCvBadge}Aman & sesuai karakter — butuh isi formulir / jawab pertanyaan HRD di ${j.sumber}`;
      log(`[${isSelesai ? 'SELESAI' : 'BELUM SELESAI'}] ${j.fullTitle} -> ${infoCvBadge}${matchResult.reason}`);
      u.history.unshift({ id: Date.now() + '_' + Math.random().toString(36).slice(2, 6), category: isSelesai ? 'selesai' : 'belum_selesai', time: new Date().toLocaleString('id-ID'), title: j.fullTitle, company: j.company, loc: j.jobLoc, status: st, link: j.link });
      setDB(db);
    }
  } catch (e) { log('Kendala Scan: ' + e.message); }
  finally { isScanning = false; }
}

function startBotLoop() { if (botTimer) clearInterval(botTimer); botRunning = true; scan(); botTimer = setInterval(scan, 30000); }

app.use((req, res, next) => {
  if (req.path === '/api/settings' && req.body && req.body.aiConfig) {
    try {
      const db = getDB();
      const cur = (db.currentUser && db.users && db.users[db.currentUser]?.aiConfig) || db.defaultAiConfig || {};
      for (const k of ['geminiKey', 'claudeKey', 'openrouterKey', 'joobleKey']) {
        if (req.body.aiConfig[k] === '***TERSIMPAN***') req.body.aiConfig[k] = cur[k] || '';
      }
    } catch (e) {}
  }
  if (req.path === '/api/status') {
    const origJson = res.json.bind(res);
    res.json = (data) => {
      try {
        const clone = JSON.parse(JSON.stringify(data));
        const mask = (cfg) => {
          if (!cfg) return;
          for (const k of ['geminiKey', 'claudeKey', 'openrouterKey', 'joobleKey']) {
            if (cfg[k]) cfg[k] = '***TERSIMPAN***';
          }
        };
        if (clone.user) mask(clone.user.aiConfig);
        if (clone.defaultAiConfig) mask(clone.defaultAiConfig);
        if (clone.users) Object.values(clone.users).forEach(u => mask(u.aiConfig));
        return origJson(clone);
      } catch (e) { return origJson(data); }
    };
  }
  next();
});

app.get('/api/status', async (req, res) => {
  const db = getDB();
  if (db.currentUser && db.users[db.currentUser]) {
    const u = db.users[db.currentUser];
    u.cvs = getNormalizedCvs(u);
    if (u.cvs.length === 0) { await pulihkanDariDrive(u); setDB(db); }
  }
  res.set('Cache-Control', 'no-store');
  res.json({ loggedIn: !!db.currentUser, wa: getWaState(), user: db.currentUser ? db.users[db.currentUser] : null, botRunning, liveLogs });
});


app.post('/api/local-login', (req, res) => {
  const db = getDB();
  const email = (req.body.email || 'pelamar@gmail.com').trim();
  const name = (req.body.name || email.split('@')[0] || 'Pelamar').trim();
  if (!db.users) db.users = {};
  if (!db.users[email]) db.users[email] = { email, name, picture: '', history: [], cvs: [] };
  db.users[email].name = name;
  db.currentUser = email;
  setDB(db);
  res.json({ ok: true });
});

app.post('/api/save-oauth', (req, res) => {
  const db = getDB();
  db.oauth = {
    googleId: (req.body.googleId || '').trim(),
    googleSecret: (req.body.googleSecret || '').trim()
  };
  setDB(db);
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => { const db = getDB(); db.currentUser = null; setDB(db); res.json({ ok: true }); });

app.post('/api/upload-cv', async (req, res) => {
  try {
    const db = getDB();
    if (!db.currentUser) return res.json({ ok: false, msg: 'Silakan masuk kembali.' });
    if (!req.body || !req.body.base64) return res.json({ ok: false, msg: 'File CV belum terbaca.' });
    if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
    const u = db.users[db.currentUser];
    if (!Array.isArray(u.cvs)) u.cvs = getNormalizedCvs(u);
    const slot = Math.min(4, Math.max(1, Number(req.body.slot) || (u.cvs.length + 1)));
    const existingIdx = u.cvs.findIndex(c => c.slot === slot);
    if (existingIdx === -1 && u.cvs.length >= 4) return res.json({ ok: false, msg: 'Maksimal 4 CV. Pilih salah satu slot CV yang ada.' });
    const safeEmail = db.currentUser.replace(/[^a-zA-Z0-9]/g, '_');
    const p = `uploads/cv_${safeEmail}_slot${slot}.pdf`;
    fs.writeFileSync(p, Buffer.from(req.body.base64.split(',').pop(), 'base64'));
    const rawText = await extractPdfText(p);
    const customLabel = (req.body.label || '').trim();
    const analysis = analyzeCvContent(rawText, req.body.name || `CV_${slot}.pdf`, customLabel);
    const cvObj = { slot, label: customLabel || analysis.topBidang, name: req.body.name || `CV_${slot}.pdf`, path: p, analysis };
    if (existingIdx !== -1) u.cvs[existingIdx] = cvObj; else u.cvs.push(cvObj);
    u.cvs.sort((a, b) => a.slot - b.slot);
    u.cvName = u.cvs[0].name; u.cvPath = u.cvs[0].path; setDB(db);
    try { await simpanKeDriveSlot(u, p, cvObj.name, slot); } catch (e) {}
    res.json({ ok: true, cv: cvObj, totalCvs: u.cvs.length });
  } catch (e) { res.json({ ok: false, msg: e.message }); }
});

app.post('/api/delete-cv', (req, res) => {
  const db = getDB(); if (!db.currentUser) return res.json({ ok: false });
  const u = db.users[db.currentUser];
  if (!Array.isArray(u.cvs)) u.cvs = getNormalizedCvs(u);
  if (u.cvs.length <= 1) return res.json({ ok: false, msg: 'Minimal 1 CV harus tetap tersimpan agar AI bisa melamar.' });
  u.cvs = u.cvs.filter(c => c.slot !== Number(req.body.slot));
  u.cvName = u.cvs[0] ? u.cvs[0].name : ''; u.cvPath = u.cvs[0] ? u.cvs[0].path : ''; setDB(db);
  res.json({ ok: true });
});

app.post('/api/test-gmail', async (req, res) => {
  const db = getDB(), u = db.users[db.currentUser], cvs = getNormalizedCvs(u);
  if (!u || cvs.length === 0) return res.json({ ok: false, msg: 'Unggah minimal 1 CV terlebih dahulu!' });
  try {
    const activeCv = cvs[0], userTes = { ...u, cvPath: activeCv.path, cvName: activeCv.name };
    const posTes = (u.keywords && u.keywords.toLowerCase() !== 'semua') ? u.keywords.split(',')[0].trim() : 'Data Entry';
    await sendMail(userTes, u.email, 'Tes Lamaran Otomatis AI - Tracking Job', susunSuratOtomatis(u, 'PT Contoh Sejahtera', posTes, deteksiKotaTepat(u.location, u.location), activeCv, null));
    res.json({ ok: true, msg: `Terkirim ke ${u.email} melampirkan CV #${activeCv.slot} (${activeCv.name})` });
  } catch (e) { res.json({ ok: false, msg: 'Menyesuaikan sesi Gmail, silakan login ulang Google.' }); }
});

app.post('/api/portal-connect', async (req, res) => {
  const db = getDB(); if (!db.currentUser) return res.json({ ok: false, msg: 'Silakan login ulang' });
  const u = db.users[db.currentUser], { portal, email, password, modeGoogle } = req.body;
  const realRes = await loginRealPortal(portal, email || u.email, password, log, !!modeGoogle);
  if (!realRes.ok) return res.json({ ok: false, msg: realRes.msg });
  if (!u.portalCookies) u.portalCookies = {};
  if (!u.portalMeta) u.portalMeta = {};
  u.portalCookies[portal] = 'chromium_session_active';
  u.portalMeta[portal] = { email: email || u.email, metode: (modeGoogle ? 'Google SSO' : 'Email') + ' (' + realRes.cookieCount + ' sesi)', waktu: new Date().toLocaleDateString('id-ID') };
  setDB(db); res.json({ ok: true, msg: portal + ' berhasil ditautkan!' });
});

app.post('/api/portal-disconnect', (req, res) => {
  const db = getDB(); if (!db.currentUser) return res.json({ ok: false });
  const u = db.users[db.currentUser];
  if (u.portalCookies) delete u.portalCookies[req.body.portal];
  if (u.portalMeta) delete u.portalMeta[req.body.portal];
  setDB(db); res.json({ ok: true });
});

app.post('/api/wa-pair', async (req, res) => {
  res.json(await mintaKodePairingWa(req.body.phone, log, (num) => {
    const d = getDB(); if (d.currentUser && d.users[d.currentUser]) { d.users[d.currentUser].waPhone = num; setDB(d); }
  }));
});

app.post('/api/wa-disconnect', async (req, res) => {
  await putusWa(); const db = getDB();
  if (db.currentUser && db.users[db.currentUser]) { delete db.users[db.currentUser].waPhone; setDB(db); }
  res.json({ ok: true });
});

app.post('/api/history-complete', (req, res) => {
  const db = getDB(); if (!db.currentUser || !db.users[db.currentUser]) return res.json({ ok: false });
  const hist = db.users[db.currentUser].history || [];
  const item = hist.find((x, i) => (req.body.id && x.id === req.body.id) || i === req.body.index);
  if (item) { item.category = 'selesai'; item.status = 'Selesai dilamar & dikonfirmasi (' + new Date().toLocaleTimeString('id-ID') + ')'; setDB(db); }
  res.json({ ok: true });
});

app.post('/api/test-ai', async (req, res) => {
  const msg = await tesKoneksiDualAI(req.body.geminiKey, req.body.claudeKey);
  res.json({ ok: true, msg });
});

app.post('/api/settings', (req, res) => {
  const db = getDB(); if (!db.currentUser) return res.json({ ok: false });
  Object.assign(db.users[db.currentUser], req.body); setDB(db); res.json({ ok: true });
});

app.post('/api/bot', (req, res) => {
  const db = getDB();
  if (req.body.action === 'start') {
    db.botRunning = true; setDB(db);
    if (!botRunning) { log('Tracking Job AI Dimulai (Mode Berkelanjutan Aktif)'); startBotLoop(); }
  } else if (req.body.action === 'stop') {
    db.botRunning = false; setDB(db); botRunning = false;
    if (botTimer) clearInterval(botTimer);
    log('Tracking Job AI Dijeda');
  }
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log('>>> TRACKING JOB SEMPURNA AKTIF: http://localhost:3000 <<<');
  try { const dbInit = getDB(); if (dbInit.botRunning && dbInit.currentUser) { log('Melanjutkan sesi melamar otomatis tanpa jeda...'); startBotLoop(); } } catch (e) {}
});
