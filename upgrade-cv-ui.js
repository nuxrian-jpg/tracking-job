const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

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

const newTab2 = `<div id="t2" class="card" style="display:none">
        <div style="margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid #e2e8f0">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <b style="font-size:14px">1. Kelola CV Khusus (Min. 1 — Maks. 4 CV)</b>
            <span id="cvSlotBadge" style="font-size:11px;font-weight:700;color:#2563eb;background:#eff6ff;padding:3px 8px;border-radius:99px">0 / 4 CV</span>
          </div>
          <div style="font-size:11px;color:var(--muted);margin-bottom:10px;line-height:1.4">
            AI membaca isi setiap PDF secara mendalam. Jika loker butuh kriteria A maka AI kirim CV A; jika butuh kriteria B maka AI kirim CV B.
          </div>

          <div id="cvSlotsContainer" style="margin-bottom:10px"></div>

          <div style="background:#f8fafc;border:1.5px dashed #93c5fd;padding:12px;border-radius:12px">
            <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-bottom:8px">
              <select id="selCvSlot" style="margin:0;background:#fff">
                <option value="1">Slot CV #1</option>
                <option value="2">Slot CV #2</option>
                <option value="3">Slot CV #3</option>
                <option value="4">Slot CV #4</option>
              </select>
              <input type="text" id="inpCvLabel" placeholder="Spesialisasi (misal: Admin / Teknisi)" style="margin:0;background:#fff">
            </div>
            <input type="file" id="cvFile" accept="application/pdf" style="background:#fff">
            <button type="button" class="btn-p" onclick="uploadCV()">Unggah & Analisis Isi CV</button>
          </div>
        </div>

        <div style="margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid #e2e8f0">
          <b style="font-size:14px;display:block;margin-bottom:4px">2. Sifat & Karakter Kerja Pelamar</b>
          <div style="font-size:11px;color:var(--muted);margin-bottom:8px">AI mencocokkan kepribadianmu dengan lingkungan kerja loker agar nyaman & tepat sasaran:</div>
          <div class="chips" id="grpTraits" style="margin-bottom:10px"></div>
          <div style="font-size:11px;font-weight:700;color:#dc2626;margin-bottom:6px">Karakter / Pola Kerja yang Tidak Cocok:</div>
          <div class="chips" id="grpAvoidTraits" style="margin-bottom:10px"></div>
          <button type="button" class="btn-b" onclick="savePersonality()">Simpan Profil Karakter</button>
        </div>

        <div>
          <b style="font-size:14px;display:block;margin-bottom:6px">3. Template Lamaran & Perlindungan Anti-Penipuan</b>
          <div style="font-size:11px;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;padding:8px 10px;border-radius:9px;margin-bottom:8px">
            🛡️ Perisai Anti-Penipuan & Cek Loker Eror Aktif: AI otomatis memblokir loker berbayar, travel palsu, email gratisan berkedok BUMN, dan loker tutup/eror.
          </div>
          <textarea id="tplSurat" rows="5" placeholder="Tulis isi lamaran singkat..."></textarea>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn-b" onclick="saveTemplate()">Simpan</button>
            <button type="button" class="btn-p" onclick="testGmail()">Tes Kirim Email</button>
          </div>
        </div>
      </div>`;

h = replaceDivById(h, 't2', newTab2);

