const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

const freshWaCard = `<div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:14px;padding:14px;margin-bottom:14px">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
            <svg viewBox="0 0 40 40" width="38" height="38"><circle cx="20" cy="20" r="20" fill="#25d366"/><path d="M20 9.5c-5.8 0-10.5 4.6-10.5 10.3 0 1.8.5 3.6 1.4 5.2L9.5 30.5l5.7-1.5c1.5.8 3.1 1.2 4.8 1.2 5.8 0 10.5-4.6 10.5-10.3S25.8 9.5 20 9.5zm5.2 14.5c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.1-1.8-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3 0-1.4.7-2.1 1-2.4.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5.2.6.8 1.9.9 2.1.1.2.1.4 0 .6-.1.2-.2.3-.3.5-.2.2-.3.4-.5.5-.2.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.6 1.6.3.1.5.1.7-.1.2-.2.8-.9 1-1.2.2-.3.4-.3.7-.2.3.1 1.8.8 2.1 1 .3.2.5.2.6.4.1.2.1.9-.1 1.5z" fill="#fff"/></svg>
            <div style="flex:1">
              <b style="font-size:14px;color:#14532d">WhatsApp</b>
              <div id="waStatusText" style="font-size:11px;color:#15803d">Belum terhubung</div>
            </div>
            <button id="btnWaPutus" onclick="disconnectWa()" style="display:none;width:auto;padding:6px 10px;background:#fee2e2;color:#dc2626;font-size:11px">Putus</button>
          </div>
          <div id="waFormArea">
            <input type="tel" id="inpWaPhone" placeholder="Masukkan nomor WhatsApp (misal: 08123456789)" style="background:#fff;margin-bottom:8px">
            <button class="btn-p" onclick="pairWa()">Tautkan dengan Nomor Telepon</button>
          </div>
          <div id="waCodeBox" style="display:none;margin-top:10px;padding:12px;background:#fff;border:1.5px dashed #22c55e;border-radius:10px;text-align:center">
            <div style="font-size:11px;color:#475569;margin-bottom:6px">Masukkan kode ini di WA → Perangkat Tertaut → Tautkan dengan nomor telepon saja:</div>
            <div style="display:flex;align-items:center;justify-content:center;gap:8px">
              <b id="waCodeVal" style="font-size:22px;letter-spacing:3px;color:#15803d"></b>
              <button onclick="navigator.clipboard.writeText(waCodeVal.innerText.replace('-',''));alert('Kode disalin!')" style="width:auto;padding:6px 10px;background:#dcfce7;color:#15803d;font-size:11px">Salin</button>
            </div>
          </div>
        </div>
        <div id="listAppRows"></div>`;

h = h.replace(/<div style="background:#f0fdf4[\s\S]*?<div id="listAppRows"><\/div>/, freshWaCard);
fs.writeFileSync('public/index.html', h);
console.log('KOTAK KODE WHATSAPP 8 DIGIT BERHASIL DIKEMBALIKAN!');
