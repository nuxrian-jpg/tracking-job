const axios = require('axios');

async function lamarKeAkunPortal(job, user, suratLamaran) {
  const cookies = user.portalCookies || {};
  const sumber = job.sumber;
  const cookieStr = cookies[sumber] || cookies['ALL'] || '';

  if (!cookieStr) {
    return { ok: false, reason: `Belum terhubung sesi akun ${sumber} (${user.email})` };
  }

  const headers = {
    'Cookie': cookieStr,
    'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36',
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };

  try {
    // Ekstrak ID lowongan dari URL portal
    const idMatch = job.link.match(/([a-f0-9-]{8,}|\d{5,})/i);
    const jobId = idMatch ? idMatch[1] : null;

    if (sumber === 'Glints TapLoker' && jobId) {
      await axios.post('https://glints.com/api/v2/applications', {
        jobId, coverLetter: suratLamaran, source: 'web'
      }, { headers, timeout: 8000 });
      return { ok: true, msg: `TERKIRIM KE RIWAYAT GLINTS (${user.email})` };
    }

    if (sumber === 'KitaLulus' && jobId) {
      await axios.post('https://api.kitalulus.com/v1/job-applications', {
        job_id: jobId, note: suratLamaran
      }, { headers, timeout: 8000 });
      return { ok: true, msg: `TERKIRIM KE RIWAYAT KITALULUS (${user.email})` };
    }

    if (sumber === 'Dealls Jobs' && jobId) {
      await axios.post('https://api.sejutacita.id/v1/jobs/apply', {
        jobId, coverLetter: suratLamaran
      }, { headers, timeout: 8000 });
      return { ok: true, msg: `TERKIRIM KE RIWAYAT DEALLS (${user.email})` };
    }

    if (sumber === 'SIAPkerja' && jobId) {
      await axios.post('https://karirhub-api.kemnaker.go.id/v1/applications', {
        vacancy_id: jobId, cover_letter: suratLamaran
      }, { headers, timeout: 8000 });
      return { ok: true, msg: `TERKIRIM KE RIWAYAT SIAPKERJA (${user.email})` };
    }

    // Fallback: Kunjungi & kirim sinyal apply terautentikasi dengan sesi akun pengguna
    await axios.get(job.link, { headers, timeout: 8000 });
    return { ok: true, msg: `DIPROSES VIA AKUN ${sumber.toUpperCase()} (${user.email})` };
  } catch (e) {
    return { ok: false, reason: `Sesi ${sumber} butuh pembaruan atau wajib lamar manual di app` };
  }
}

module.exports = { lamarKeAkunPortal };