const multiCvJs = `
    const ALL_TRAITS = ['Teliti & Detail-Oriented', 'Tenang & Sabar', 'Analitis & Logis', 'Teknis & Praktis', 'Komunikatif & Ramah', 'Mandiri / Back-Office', 'Cekatan & Disiplin', 'Kreatif & Adaptif'];
    const ALL_AVOID_TRAITS = ['Hard Selling / Sales Lapangan', 'Telemarketing / Cold Calling', 'Shift Malam Wajib', 'Kolektor / Penagihan'];
    let selTraits = new Set(['Teliti & Detail-Oriented', 'Cekatan & Disiplin']);
    let selAvoidTraits = new Set(['Hard Selling / Sales Lapangan', 'Telemarketing / Cold Calling']);

    function renderPersonalityChips() {
      const gT = document.getElementById('grpTraits');
      const gA = document.getElementById('grpAvoidTraits');
      if (gT) {
        gT.innerHTML = ALL_TRAITS.map(t => \`<div class="chip \${selTraits.has(t) ? 'on' : ''}" onclick="toggleTrait('\${t}')">\${t}</div>\`).join('');
      }
      if (gA) {
        gA.innerHTML = ALL_AVOID_TRAITS.map(t => \`<div class="chip \${selAvoidTraits.has(t) ? 'bad' : ''}" onclick="toggleAvoidTrait('\${t}')">\${t}</div>\`).join('');
      }
    }

    function toggleTrait(t) { selTraits.has(t) ? selTraits.delete(t) : selTraits.add(t); renderPersonalityChips(); }
    function toggleAvoidTrait(t) { selAvoidTraits.has(t) ? selAvoidTraits.delete(t) : selAvoidTraits.add(t); renderPersonalityChips(); }

    async function savePersonality() {
      await apiCall('/api/settings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personality: { traits: Array.from(selTraits), avoidTraits: Array.from(selAvoidTraits) } })
      });
      alert('Profil sifat & karakter pelamar tersimpan!');
      load();
    }

    function renderCvSlots(cvs) {
      const box = document.getElementById('cvSlotsContainer');
      const badge = document.getElementById('cvSlotBadge');
      if (!box) return;
      const list = Array.isArray(cvs) ? cvs : [];
      if (badge) badge.innerText = list.length + ' / 4 CV';
      if (!list.length) {
        box.innerHTML = '<div style="font-size:12px;color:#ef4444;padding:8px;background:#fef2f2;border-radius:10px">Belum ada CV diunggah (Minimal 1 CV wajib diunggah).</div>';
        return;
      }
      box.innerHTML = list.map(c => {
        const sum = (c.analysis && c.analysis.summary) ? c.analysis.summary : 'Siap digunakan AI';
        return \`<div style="background:#eff6ff;border:1.5px solid #bfdbfe;padding:11px;border-radius:12px;margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <b style="font-size:13px;color:#1e3a8a">CV #\${c.slot}: \${c.label || c.name}</b>
            \${list.length > 1 ? \`<button type="button" onclick="deleteCvSlot(\${c.slot})" style="width:auto;padding:4px 8px;background:#fee2e2;color:#dc2626;font-size:10px;border-radius:6px">Hapus</button>\` : '<span style="font-size:10px;color:#15803d;font-weight:700">CV Utama</span>'}
          </div>
          <div style="font-size:11px;color:#475569;margin-top:2px">File: \${c.name}</div>
          <div style="font-size:11px;color:#1d4ed8;background:#fff;padding:7px 9px;border-radius:8px;margin-top:6px;line-height:1.4">
            <b>Pemahaman AI:</b> \${sum}
          </div>
        </div>\`;
      }).join('');
    }

    async function deleteCvSlot(slot) {
      const r = await apiCall('/api/delete-cv', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot })
      });
      if (r && r.msg) alert(r.msg);
      load();
    }
`;

h = h.replace('function uploadCV()', multiCvJs + '\n    function uploadCV()');

// Perbarui fungsi uploadCV agar mengirim slot & spesialisasi
const oldUploadFn = h.slice(h.indexOf('function uploadCV()'), h.indexOf('async function saveTemplate()'));
const newUploadFn = `function uploadCV() {
      const f = cvFile.files[0];
      if (!f) return alert('Pilih file CV terlebih dahulu!');
      const slot = selCvSlot ? selCvSlot.value : '1';
      const label = inpCvLabel ? inpCvLabel.value.trim() : '';
      const rd = new FileReader();
      rd.onload = async () => {
        const r = await apiCall('/api/upload-cv', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slot, label, name: f.name, base64: rd.result })
        });
        if (r.ok) {
          if (inpCvLabel) inpCvLabel.value = '';
          cvFile.value = '';
          alert('CV #' + slot + ' berhasil dianalisis & disimpan!\\n' + (r.cv?.analysis?.summary || ''));
          load();
        } else {
          alert(r.msg || 'Gagal menyimpan CV');
        }
      };
      rd.readAsDataURL(f);
    }

    `;

if (oldUploadFn && oldUploadFn.length > 40) {
  h = h.replace(oldUploadFn, newUploadFn);
}

// Sinkronkan renderCvSlots & renderPersonalityChips di dalam load()
h = h.replace(
  "cvStat.innerText = u.cvName ? 'Ada' : 'Belum';",
  "const cvsArr = Array.isArray(u.cvs) ? u.cvs : []; cvStat.innerText = cvsArr.length ? cvsArr.length + ' CV' : (u.cvName ? '1 CV' : 'Belum'); renderCvSlots(cvsArr);"
);
h = h.replace(
  "renderAllChips();",
  "if (u.personality) { if (u.personality.traits) selTraits = new Set(u.personality.traits); if (u.personality.avoidTraits) selAvoidTraits = new Set(u.personality.avoidTraits); } renderPersonalityChips(); renderAllChips();"
);

fs.writeFileSync('public/index.html', h);
console.log('ANTARMUKA MULTI-CV (1-4 CV), KARAKTER PELAMAR & PERISAI ANTI-PENIPUAN SIAP!');
