const fs = require('fs');
const JOOBLE_KEY = '44000172-95aa-4432-9368-a486bba9f09c';

// 1. Simpan kunci Jooble ke database.json
let db = { oauth: { googleId: '', googleSecret: '' }, users: {}, currentUser: null, botRunning: false, joobleKey: JOOBLE_KEY };
if (fs.existsSync('database.json')) {
  try { db = Object.assign(db, JSON.parse(fs.readFileSync('database.json', 'utf8'))); } catch (e) {}
}
db.joobleKey = JOOBLE_KEY;
Object.values(db.users || {}).forEach(u => {
  if (!u.aiConfig) u.aiConfig = {};
  u.aiConfig.joobleKey = JOOBLE_KEY;
  if (!u.aiConfig.careerOpsMin) u.aiConfig.careerOpsMin = 6;
});
fs.writeFileSync('database.json', JSON.stringify(db, null, 2));

// 2. Perbarui antarmuka public/index.html
let h = fs.readFileSync('public/index.html', 'utf8');
h = h.replace(/<div id="teamAiBox"[\s\S]*?<\/div>\s*<\/div>/, '');
const logTag = '<div class="log" id="logBox">[Siap] Tekan "Mulai Melamar" untuk memindai 13 platform...</div>';
const panel = `<div class="log" id="logBox">[Siap] Tekan "Mulai Melamar" untuk memindai 14 platform + Jooble & Career-Ops...</div>
        <div id="teamAiBox" style="margin-top:14px;padding-top:14px;border-top:1px solid #e2e8f0">
          <b style="font-size:14px;display:block;margin-bottom:4px">Jooble API + Career-Ops + Tim Gemini & Multi-AI</b>
          <div style="font-size:11px;color:var(--muted);margin-bottom:8px">Jooble mencari loker resmi, Career-Ops menilai skor ATS (1-10), lalu Gemini & Multi-AI memilih CV dan menulis surat lamaran:</div>
          <input type="text" id="inpJoobleKey" value="${JOOBLE_KEY}" placeholder="Jooble API Key">
          <select id="selCareerOpsMin" style="background:#f8fafc">
            <option value="6">Career-Ops ATS: Minimal Skor 6/10 (Seimbang)</option>
            <option value="7">Career-Ops ATS: Minimal Skor 7/10 (Ketat)</option>
            <option value="5">Career-Ops ATS: Minimal Skor 5/10 (Agresif)</option>
          </select>
          <input type="password" id="inpOrKey" placeholder="Kunci OpenRouter (sk-or-v1-... untuk Gemini + Claude/Llama/Qwen)">
          <input type="password" id="inpGeminiKey" placeholder="Opsional: Gemini API Key (AQ.Ab... / AIza...)">
          <input type="password" id="inpClaudeKey" placeholder="Opsional: Claude API Key (sk-ant-...)">
          <select id="roleFraudCv" style="background:#f8fafc"><option value="gemini">Career-Ops ATS & Pilih CV #1-#4: Gemini AI</option><option value="claude">Career-Ops ATS & Pilih CV #1-#4: Claude / Multi-AI</option></select>
          <select id="roleLetter" style="background:#f8fafc"><option value="claude">Penulis Surat Lamaran ATS: Claude / Multi-AI</option><option value="gemini">Penulis Surat Lamaran ATS: Gemini AI</option></select>
          <select id="roleCheck" style="background:#f8fafc"><option value="both">Verifikasi Akhir: Gabungan Silang 2 AI</option><option value="single">Verifikasi Akhir: 1 AI Saja</option></select>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn-b" onclick="saveAiConfig()">Simpan Pengaturan</button>
            <button type="button" class="btn-p" onclick="testDualAi()">Tes Jooble & AI</button>
          </div>
        </div>`;
if (!h.includes('id="teamAiBox"')) h = h.replace(logTag, panel);

h = h.replace(
  /async function saveAiConfig\(\)\s*\{[\s\S]*?alert\('Tim Agen Gemini & Claude AI tersimpan!'\); load\(\);\s*\}/,
  `async function saveAiConfig() {
      await apiCall('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiConfig: { joobleKey: inpJoobleKey.value.trim(), careerOpsMin: Number(selCareerOpsMin.value || 6), geminiKey: inpGeminiKey.value.trim(), claudeKey: inpClaudeKey.value.trim(), openrouterKey: inpOrKey.value.trim(), roles: { fraudAndCv: roleFraudCv.value, coverLetter: roleLetter.value, finalCheck: roleCheck.value } } }) });
      alert('Jooble API, Career-Ops & Tim AI tersimpan!'); load();
    }`
);
h = h.replace(
  /async function testDualAi\(\)\s*\{[\s\S]*?alert\(r\.msg \|\| 'Selesai'\);\s*\}/,
  `async function testDualAi() {
      const r = await apiCall('/api/test-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ joobleKey: inpJoobleKey.value.trim(), geminiKey: inpGeminiKey.value.trim(), claudeKey: inpClaudeKey.value.trim(), openrouterKey: inpOrKey.value.trim() }) });
      alert(r.msg || 'Selesai');
    }`
);
h = h.replace(
  'const ac = u.aiConfig || {};',
  'const ac = u.aiConfig || {}; if (ac.joobleKey) inpJoobleKey.value = ac.joobleKey; if (ac.careerOpsMin) selCareerOpsMin.value = String(ac.careerOpsMin);'
);
fs.writeFileSync('public/index.html', h);
console.log('JOOBLE + CAREER-OPS BERHASIL DIPASANG!');
