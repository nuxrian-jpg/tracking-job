const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');

if (!h.includes('inpGeminiKey')) {
  const logBoxTag = `<div class="log" id="logBox">[Siap] Tekan "Mulai Melamar" untuk memindai 13 platform...</div>`;
  const aiPanelHtml = `<div class="log" id="logBox">[Siap] Tekan "Mulai Melamar" untuk memindai 13 platform...</div>
        <div style="margin-top:14px;padding-top:14px;border-top:1px solid #e2e8f0">
          <b style="font-size:14px;display:block;margin-bottom:4px">Tim Agen AI: Gemini & Claude AI</b>
          <div style="font-size:11px;color:var(--muted);margin-bottom:10px;line-height:1.4">
            <b>Gemini</b> menganalisis CV, karakter & anti-penipuan; <b>Claude AI</b> menulis surat lamaran khusus tiap perusahaan.
          </div>
          <select id="selAiMode" style="background:#f8fafc">
            <option value="dual">Mode Kolaborasi: Gemini + Claude AI</option>
            <option value="gemini">Mode Gemini AI Saja</option>
            <option value="claude">Mode Claude AI Saja</option>
          </select>
          <input type="password" id="inpGeminiKey" placeholder="Gemini API Key (AIza... dari Google AI Studio)">
          <input type="password" id="inpClaudeKey" placeholder="Claude API Key (sk-ant-... dari Anthropic Console)">
          <div style="display:flex;gap:8px">
            <button type="button" class="btn-b" onclick="saveAiConfig()">Simpan Agen AI</button>
            <button type="button" class="btn-p" onclick="testDualAi()">Tes Gemini & Claude</button>
          </div>
        </div>`;
  h = h.replace(logBoxTag, aiPanelHtml);

  const aiJsFns = `
    async function saveAiConfig() {
      await apiCall('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aiConfig: {
            mode: selAiMode.value,
            geminiKey: inpGeminiKey.value.trim(),
            claudeKey: inpClaudeKey.value.trim()
          }
        })
      });
      alert('Konfigurasi Gemini & Claude AI tersimpan!');
      load();
    }

    async function testDualAi() {
      const r = await apiCall('/api/test-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          geminiKey: inpGeminiKey.value.trim(),
          claudeKey: inpClaudeKey.value.trim()
        })
      });
      alert(r.msg || 'Pengujian selesai.');
    }
  `;
  h = h.replace('async function load()', aiJsFns + '\n    async function load()');

  h = h.replace(
    "if (firstLoad) {",
    "if (firstLoad) {\n        const ac = u.aiConfig || {};\n        if (ac.mode) selAiMode.value = ac.mode;\n        if (ac.geminiKey) inpGeminiKey.value = ac.geminiKey;\n        if (ac.claudeKey) inpClaudeKey.value = ac.claudeKey;"
  );
  fs.writeFileSync('public/index.html', h);
}
console.log('ANTARMUKA GEMINI & CLAUDE AI SIAP!');
