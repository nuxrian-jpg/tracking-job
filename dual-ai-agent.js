const axios = require('axios');

function parseJsonSafe(raw) {
  try {
    const cleaned = String(raw || '').replace(/```json|```/gi, '').trim();
    const a = cleaned.indexOf('{'), b = cleaned.lastIndexOf('}');
    if (a !== -1 && b !== -1) return JSON.parse(cleaned.slice(a, b + 1));
  } catch (e) {}
  return null;
}

async function callOpenRouter(orKey, models, sys, usr) {
  let lastErr = 'OpenRouter sedang sibuk';
  for (const model of models) {
    try {
      const res = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
        model,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }],
        temperature: 0.3
      }, {
        headers: {
          'Authorization': `Bearer ${orKey}`,
          'HTTP-Referer': 'http://localhost:3000',
          'X-Title': 'Tracking Job Career-Ops',
          'Content-Type': 'application/json'
        },
        timeout: 18000
      });
      const txt = (res.data?.choices?.[0]?.message?.content || '').trim();
      if (txt) return txt;
    } catch (e) {
      if (e.response?.status === 401) throw new Error('API Key OpenRouter tidak valid');
      lastErr = e.response?.data?.error?.message || e.message;
    }
  }
  throw new Error(lastErr);
}

async function runGemini(cfg, sys, usr) {
  const gKey = (cfg.geminiKey || '').trim();
  const orKey = (cfg.openrouterKey || '').trim();
  if (gKey) {
    for (const m of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(gKey)}`;
        const r = await axios.post(url, {
          contents: [{ parts: [{ text: `${sys}\n\n${usr}` }] }],
          generationConfig: { temperature: 0.3 }
        }, { headers: { 'x-goog-api-key': gKey }, timeout: 15000 });
        const t = r.data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (t) return t.trim();
      } catch (e) {}
    }
  }
  if (orKey) {
    return await callOpenRouter(orKey, [
      'google/gemini-2.0-flash-exp:free',
      'google/gemma-3-27b-it:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'openrouter/free'
    ], sys, usr);
  }
  throw new Error('Isi Gemini API Key atau Kunci OpenRouter');
}

async function runOtherAI(cfg, sys, usr) {
  const cKey = (cfg.claudeKey || '').trim();
  const orKey = (cfg.openrouterKey || '').trim();
  if (cKey) {
    for (const m of ['claude-sonnet-4-20250514', 'claude-3-5-haiku-20241022']) {
      try {
        const r = await axios.post('https://api.anthropic.com/v1/messages', {
          model: m, max_tokens: 900, temperature: 0.35, system: sys,
          messages: [{ role: 'user', content: usr }]
        }, {
          headers: { 'x-api-key': cKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          timeout: 15000
        });
        const t = r.data?.content?.[0]?.text;
        if (t) return t.trim();
      } catch (e) {}
    }
  }
  if (orKey) {
    return await callOpenRouter(orKey, [
      'anthropic/claude-sonnet-4',
      'meta-llama/llama-3.3-70b-instruct:free',
      'qwen/qwen-2.5-72b-instruct:free',
      'mistralai/mistral-small-3.1-24b-instruct:free',
      'openrouter/free'
    ], sys, usr);
  }
  if ((cfg.geminiKey || '').trim()) return await runGemini(cfg, sys, usr);
  throw new Error('Isi Kunci OpenRouter atau Claude API Key');
}
async function jalankanTugasAI(provider, cfg, sys, usr) {
  const hasG = Boolean((cfg.geminiKey || '').trim() || (cfg.openrouterKey || '').trim());
  const hasO = Boolean((cfg.claudeKey || '').trim() || (cfg.openrouterKey || '').trim());
  if (provider === 'claude' && hasO) return { text: await runOtherAI(cfg, sys, usr), by: 'Claude/Multi-AI' };
  if (provider === 'gemini' && hasG) return { text: await runGemini(cfg, sys, usr), by: 'Gemini AI' };
  if (hasG) return { text: await runGemini(cfg, sys, usr), by: 'Gemini AI' };
  if (hasO) return { text: await runOtherAI(cfg, sys, usr), by: 'Claude/Multi-AI' };
  return null;
}

function validSlot(v, max) {
  const n = Number(v);
  return (n >= 1 && n <= max) ? n : 1;
}

async function evaluasiDanTulisDenganDualAI(job, user, cvs, localMatch, kotaSurat, logFn) {
  const cfg = Object.assign({
    joobleKey: (process.env.JOOBLE_API_KEY || ''),
    geminiKey: (process.env.GEMINI_API_KEY || ''),
    openrouterKey: (process.env.OPENROUTER_API_KEY || ''),
    careerOpsMin: 6
  }, user.aiConfig || {});
  const roles = Object.assign({ fraudAndCv: 'gemini', coverLetter: 'claude', finalCheck: 'both' }, cfg.roles || {});
  const minScore = Number(cfg.careerOpsMin || 6);
  const hasAnyKey = Boolean((cfg.geminiKey || '').trim() || (cfg.claudeKey || '').trim() || (cfg.openrouterKey || '').trim());

  if (!hasAnyKey) {
    return { usedExternalAi: false, ok: localMatch.ok, selectedCv: localMatch.selectedCv, reason: localMatch.reason, surat: null };
  }

  const cvList = Array.isArray(cvs) ? cvs : [];
  const cvInfo = cvList.length
    ? cvList.map(c => `Slot #${c.slot} (${c.label}): Skill=[${(c.analysis?.skills || []).join(', ')}], Karakter=[${(c.analysis?.traits || []).join(', ')}]`).join('\n')
    : 'Belum ada CV';
  const sifat = (user.personality?.traits || []).join(', ') || 'Teliti, disiplin, cekatan';
  const hindari = (user.personality?.avoidTraits || []).join(', ') || 'Tidak ada';

  const promptCareerOps = `Kamu adalah Career-Ops ATS Evaluator & Auditor Keamanan Loker.
Tugas:
1. Nilai kecocokan lowongan ini dengan CV & kualifikasi pelamar dalam skala 1-10 (skorAts).
2. Deteksi apakah ada indikasi penipuan/pungutan biaya atau deal-breaker syarat pendidikan/pengalaman.
3. Pilih slot CV #1-#4 yang paling relevan dan ekstrak 3 kata kunci ATS utama dari lowongan.

Pelamar: ${user.name || 'Pelamar'} | Sifat: ${sifat} | Hindari: ${hindari}
Daftar CV:\n${cvInfo}
Sumber: ${job.sumber || 'Portal'} | Posisi: ${job.title} | Perusahaan: ${job.company} (${job.jobLoc || kotaSurat})
Deskripsi: ${(job.desc || job.snippet || '').slice(0, 1700)}

Balas HANYA JSON valid:
{"layak":true,"penipuan":false,"skorAts":8,"slotCv":1,"alasan":"maks 12 kata","kataKunciAts":["kw1","kw2","kw3"],"poin":["skill 1","skill 2"]}`;

  let hasilAudit = null, agenAudit = '';
  try {
    const r1 = await jalankanTugasAI(roles.fraudAndCv, cfg, 'Kamu evaluator Career-Ops ATS. Balas hanya JSON valid.', promptCareerOps);
    if (r1) { hasilAudit = parseJsonSafe(r1.text); agenAudit = r1.by; }
  } catch (e) { if (logFn) logFn(`[Info Career-Ops AI] ${e.message}`); }

  if (hasilAudit) {
    const skor = Number(hasilAudit.skorAts || 7);
    if (hasilAudit.penipuan || !hasilAudit.layak || skor < minScore) {
      return {
        usedExternalAi: true,
        ok: false,
        reason: `[Career-Ops ${skor}/10 | ${agenAudit}] ${hasilAudit.alasan || 'Skor di bawah ambang batas'}`
      };
    }
  } else if (!localMatch.ok) {
    return { usedExternalAi: false, ok: false, reason: localMatch.reason };
  }

  const skorLabel = hasilAudit?.skorAts ? `Career-Ops ${hasilAudit.skorAts}/10` : 'Career-Ops OK';
  const slot = hasilAudit?.slotCv ? validSlot(hasilAudit.slotCv, Math.max(1, cvList.length)) : (localMatch.selectedCv?.slot || 1);
  const selectedCv = cvList.find(c => c.slot === slot) || localMatch.selectedCv || cvs[0] || null;
  const kwAts = (hasilAudit?.kataKunciAts || []).join(', ');
  const poin = (hasilAudit?.poin || localMatch.matchedSkills || []).join(', ');

  const promptSurat = `Tulis surat lamaran kerja bahasa Indonesia (3 paragraf singkat, sopan, langsung siap kirim tanpa tanda kurung siku [ ]).
Sisipkan secara natural kata kunci ATS ini: ${kwAts || poin}.
Pelamar: ${user.name || 'Pelamar'} | Kota: ${kotaSurat} | Bidang CV: ${selectedCv ? selectedCv.label : 'Umum'} | Keunggulan: ${poin || sifat}
Posisi: ${job.title} | Perusahaan: ${job.company}.`;

  let suratFinal = null, agenPenulis = '';
  try {
    const r2 = await jalankanTugasAI(roles.coverLetter, cfg, 'Kamu penulis surat lamaran kerja ATS-friendly Indonesia.', promptSurat);
    if (r2 && r2.text) {
      suratFinal = r2.text.replace(/\[[^\]]*\]/g, '').trim();
      agenPenulis = r2.by;
    }
  } catch (e) { if (logFn) logFn(`[Info Penulis AI] ${e.message}`); }

  if (suratFinal && roles.finalCheck === 'both') {
    try {
      const reviewer = agenPenulis === 'Claude/Multi-AI' ? 'gemini' : 'claude';
      const r3 = await jalankanTugasAI(reviewer, cfg, 'Periksa dan rapikan surat lamaran ini agar bebas typo, sopan, dan tanpa tanda kurung siku.', suratFinal);
      if (r3 && r3.text && r3.text.length > 80) {
        suratFinal = r3.text.replace(/\[[^\]]*\]/g, '').trim();
        agenPenulis = 'Gemini + Claude/Multi-AI';
      }
    } catch (e) {}
  }

  const timLabel = `${skorLabel} | ${agenAudit || 'AI'} -> ${agenPenulis || 'Lokal'}`;
  return {
    usedExternalAi: true, ok: true, selectedCv,
    reason: `[${timLabel}] ${hasilAudit?.alasan || localMatch.reason}`,
    surat: suratFinal
  };
}

