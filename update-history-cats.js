const fs = require('fs');

// 1. Perbarui pencatatan kategori & endpoint Tandai Selesai di server.js
let s = fs.readFileSync('server.js', 'utf8');

const oldHistPush = `const st = hasilAksi.length > 0 ? 'Terkirim via ' + hasilAksi.join(' & ') : \`Siap Lamar (\${j.sumber})\`;
      log(\`SUKSES: \${j.fullTitle} - \${j.company} -> \${st}\`);
      u.history.unshift({ time: new Date().toLocaleString('id-ID'), title: j.fullTitle, company: j.company, loc: j.jobLoc, status: st, link: j.link });`;

const newHistPush = `const isSelesai = hasilAksi.length > 0;
      const cat = isSelesai ? 'selesai' : 'belum_selesai';
      const st = isSelesai
        ? 'Terkirim via ' + hasilAksi.join(' & ')
        : \`Sesuai kualifikasi — butuh isi formulir pendaftaran / jawab pertanyaan HRD di \${j.sumber}\`;
      log(\`[\${isSelesai ? 'SELESAI' : 'BUTUH AKSI'}] \${j.fullTitle} - \${j.company} -> \${st}\`);
      u.history.unshift({ id: Date.now() + '_' + Math.random().toString(36).slice(2, 6), category: cat, time: new Date().toLocaleString('id-ID'), title: j.fullTitle, company: j.company, loc: j.jobLoc, status: st, link: j.link });`;

if (s.includes("const st = hasilAksi.length > 0")) {
  s = s.replace(oldHistPush, newHistPush);
}

const completeRoute = `
app.post('/api/history-complete', (req, res) => {
  const db = getDB();
  if (!db.currentUser || !db.users[db.currentUser]) return res.json({ ok: false });
  const hist = db.users[db.currentUser].history || [];
  const item = hist.find((x, i) => (req.body.id && x.id === req.body.id) || i === req.body.index);
  if (item) {
    item.category = 'selesai';
    item.status = 'Selesai dilamar manual & dikonfirmasi (' + new Date().toLocaleTimeString('id-ID') + ')';
    setDB(db);
  }
  res.json({ ok: true });
});
`;

if (!s.includes('/api/history-complete')) {
  s = s.replace("app.post('/api/settings',", completeRoute + "\napp.post('/api/settings',");
}
fs.writeFileSync('server.js', s);

// 2. Perbarui UI Tab Riwayat di public/index.html dengan 2 sub-tab kategori
let h = fs.readFileSync('public/index.html', 'utf8');

const oldTab3 = `<div id="t3" class="card" style="display:none">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <b style="font-size:15px">Riwayat Lamaran</b>
          <span id="histCountBadge" style="font-size:11px;color:var(--blue);font-weight:700">0 Lamaran</span>
        </div>
        <div id="histList" style="font-size:12px;color:var(--muted)">Belum ada riwayat lamaran.</div>
      </div>`;

const newTab3 = `<div id="t3" class="card" style="display:none">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <b style="font-size:15px">Riwayat Lamaran</b>
          <span id="histCountBadge" style="font-size:11px;color:var(--blue);font-weight:700">0 Total</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
          <button id="btnCatSelesai" onclick="setHistCat('selesai')" style="padding:9px 8px;border-radius:10px;font-size:12px;background:#10b981;color:#fff">✓ Selesai (<span id="cntSelesai">0</span>)</button>
          <button id="btnCatBelum" onclick="setHistCat('belum_selesai')" style="padding:9px 8px;border-radius:10px;font-size:12px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1">⏳ Belum Selesai (<span id="cntBelum">0</span>)</button>
        </div>
        <div id="histList" style="font-size:12px;color:var(--muted)">Belum ada riwayat lamaran.</div>
      </div>`;

h = h.replace(oldTab3, newTab3);

// Tambahkan dukungan fallback localStorage untuk mode standalone
h = h.replace(
  "if (url === '/api/portal-disconnect') delete st.user.portalMeta[b.portal];",
  "if (url === '/api/portal-disconnect') delete st.user.portalMeta[b.portal];\n        if (url === '/api/history-complete' && st.user.history[b.index]) { st.user.history[b.index].category = 'selesai'; st.user.history[b.index].status = 'Selesai dilamar manual'; }"
);

