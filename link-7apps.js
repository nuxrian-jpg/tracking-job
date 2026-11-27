const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');
s = "const { lamarKeAkunPortal } = require('./portal-apply');\n" + s;

const applyLogic = `
      let st = 'Siap Lamar via Profil ' + j.sumber;
      try {
        const gabunganAwal = (j.snippet || '').toLowerCase();
        const d = await axios.get(j.link, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 8000 });
        const desc = gabunganAwal + ' ' + cheerio.load(d.data)('body').text().toLowerCase();
        if (hindariList.some(h => desc.includes(h.toLowerCase()))) { log('Lewati (Deskripsi memuat pekerjaan tidak disukai): ' + j.fullTitle); continue; }
        const gagalFilter = cekFilterLengkap(desc, j.title, u);
        if (gagalFilter) { log('Lewati (' + gagalFilter + '): ' + j.fullTitle); continue; }

        const kotaSurat = deteksiKotaTepat(j.jobLoc, targetLoc);
        const suratFinal = susunSuratOtomatis(u, j.company, j.title, kotaSurat);

        // 1. Coba tembak langsung ke akun portal (KitaLulus, JobStreet, Glints, LinkedIn, SIAPkerja, Dealls, Cari Lowongan)
        const resPortal = await lamarKeAkunPortal(j, u, suratFinal);
        if (resPortal.ok) {
          st = resPortal.msg;
        } else {
          st = resPortal.reason;
        }

        // 2. Jika ada Email HRD, kirim juga via Gmail + CV PDF
        const em = ((j.snippet || '') + ' ' + d.data).match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/);
        if (em && u.cvPath && fs.existsSync(u.cvPath)) {
          await sendMail(u, em[0], 'Lamaran Kerja: ' + j.title + ' - ' + u.name, suratFinal);
          st = 'Terkirim Email + CV (' + em[0] + ') & ' + st;
        }
      } catch (e) {}
`;

s = s.replace(/let st = 'Siap Lamar via Profil ' \+ j\.sumber;[\s\S]*?\} catch \(e\) \{\}/, applyLogic);
fs.writeFileSync('server.js', s);

// Tambahkan Kartu Koneksi Akun 7 Aplikasi di Tab CV & Surat
let h = fs.readFileSync('public/index.html', 'utf8');
const portalCard = `
        <div class="card">
          <b>3. Koneksi Akun 7 Aplikasi (<span id="lblAccEmail">wisnugtg80@gmail.com</span>)</b>
          <div style="font-size:11px;color:var(--muted);margin:4px 0 8px 0">Pilih aplikasi yang sudah kamu login dengan akun Google-mu agar AI mengirim lamaran langsung ke riwayat aplikasi tersebut:</div>
          <select id="selPortalName">
            <option value="KitaLulus">KitaLulus</option>
            <option value="JobStreet">JobStreet</option>
            <option value="Glints TapLoker">Glints TapLoker</option>
            <option value="LinkedIn">LinkedIn</option>
            <option value="SIAPkerja">SIAPkerja (Kemnaker)</option>
            <option value="Dealls Jobs">Dealls Jobs</option>
            <option value="Cari Lowongan">Cari Lowongan</option>
          </select>
          <input type="text" id="inpPortalCookie" placeholder="Tempel Cookie / Token sesi akun dari browser HP...">
          <button class="btn-p" onclick="savePortalSession()">Hubungkan Akun Aplikasi Ini</button>
        </div>`;

h = h.replace('<div id="t3" class="card"', portalCard + '\n      </div>\n      <div id="t3" class="card"');
h = h.replace('<div id="t2" style="display:none">', '<div id="t2" style="display:none">');
h = h.replace('</div>\n\n      <!-- TAB 3: RIWAYAT -->', '<!-- TAB 3: RIWAYAT -->');

const jsPortal = `
    let userCookies = {};
    async function savePortalSession() {
      const pName = selPortalName.value;
      const cVal = inpPortalCookie.value.trim();
      if (!cVal) return alert('Tempelkan Cookie/Token sesi dari akun ' + pName + ' terlebih dahulu.');
      userCookies[pName] = cVal;
      await fetch('/api/settings', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ portalCookies: userCookies })
      });
      inpPortalCookie.value = '';
      alert('Akun ' + pName + ' berhasil dihubungkan ke Tracking Job!');
    }
`;
h = h.replace('async function saveFilter(){', jsPortal + '\n    async function saveFilter(){');
h = h.replace('uEmail.innerText = d.user.email;', 'uEmail.innerText = d.user.email; if(document.getElementById("lblAccEmail")) lblAccEmail.innerText = d.user.email; userCookies = d.user.portalCookies || {};');

fs.writeFileSync('public/index.html', h);
console.log('7 PLATFORM PENCARI KERJA & AUTO-APPLY AKUN AKTIF!');
