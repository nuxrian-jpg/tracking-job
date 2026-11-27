const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

// 1. Gaya CSS saat tombol nonaktif (memudar & terkunci tidak bisa diklik)
if (!h.includes('button:disabled')) {
  h = h.replace(
    '</style>',
    '    button:disabled{opacity:0.4!important;filter:grayscale(45%);pointer-events:none;cursor:not-allowed;box-shadow:none!important}\n  </style>'
  );
}

// 2. Pasang ID & status awal pada tombol Mulai Melamar dan tombol Jeda
h = h.replace(
  /<button[^>]*onclick="[^"]*bot\('start'\)"[^>]*>Mulai Melamar<\/button>/,
  `<button id="btnStartBot" class="btn-p" style="flex:1" onclick="updateBotButtons(true);bot('start')">Mulai Melamar</button>`
);

h = h.replace(
  /<button[^>]*onclick="[^"]*bot\('stop'\)"[^>]*>⏸<\/button>/,
  `<button id="btnStopBot" class="btn-d" title="Jeda / Hentikan" style="width:44px;height:40px;padding:0;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0" onclick="updateBotButtons(false);bot('stop')" disabled>⏸</button>`
);

// 3. Fungsi pengatur warna & kunci tombol secara otomatis
const toggleFn = `
    function updateBotButtons(isRunning) {
      const bStart = document.getElementById('btnStartBot');
      const bStop = document.getElementById('btnStopBot');
      if (!bStart || !bStop) return;
      bStart.disabled = !!isRunning;
      bStop.disabled = !isRunning;
    }
`;

if (!h.includes('function updateBotButtons')) {
  h = h.replace('async function load(){', toggleFn + '\n    async function load(){');
}

if (!h.includes('updateBotButtons(!!d.botRunning)')) {
  h = h.replace(
    'uEmail.innerText = d.user.email;',
    'uEmail.innerText = d.user.email; updateBotButtons(!!d.botRunning);'
  );
}

fs.writeFileSync('public/index.html', h);
console.log('TOMBOL MULAI & JEDA BERHASIL DIPERBARUI!');