const histRenderScript = `
    let activeHistCat = 'selesai', lastHistCache = [];

    function isItemSelesai(item) {
      if (item.category === 'selesai') return true;
      if (item.category === 'belum_selesai') return false;
      const st = (item.status || '').toLowerCase();
      return st.includes('terkirim') || st.includes('terlamar') || st.includes('selesai');
    }

    function setHistCat(cat) {
      activeHistCat = cat;
      const bSel = document.getElementById('btnCatSelesai');
      const bBel = document.getElementById('btnCatBelum');
      if (cat === 'selesai') {
        bSel.style.background = '#10b981'; bSel.style.color = '#fff'; bSel.style.border = 'none';
        bBel.style.background = '#f1f5f9'; bBel.style.color = '#475569'; bBel.style.border = '1px solid #cbd5e1';
      } else {
        bBel.style.background = '#f59e0b'; bBel.style.color = '#fff'; bBel.style.border = 'none';
        bSel.style.background = '#f1f5f9'; bSel.style.color = '#475569'; bSel.style.border = '1px solid #cbd5e1';
      }
      renderHistList();
    }

    async function markHistDone(idx, id) {
      await apiCall('/api/history-complete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index: idx, id })
      });
      load();
    }

    function renderHistList() {
      const listSel = [], listBel = [];
      lastHistCache.forEach((item, idx) => {
        const wrapped = { ...item, _idx: idx };
        if (isItemSelesai(item)) listSel.push(wrapped);
        else listBel.push(wrapped);
      });
      if (document.getElementById('cntSelesai')) cntSelesai.innerText = listSel.length;
      if (document.getElementById('cntBelum')) cntBelum.innerText = listBel.length;
      sentStat.innerText = listSel.length;
      histCountBadge.innerText = lastHistCache.length + ' Total';

      const shown = activeHistCat === 'selesai' ? listSel : listBel;
      if (!shown.length) {
        histList.innerHTML = activeHistCat === 'selesai'
          ? '<div style="text-align:center;padding:18px;color:#64748b">Belum ada lamaran yang selesai terkirim.</div>'
          : '<div style="text-align:center;padding:18px;color:#64748b">Tidak ada lowongan yang menunggu pengisian formulir / pertanyaan HRD.</div>';
        return;
      }

      histList.innerHTML = shown.map(i => {
        const selesai = activeHistCat === 'selesai';
        return \`<div style="background:\${selesai ? '#f8fafc' : '#fffbeb'};border:1.5px solid \${selesai ? '#e2e8f0' : '#fcd34d'};padding:12px;border-radius:12px;margin-bottom:9px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
            <div style="font-weight:700;font-size:13px;color:#0f172a">\${i.title}</div>
            <span style="font-size:10px;font-weight:700;padding:3px 7px;border-radius:99px;white-space:nowrap;background:\${selesai ? '#dcfce7' : '#fef3c7'};color:\${selesai ? '#15803d' : '#b45309'}">\${selesai ? '✓ Selesai' : '⏳ Butuh Aksi'}</span>
          </div>
          <div style="color:#475569;font-size:11px;margin:3px 0">\${i.company} • \${i.loc || ''}</div>
          <div style="color:\${selesai ? '#059669' : '#b45309'};font-weight:600;font-size:11px;margin-top:5px;line-height:1.4">\${i.status}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding-top:7px;border-top:1px dashed \${selesai ? '#e2e8f0' : '#fde68a'};font-size:10px;color:#94a3b8">
            <span>\${i.time}</span>
            <div style="display:flex;gap:8px;align-items:center">
              \${i.link ? \`<a href="\${i.link}" target="_blank" style="color:#2563eb;font-weight:700;text-decoration:none">\${selesai ? 'Lihat →' : 'Isi Formulir →'}</a>\` : ''}
              \${!selesai ? \`<button onclick="markHistDone(\${i._idx}, '\${i.id || ''}')" style="width:auto;padding:4px 8px;background:#10b981;color:#fff;font-size:10px;border-radius:6px">Tandai Selesai ✓</button>\` : ''}
            </div>
          </div>
        </div>\`;
      }).join('');
    }
`;

h = h.replace('async function load() {', histRenderScript + '\n    async function load() {');
h = h.replace(
  /sentStat\.innerText = hist\.length;[\s\S]*?if \(hist\.length\) histList\.innerHTML = hist\.map[\s\S]*?\)\.join\(''\);/,
  'lastHistCache = hist; renderHistList();'
);

fs.writeFileSync('public/index.html', h);
console.log('KATEGORI RIWAYAT SELESAI & BELUM SELESAI BERHASIL DIPASANG!');
