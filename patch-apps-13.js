const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

const extraApps = `,
      {
        name: 'Pintarnya',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#facc15"/><text x="20" y="26" text-anchor="middle" fill="#1e3a8a" font-size="18" font-weight="900">P</text></svg>'
      },
      {
        name: 'Indeed',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#2164f3"/><circle cx="20" cy="11" r="2.8" fill="#fff"/><path d="M14 16c3-2.5 9-2.5 12 0" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="18.3" y="17.5" width="3.4" height="12" rx="1.7" fill="#fff"/></svg>'
      },
      {
        name: 'Glassdoor',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#0caa41"/><path d="M14 11h12v4H18v10h-4V11zm12 18H14v-4h8V15h4v14z" fill="#fff"/></svg>'
      },
      {
        name: 'Kalibrr',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#0284c7"/><path d="M14 11v18M14 20l9-9M17 18l8 11" stroke="#fff" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>'
      },
      {
        name: 'Cake',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#10b981"/><text x="20" y="24" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="800">Cake</text></svg>'
      },
      {
        name: 'Upwork',
        svg: '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="20" fill="#14a800"/><text x="20" y="25" text-anchor="middle" fill="#fff" font-size="13.5" font-weight="800">Up</text></svg>'
      }
    ];`;

h = h.replace(/\];(\s*let selChips)/, extraApps + '$1');

// Tambahkan indikator loading saat memverifikasi akun asli ke server portal
h = h.replace(
  'async function connectAppGoogle() {',
  'async function connectAppGoogle() { mAppTitle.innerText = "Memverifikasi akun di " + currentTargetApp + "...";'
);
h = h.replace(
  'async function connectAppEmail() {',
  'async function connectAppEmail() { if (!mAppEmail.value || !mAppPass.value) return alert("Isi email & sandi!"); mAppTitle.innerText = "Memverifikasi akun di " + currentTargetApp + "...";'
);

fs.writeFileSync('public/index.html', h);
console.log('13 APLIKASI LOKER + VALIDASI LOGIN AKUN ASLI BERHASIL DIPASANG!');
