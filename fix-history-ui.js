const fs = require('fs');

// 1. Pastikan server.js memiliki endpoint /api/history-complete & tanpa cache statis
let s = fs.readFileSync('server.js', 'utf8');
s = s.replace("app.use(express.static('public'));", "app.use(express.static('public', { etag: false, maxAge: 0 }));");

const completeRoute = `
app.post('/api/history-complete', (req, res) => {
  const db = getDB();
  if (!db.currentUser || !db.users[db.currentUser]) return res.json({ ok: false });
  const hist = db.users[db.currentUser].history || [];
  const item = hist.find((x, i) => (req.body.id && x.id === req.body.id) || i === req.body.index);
  if (item) {
    item.category = 'selesai';
    item.status = 'Selesai dilamar & dikonfirmasi (' + new Date().toLocaleTimeString('id-ID') + ')';
    setDB(db);
  }
  res.json({ ok: true });
});
`;

if (!s.includes('/api/history-complete')) {
  s = s.replace("app.listen(3000", completeRoute + "\napp.listen(3000");
}
fs.writeFileSync('server.js', s);

// 2. Ganti seluruh kontainer tab Riwayat (id="t3") dengan fungsi pemotong tag seimbang
function replaceDivById(html, idAttr, replacement) {
  const marker = `id="${idAttr}"`;
  const pos = html.indexOf(marker);
  if (pos === -1) return html;
  const start = html.lastIndexOf('<div', pos);
  let depth = 0, i = start;
  while (i < html.length) {
    const nextOpen = html.indexOf('<div', i);
    const nextClose = html.indexOf('</div>', i);
    if (nextClose === -1) break;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth++;
      i = nextOpen + 4;
    } else {
      depth--;
      i = nextClose + 6;
      if (depth === 0) return html.slice(0, start) + replacement + html.slice(i);
    }
  }
  return html;
}

let h = fs.readFileSync('public/index.html', 'utf8');

const newTab3 = `<div id="t3" class="card" style="display:none">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <b style="font-size:15px">Riwayat Lamaran</b>
          <span id="histTotalBadge" style="font-size:11px;color:#2563eb;font-weight:700">0 Total</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
          <button type="button" id="btnCatSelesai" onclick="setHistCat('selesai')" style="padding:10px 6px;border-radius:10px;font-size:12px;background:#10b981;color:#fff;border:none">✓ Selesai (<span id="cntSelesai">0</span>)</button>
          <button type="button" id="btnCatBelum" onclick="setHistCat('belum_selesai')" style="padding:10px 6px;border-radius:10px;font-size:12px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1">⏳ Belum Selesai (<span id="cntBelum">0</span>)</button>
        </div>
        <div id="histCatDesc" style="font-size:11px;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;padding:8px 10px;border-radius:9px;margin-bottom:10px">
          Lamaran yang sudah berhasil terkirim lewat Email/WhatsApp atau diterima sistem HRD.
        </div>
        <div id="histList" style="font-size:12px;color:var(--muted)">Memuat riwayat...</div>
      </div>`;

h = replaceDivById(h, 't3', newTab3);

// Cegah skrip render lama menimpa histList
h = h.replace(/histList\.innerHTML\s*=/g, 'window._skipOldHist =');

