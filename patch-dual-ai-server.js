const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');

if (!s.includes('dual-ai-agent')) {
  s = s.replace(
    "const { analisisKeamananDanStatusLoker } = require('./fraud-detector');",
    "const { analisisKeamananDanStatusLoker } = require('./fraud-detector');\nconst { evaluasiDanTulisDenganDualAI, tesKoneksiDualAI } = require('./dual-ai-agent');"
  );
}

const targetScanSnippet = `const matchResult = pilihCvDanKarakterTerbaik({ ...j, desc }, u);
      if (!matchResult.ok) { log(\`[LEWATI KRITERIA/KARAKTER] \${j.fullTitle} -> \${matchResult.reason}\`); continue; }
      const activeCv = matchResult.selectedCv;
      const userWithBestCv = activeCv ? { ...u, cvPath: activeCv.path, cvName: activeCv.name } : u;
      const suratFinal = susunSuratOtomatis(u, j.company, j.title, deteksiKotaTepat(j.jobLoc, targetLoc), activeCv, matchResult);`;

const replacementScanSnippet = `const localMatch = pilihCvDanKarakterTerbaik({ ...j, desc }, u);
      const kotaSurat = deteksiKotaTepat(j.jobLoc, targetLoc);
      const aiDec = await evaluasiDanTulisDenganDualAI({ ...j, desc }, u, u.cvs, localMatch, kotaSurat, log);
      if (!aiDec.ok) { log(\`[LEWATI AGEN AI] \${j.fullTitle} -> \${aiDec.reason}\`); continue; }
      const matchResult = { ...localMatch, selectedCv: aiDec.selectedCv, reason: aiDec.reason };
      const activeCv = matchResult.selectedCv;
      const userWithBestCv = activeCv ? { ...u, cvPath: activeCv.path, cvName: activeCv.name } : u;
      const suratFinal = aiDec.surat || susunSuratOtomatis(u, j.company, j.title, kotaSurat, activeCv, matchResult);`;

if (s.includes(targetScanSnippet)) {
  s = s.replace(targetScanSnippet, replacementScanSnippet);
}

if (!s.includes('/api/test-ai')) {
  const testAiRoute = `app.post('/api/test-ai', async (req, res) => {
  const msg = await tesKoneksiDualAI(req.body.geminiKey, req.body.claudeKey);
  res.json({ ok: true, msg });
});

`;
  s = s.replace("app.post('/api/settings'", testAiRoute + "app.post('/api/settings'");
}

fs.writeFileSync('server.js', s);
console.log('SERVER TERHUBUNG DENGAN GEMINI & CLAUDE AI!');
