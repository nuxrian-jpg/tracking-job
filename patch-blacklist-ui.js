const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

// 1. Tambahkan style chip merah khusus untuk pekerjaan yang dihindari
h = h.replace(
  ".chip.on{background:rgba(124,58,237,.25);border-color:#8b5cf6;color:#fff;font-weight:600}",
  ".chip.on{background:rgba(124,58,237,.25);border-color:#8b5cf6;color:#fff;font-weight:600}\n    .chip.bad{background:rgba(239,68,68,.22);border-color:#ef4444;color:#fca5a5;font-weight:600}"
);

// 2. Tambahkan bagian "Preferensi Pekerjaan yang Tidak Disukai" di bawah "Posisi & Bidang Pekerjaan"
const secHindariHtml = `
        <div class="f-sec">
          <div class="f-title">Posisi & Bidang Pekerjaan <span class="more-link" onclick="openModal('posisi')">Lebih Banyak</span></div>
          <div class="chips" id="grpPosisi"></div>
        </div>

        <div class="f-sec" style="border:none">
          <div class="f-title" style="color:#fca5a5">Preferensi Pekerjaan yang Tidak Disukai <span class="more-link" style="color:#f87171" onclick="openModal('hindari')">Lebih Banyak</span></div>
          <div style="font-size:11px;color:var(--muted);margin-bottom:8px">Pilih bidang/posisi yang wajib dihindari & tidak akan dilamar AI:</div>
          <div class="chips" id="grpHindari"></div>
        </div>`;

h = h.replace(
  /<div class="f-sec" style="border:none">\s*<div class="f-title">Posisi & Bidang Pekerjaan <span class="more-link" onclick="openModal\('posisi'\)">Lebih Banyak<\/span><\/div>\s*<div class="chips" id="grpPosisi"><\/div>\s*<\/div>/,
  secHindariHtml
);

// 3. Perbarui logika JavaScript untuk selHindari, modal pencarian, reset, load & saveFilter
h = h.replace("let selPosisi = new Set(['Data Entry']);", "let selPosisi = new Set(['Data Entry']);\n    let selHindari = new Set();");

h = h.replace(
  "grpPosisi.innerHTML = posPreview.map(p => `<div class=\"chip ${selPosisi.has(p)?'on':''}\" onclick=\"toggleSet('posisi','${p}')\">${p}</div>`).join('');",
  "grpPosisi.innerHTML = posPreview.map(p => `<div class=\"chip ${selPosisi.has(p)?'on':''}\" onclick=\"toggleSet('posisi','${p}')\">${p}</div>`).join('');\n      const hindariDefault = ['Sales Lapangan', 'Telemarketing', 'Kolektor', 'SPG / SPB', 'Cleaning Service', 'Security / Satpam', 'Kurir / Driver', 'Waiter / Waitress', 'Barista', 'Host Live Streaming'];\n      const hindariPreview = Array.from(new Set([...hindariDefault, ...selHindari]));\n      grpHindari.innerHTML = hindariPreview.map(p => `<div class=\"chip ${selHindari.has(p)?'bad':''}\" onclick=\"toggleSet('hindari','${p}')\">${p}</div>`).join('');"
);

h = h.replace(
  "const target = type === 'lokasi' ? selLokasi : selPosisi;",
  "const target = type === 'lokasi' ? selLokasi : (type === 'hindari' ? selHindari : selPosisi);"
);

h = h.replace(
  "modalSearch.placeholder = mode === 'lokasi' ? 'Cari Lokasi dari Sabang sampai Merauke...' : 'Cari Bidang / Posisi Pekerjaan...';",
  "modalSearch.placeholder = mode === 'lokasi' ? 'Cari Lokasi dari Sabang sampai Merauke...' : (mode === 'hindari' ? 'Cari Pekerjaan yang Tidak Disukai untuk Dihindari...' : 'Cari Bidang / Posisi Pekerjaan...');"
);

h = h.replace(
  "const list = DATA_POSISI.semua.filter(x => x.toLowerCase().includes(q));\n        modalBody.innerHTML = `<div class=\"f-title\">Semua Posisi & Bidang Pekerjaan (${list.length})</div><div class=\"chips\">${list.map(p => `<div class=\"chip ${selPosisi.has(p)?'on':''}\" onclick=\"toggleSet('posisi','${p}')\">${p}</div>`).join('')}</div>`;",
  "const list = DATA_POSISI.semua.filter(x => x.toLowerCase().includes(q));\n        const isBad = modalMode === 'hindari';\n        const activeSet = isBad ? selHindari : selPosisi;\n        const cls = isBad ? 'bad' : 'on';\n        const judul = isBad ? 'Pilih Pekerjaan yang Tidak Disukai' : 'Semua Posisi & Bidang Pekerjaan';\n        modalBody.innerHTML = `<div class=\"f-title\">${judul} (${list.length})</div><div class=\"chips\">${list.map(p => `<div class=\"chip ${activeSet.has(p)?cls:''}\" onclick=\"toggleSet('${modalMode}','${p}')\">${p}</div>`).join('')}</div>`;"
);

h = h.replace("selLokasi.clear(); selPosisi.clear();", "selLokasi.clear(); selPosisi.clear(); selHindari.clear();");
h = h.replace("if (f.posisi && f.posisi.length) selPosisi = new Set(f.posisi);", "if (f.posisi && f.posisi.length) selPosisi = new Set(f.posisi);\n        if (f.hindari && f.hindari.length) selHindari = new Set(f.hindari);");
h = h.replace("lokasi: lokArr, posisi: posArr", "lokasi: lokArr, posisi: posArr, hindari: Array.from(selHindari)");

fs.writeFileSync('public/index.html', h);
console.log('UI PREFERENSI PEKERJAAN YANG TIDAK DISUKAI SIAP!');