const histScript = `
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
      const desc = document.getElementById('histCatDesc');
      if (cat === 'selesai') {
        bSel.style.background = '#10b981'; bSel.style.color = '#fff'; bSel.style.border = 'none';
        bBel.style.background = '#f1f5f9'; bBel.style.color = '#475569'; bBel.style.border = '1px solid #cbd5e1';
        desc.style.color = '#15803d'; desc.style.background = '#f0fdf4'; desc.style.borderColor = '#bbf7d0';
        desc.innerText = 'Lamaran yang sudah berhasil terkirim lewat Email/WhatsApp atau diterima sistem HRD.';
      } else {
        bBel.style.background = '#f59e0b'; bBel.style.color = '#fff'; bBel.style.border = 'none';
        bSel.style.background = '#f1f5f9'; bSel.style.color = '#475569'; bSel.style.border = '1px solid #cbd5e1';
        desc.style.color = '#b45309'; desc.style.background = '#fffbeb'; desc.style.borderColor = '#fde68a';
        desc.innerText = 'Loker sesuai kualifikasi yang butuh bantuanmu untuk menjawab pertanyaan HRD atau mengisi formulir pendaftaran.';
      }
      renderHistList();
    }

    async function markHistDone(idx, id) {
      await fetch('/api/history-complete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index: idx, id })
      });
      load();
    }

    function syncHistoryCategories(histArr) {
      lastHistCache = Array.isArray(histArr) ? histArr : [];
      renderHistList();
    }

    function renderHistList() {
      const box = document.getElementById('histList');
      if (!box) return;
      const listSel = [], listBel = [];
      lastHistCache.forEach((item, idx) => {
        const w = Object.assign({}, item, { _idx: idx });
        if (isItemSelesai(item)) listSel.push(w);
        else listBel.push(w);
      });
      if (document.getElementById('cntSelesai')) cntSelesai.innerText = listSel.length;
      if (document.getElementById('cntBelum')) cntBelum.innerText = listBel.length;
      if (document.getElementById('sentStat')) sentStat.innerText = listSel.length;
      if (document.getElementById('histTotalBadge')) histTotalBadge.innerText = lastHistCache.length + ' Total';

      const shown = activeHistCat === 'selesai' ? listSel : listBel;
      if (!shown.length) {
        box.innerHTML = activeHistCat === 'selesai'
          ? '<div style="text-align:center;padding:18px;color:#64748b">Belum ada lamaran pada kategori Selesai.</div>'
          : '<div style="text-align:center;padding:18px;color:#64748b">Tidak ada loker yang menunggu pengisian formulir / pertanyaan HRD.</div>';
        return;
      }

      box.innerHTML = shown.map(i => {
        const selesai = activeHistCat === 'selesai';
        const ketStatus = selesai
          ? i.status
          : 'Sesuai kualifikasi — butuh bantuan mengisi formulir pendaftaran / menjawab pertanyaan HRD';
        return \`<div style="background:\${selesai ? '#f8fafc' : '#fffbeb'};border:1.5px solid \${selesai ? '#e2e8f0' : '#fcd34d'};padding:12px;border-radius:12px;margin-bottom:9px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
            <div style="font-weight:700;font-size:13px;color:#0f172a">\${i.title}</div>
            <span style="font-size:10px;font-weight:700;padding:3px 7px;border-radius:99px;white-space:nowrap;background:\${selesai ? '#dcfce7' : '#fef3c7'};color:\${selesai ? '#15803d' : '#b45309'}">\${selesai ? '✓ Selesai' : '⏳ Butuh Aksi'}</span>
          </div>
          <div style="color:#475569;font-size:11px;margin:3px 0">\${i.company} • \${i.loc || ''}</div>
          <div style="color:\${selesai ? '#059669' : '#b45309'};font-weight:600;font-size:11px;margin-top:5px;line-height:1.4">\${ketStatus}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding-top:7px;border-top:1px dashed \${selesai ? '#e2e8f0' : '#fde68a'};font-size:10px;color:#94a3b8">
            <span>\${i.time || ''}</span>
            <div style="display:flex;gap:8px;align-items:center">
              \${i.link ? \`<a href="\${i.link}" target="_blank" style="color:#2563eb;font-weight:700;text-decoration:none">\${selesai ? 'Buka Lowongan →' : 'Isi Formulir →'}</a>\` : ''}
              \${!selesai ? \`<button type="button" onclick="markHistDone(\${i._idx}, '\${i.id || ''}')" style="width:auto;padding:5px 9px;background:#10b981;color:#fff;font-size:10px;border-radius:6px">Tandai Selesai ✓</button>\` : ''}
            </div>
          </div>
        </div>\`;
      }).join('');
    }
`;

h = h.replace('async function load()', histScript + '\n    async function load()');
h = h.replace('uEmail.innerText = d.user.email;', 'uEmail.innerText = d.user.email; syncHistoryCategories((d.user && d.user.history) || []);');
h = h.replace('uEmail.innerText = cachedUserEmail = u.email', 'syncHistoryCategories(hist); uEmail.innerText = cachedUserEmail = u.email');

fs.writeFileSync('public/index.html', h);
console.log('TAB RIWAYAT 2 KATEGORI (SELESAI & BELUM SELESAI) SUKSES DIPASANG!');
