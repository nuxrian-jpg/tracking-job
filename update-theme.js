const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

const modernStyle = `<style>
    :root{
      --bg:#f1f5f9;
      --card:#ffffff;
      --border:#e2e8f0;
      --primary:#10b981;
      --blue:#2563eb;
      --blue-dark:#1e3a8a;
      --purple:#4f46e5;
      --text:#0f172a;
      --muted:#64748b;
    }
    *{box-sizing:border-box;font-family:'Segoe UI',system-ui,-apple-system,sans-serif}
    body{
      background:linear-gradient(180deg, #1d4ed8 0%, #2563eb 175px, #f1f5f9 175px, #f1f5f9 100%);
      color:var(--text);
      margin:0;
      min-height:100vh;
    }
    .topbar{
      background:transparent;
      color:#ffffff;
      padding:16px 18px 8px 18px;
      display:flex;
      justify-content:space-between;
      align-items:center;
      max-width:520px;
      margin:0 auto;
    }
    .topbar b{font-size:19px;letter-spacing:-0.3px;display:flex;align-items:center;gap:8px}
    .container{max-width:520px;margin:0 auto;padding:10px 14px 28px 14px}
    .card{
      background:var(--card);
      border:1px solid var(--border);
      border-radius:18px;
      padding:16px;
      margin-bottom:14px;
      box-shadow:0 8px 24px -6px rgba(15,23,42,0.08);
    }
    .tabs{
      display:grid;
      grid-template-columns:repeat(5,1fr);
      background:#e2e8f0;
      padding:4px;
      border-radius:14px;
      margin-bottom:14px;
      gap:4px;
    }
    .tab{
      padding:9px 4px;
      text-align:center;
      font-size:12px;
      font-weight:600;
      color:#475569;
      border-radius:10px;
      cursor:pointer;
      transition:all .2s ease;
    }
    .tab.active{
      background:#ffffff;
      color:var(--blue);
      box-shadow:0 2px 8px rgba(37,99,235,0.15);
    }
    input,select,textarea{
      width:100%;
      background:#f8fafc;
      border:1.5px solid #cbd5e1;
      color:#0f172a;
      padding:11px 12px;
      border-radius:12px;
      margin-bottom:10px;
      font-size:13px;
      outline:none;
      transition:border-color .2s;
    }
    input:focus,select:focus,textarea:focus{border-color:var(--blue);background:#ffffff}
    button{
      width:100%;
      padding:12px;
      border:none;
      border-radius:12px;
      font-weight:700;
      cursor:pointer;
      font-size:13px;
      transition:transform .1s, opacity .2s;
    }
    button:active{transform:scale(0.98)}
    .btn-google{
      background:#ffffff;
      color:#1e293b;
      border:1.5px solid #cbd5e1;
      display:flex;
      align-items:center;
      justify-content:center;
      gap:10px;
      font-size:14px;
      padding:13px;
      box-shadow:0 4px 12px rgba(0,0,0,0.05);
    }
    .btn-p{background:linear-gradient(135deg,#10b981,#059669);color:#ffffff;box-shadow:0 4px 12px rgba(16,185,129,0.25)}
    .btn-purple{background:linear-gradient(135deg,#2563eb,#4f46e5);color:#ffffff;border-radius:99px;padding:13px;font-size:14px;box-shadow:0 6px 16px rgba(37,99,235,0.28)}
    .btn-b{background:var(--blue);color:#ffffff}
    .btn-d{background:#ef4444;color:#ffffff;box-shadow:0 4px 10px rgba(239,68,68,0.25)}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
    .stat{
      background:#eff6ff;
      border:1px solid #bfdbfe;
      padding:10px 6px;
      border-radius:12px;
      text-align:center;
      font-size:11px;
      color:#1e40af;
    }
    .log{
      background:#0f172a;
      border:1px solid #1e293b;
      border-radius:12px;
      padding:12px;
      height:165px;
      overflow-y:auto;
      font-family:monospace;
      font-size:11px;
      color:#38bdf8;
      line-height:1.5;
    }
    .f-sec{border-bottom:1px solid #e2e8f0;padding-bottom:14px;margin-bottom:14px}
    .f-title{font-weight:700;font-size:13px;color:#1e293b;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center}
    .more-link{color:var(--blue);font-size:12px;font-weight:700;cursor:pointer}
    .chips{display:flex;flex-wrap:wrap;gap:8px}
    .chip{
      padding:7px 12px;
      border:1.5px solid #cbd5e1;
      border-radius:10px;
      font-size:12px;
      color:#334155;
      background:#ffffff;
      cursor:pointer;
      user-select:none;
      transition:all .15s;
    }
    .chip.on{
      background:#eff6ff;
      border-color:#2563eb;
      color:#1d4ed8;
      font-weight:700;
    }
    .chip.bad{
      background:#fef2f2;
      border-color:#ef4444;
      color:#dc2626;
      font-weight:700;
    }
    input[type=range]{padding:0;accent-color:#2563eb;cursor:pointer;background:transparent;border:none}
    .modal{display:none;position:fixed;inset:0;background:#f8fafc;z-index:50;flex-direction:column}
    .modal-head{padding:14px 16px;background:#2563eb;color:#fff;display:flex;align-items:center;gap:12px}
    .modal-head input{background:#ffffff;border:none;color:#0f172a}
    .modal-body{flex:1;overflow-y:auto;padding:16px}
    .modal-foot{padding:14px 16px;background:#ffffff;border-top:1px solid #e2e8f0}
  </style>`;

h = h.replace(/<style>[\s\S]*?<\/style>/, modernStyle);

// Sesuaikan warna inline gelap pada card dinamis (Akun App & Riwayat) agar serasi dengan tema putih-biru
h = h.replace(/background:#090d16;border:1px solid \$\{linked\?'#10b981':'#1f2937'\}/g, "background:#f8fafc;border:1.5px solid ${linked?'#10b981':'#e2e8f0'}");
h = h.replace(/background:#1f2937;color:#f87171/g, "background:#fee2e2;color:#dc2626");
h = h.replace(/background:#7c3aed;color:#fff/g, "background:#2563eb;color:#fff");
h = h.replace(/background:#090d16;margin-bottom:8px/g, "background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:8px");
h = h.replace(/color:#fca5a5/g, "color:#dc2626");
h = h.replace(/color:#f87171/g, "color:#dc2626");
h = h.replace(/color:#a78bfa/g, "color:#2563eb");
h = h.replace(/color:#d1d5db/g, "color:#334155");
h = h.replace(/background:rgba\(9,13,22,\.96\)/g, "background:rgba(15,23,42,0.65);backdrop-filter:blur(4px)");

fs.writeFileSync('public/index.html', h);
console.log('TEMA BIRU & PUTIH MODERN BERHASIL DIPASANG!');
