const fs = require('fs');

// 1. Tambahkan API WhatsApp & pengiriman WA otomatis di server.js
let s = fs.readFileSync('server.js', 'utf8');
s = "const { mintaKodePairingWa, kirimLamaranWa, putusWa, getWaState } = require('./wa-client');\n" + s;

const waRoutes = `
app.post('/api/wa-pair', async (req, res) => {
  const db = getDB();
  const resPair = await mintaKodePairingWa(req.body.phone, log, (num) => {
    const d = getDB();
    if (d.currentUser && d.users[d.currentUser]) {
      d.users[d.currentUser].waPhone = num;
      setDB(d);
    }
  });
  res.json(resPair);
});

app.post('/api/wa-disconnect', async (req, res) => {
  await putusWa();
  const db = getDB();
  if (db.currentUser && db.users[db.currentUser]) {
    delete db.users[db.currentUser].waPhone;
    setDB(db);
  }
  res.json({ ok: true });
});
`;

s = s.replace("app.post('/api/settings',", waRoutes + "\napp.post('/api/settings',");
s = s.replace("res.json({ loggedIn: !!db.currentUser,", "res.json({ loggedIn: !!db.currentUser, wa: getWaState(),");

// Kirim otomatis ke WhatsApp HRD jika lowongan mencantumkan nomor WA / wa.me
const waSendHook = `
        const waMatch = ((j.snippet || '') + ' ' + d.data).match(/(?:wa\\.me\\/|whatsapp[^0-9+]{0,15}|hp[^0-9+]{0,10}|wa[^0-9+]{0,10})((?:\\+62|62|0)8[1-9][0-9\\s-]{7,13})/i);
        if (waMatch && getWaState().status === 'connected') {
          const waOk = await kirimLamaranWa(waMatch[1], suratFinal, u.cvPath, u.cvName);
          if (waOk) st = 'Terkirim WhatsApp (' + waMatch[1].trim() + ') & ' + st;
        }
`;
s = s.replace("const em = ((j.snippet || '') + ' ' + d.data)", waSendHook + "\n        const em = ((j.snippet || '') + ' ' + d.data)");
fs.writeFileSync('server.js', s);

// 2. Tambahkan Kartu Tautkan WhatsApp Pakai Nomor Telepon di Tab Aplikasi Tertaut
let h = fs.readFileSync('public/index.html', 'utf8');

const waCardHtml = `
        <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:14px;padding:14px;margin-bottom:14px">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
            <svg viewBox="0 0 40 40" width="38" height="38"><circle cx="20" cy="20" r="20" fill="#25d366"/><path d="M20 9.5c-5.8 0-10.5 4.6-10.5 10.3 0 1.8.5 3.6 1.4 5.2L9.5 30.5l5.7-1.5c1.5.8 3.1 1.2 4.8 1.2 5.8 0 10.5-4.6 10.5-10.3S25.8 9.5 20 9.5zm5.2 14.5c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.1-1.8-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3 0-1.4.7-2.1 1-2.4.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5.2.6.8 1.9.9 2.1.1.2.1.4 0 .6-.1.2-.2.3-.3.5-.2.2-.3.4-.5.5-.2.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.6 1.6.3.1.5.1.7-.1.2-.2.8-.9 1-1.2.2-.3.4-.3.7-.2.3.1 1.8.8 2.1 1 .3.2.5.2.6.4.1.2.1.9-.1 1.5z" fill="#fff"/></svg>
            <div style="flex:1">
              <b style="font-size:14px;color:#14532d">WhatsApp HRD (Tanpa QR)</b>
              <div id="waStatusText" style="font-size:11px;color:#15803d">Belum terhubung</div>
            </div>
            <button id="btnWaPutus" onclick="disconnectWa()" style="display:none;width:auto;padding:6px 10px;background:#fee2e2;color:#dc2626;font-size:11px">Putus</button>
          </div>
          <div id="waFormArea">
            <input type="tel" id="inpWaPhone" placeholder="Nomor WhatsApp (misal: 087761344084)" style="background:#fff;margin-bottom:8px">
            <button class="btn-p" onclick="pairWa()">Tautkan dengan Nomor Telepon</button>
          </div>
          <div id="waCodeBox" style="display:none;margin-top:10px;padding:12px;background:#fff;border:1.5px dashed #22c55e;border-radius:10px;text-align:center">
            <div style="font-size:11px;color:#475569;margin-bottom:4px">Masukkan kode ini di WA → Perangkat Tertaut → Tautkan dengan nomor telepon saja:</div>
            <b id="waCodeVal" style="font-size:22px;letter-spacing:3px;color:#15803d"></b>
          </div>
        </div>
        <div id="listAppRows"></div>`;

h = h.replace('<div id="listAppRows"></div>', waCardHtml);

const waJsFns = `
    async function pairWa() {
      const ph = inpWaPhone.value.trim();
      if (!ph) return alert('Masukkan nomor WhatsApp terlebih dahulu!');
      waStatusText.innerText = 'Membuat kode 8 digit...';
      const r = await (await fetch('/api/wa-pair', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ phone: ph })
      })).json();
      if (!r.ok) { waStatusText.innerText = 'Gagal'; return alert(r.msg); }
      waCodeBox.style.display = 'block';
      waCodeVal.innerText = r.code;
      waStatusText.innerText = 'Menunggu konfirmasi kode di aplikasi WhatsApp...';
    }
    async function disconnectWa() {
      await fetch('/api/wa-disconnect', { method: 'POST' });
      waCodeBox.style.display = 'none';
      load();
    }
`;

h = h.replace('async function load(){', waJsFns + '\n    async function load(){');
h = h.replace(
  "renderAppRows();",
  "renderAppRows(); if(d.wa){ if(d.wa.status==='connected'){ waStatusText.innerText='✓ Terhubung (+'+d.wa.phone+')'; waFormArea.style.display='none'; waCodeBox.style.display='none'; btnWaPutus.style.display='block'; } else if(d.wa.status==='pairing' && d.wa.pairingCode){ waCodeBox.style.display='block'; waCodeVal.innerText=d.wa.pairingCode; } else { waFormArea.style.display='block'; btnWaPutus.style.display='none'; } }"
);

fs.writeFileSync('public/index.html', h);
console.log('TAUTKAN WHATSAPP DENGAN NOMOR TELEPON (TANPA QR) AKTIF!');