async function tesKoneksiDualAI(cfg) {
  const out = [];
  const jKey = (cfg.joobleKey || '').trim();
  if (jKey) {
    try {
      const jr = await axios.post(`https://jooble.org/api/${encodeURIComponent(jKey)}`, { keywords: 'admin', location: 'Indonesia', page: '1' }, { headers: { 'Content-Type': 'application/json' }, timeout: 9000 });
      out.push(`✓ Jooble API: Terhubung (${jr.data?.totalCount || 0} lowongan Indonesia tersedia)`);
    } catch (e) {
      out.push(`✕ Jooble API: ${e.response?.status === 403 ? 'Kunci ditolak' : e.message}`);
    }
  } else out.push('- Jooble API: Kunci belum diisi');

  try { out.push('✓ Career-Ops & Gemini AI: ' + await runGemini(cfg, 'Jawab 3 kata.', 'Career-Ops siap bertugas.')); }
  catch (e) { out.push('✕ Career-Ops & Gemini AI: ' + e.message); }

  try { out.push('✓ Agen Penulis (Claude/Multi-AI): ' + await runOtherAI(cfg, 'Jawab 3 kata.', 'Penulis siap bertugas.')); }
  catch (e) { out.push('✕ Agen Penulis: ' + e.message); }
  return out.join('\n');
}

module.exports = { evaluasiDanTulisDenganDualAI, tesKoneksiDualAI };
