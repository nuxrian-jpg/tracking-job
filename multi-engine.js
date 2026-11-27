const fs = require('fs');
const axios = require('axios');
const cheerio = require('cheerio');

let scanCycle = 0;

const PORTAL_LIST = [
  { nama: 'Jooble', domain: 'jooble.org' },
  { nama: 'KitaLulus', domain: 'kitalulus.com' },
  { nama: 'JobStreet', domain: 'jobstreet.com' },
  { nama: 'Glints TapLoker', domain: 'glints.com' },
  { nama: 'LinkedIn', domain: 'linkedin.com/jobs' },
  { nama: 'SIAPkerja', domain: 'kemnaker.go.id' },
  { nama: 'Dealls Jobs', domain: 'dealls.com' },
  { nama: 'Cari Lowongan', domain: 'carilowongan.id' },
  { nama: 'Pintarnya', domain: 'pintarnya.com' },
  { nama: 'Indeed', domain: 'id.indeed.com' },
  { nama: 'Glassdoor', domain: 'glassdoor.com' },
  { nama: 'Kalibrr', domain: 'kalibrr.com' },
  { nama: 'Cake', domain: 'cake.me' },
  { nama: 'Upwork', domain: 'upwork.com' }
];

function getJoobleKeyFromDb() {
  try {
    if (fs.existsSync('database.json')) {
      const db = JSON.parse(fs.readFileSync('database.json', 'utf8'));
      const u = db.currentUser && db.users ? db.users[db.currentUser] : null;
      if (u && u.aiConfig && u.aiConfig.joobleKey) return String(u.aiConfig.joobleKey).trim();
      if (db.joobleKey) return String(db.joobleKey).trim();
    }
  } catch (e) {}
  return (process.env.JOOBLE_API_KEY || '');
}

function decodeDdgUrl(rawHref) {
  if (!rawHref) return '';
  if (rawHref.includes('uddg=')) {
    const m = rawHref.match(/uddg=([^&]+)/);
    if (m) return decodeURIComponent(m[1]);
  }
  return rawHref.startsWith('//') ? 'https:' + rawHref : rawHref;
}

function stripHtml(str) {
  return String(str || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function kumpulkanSemuaPlatform(keyword, areaList, logFn) {
  const hasil = [];
  const kotaUtama = areaList[scanCycle % areaList.length] || 'Malang';
  const pageIdx = scanCycle % 8;
  const startOffset = pageIdx * 10;
  scanCycle++;

  const ua = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36';
  const tasks = [];

  // 0. Jooble Official REST API
  const joobleKey = getJoobleKeyFromDb();
  if (joobleKey) {
    tasks.push((async () => {
      const jr = await axios.post(`https://jooble.org/api/${encodeURIComponent(joobleKey)}`, {
        keywords: keyword,
        location: kotaUtama,
        page: String(pageIdx + 1)
      }, { headers: { 'Content-Type': 'application/json' }, timeout: 10000 });
      const jobs = jr.data?.jobs || [];
      let c = 0;
      for (const item of jobs.slice(0, 10)) {
        const title = stripHtml(item.title);
        const company = stripHtml(item.company || item.source || 'Perusahaan Jooble');
        const jobLoc = stripHtml(item.location || kotaUtama);
        const snippet = stripHtml(item.snippet || `${title} - ${company}`);
        if (title && item.link) {
          hasil.push({
            sumber: 'Jooble',
            title,
            company,
            jobLoc,
            link: item.link,
            snippet: item.salary ? `${snippet} | Gaji: ${stripHtml(item.salary)}` : snippet
          });
          c++;
        }
      }
      if (c > 0 && logFn) logFn(`Jooble API (hal.${pageIdx + 1}): +${c} loker`);
    })().catch((e) => {
      if (logFn && e.response?.status === 403) logFn('[Info Jooble] Kunci Jooble ditolak / kuota harian habis');
    }));
  }

  // 1. LinkedIn Guest API
  tasks.push((async () => {
    const liUrl = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(keyword)}&location=${encodeURIComponent(kotaUtama)}&start=${startOffset}`;
    const r = await axios.get(liUrl, { headers: { 'User-Agent': ua }, timeout: 9000 });
    const $ = cheerio.load(r.data);
    let c = 0;
    $('li').slice(0, 8).each((i, el) => {
      const title = $(el).find('.base-search-card__title').text().trim();
      const company = $(el).find('.base-search-card__subtitle').text().trim();
      const jobLoc = $(el).find('.job-search-card__location').text().trim();
      const link = $(el).find('a.base-card__full-link').attr('href');
      if (title && company && link) {
        hasil.push({ sumber: 'LinkedIn', title, company, jobLoc, link: link.split('?')[0], snippet: '' });
        c++;
      }
    });
    if (c > 0 && logFn) logFn(`LinkedIn (hal.${pageIdx + 1}): +${c} loker`);
  })().catch(() => {}));

  // 2. Dealls Jobs API
  tasks.push((async () => {
    const dr = await axios.get(`https://api.sejutacita.id/v1/explore-job/job?page=${pageIdx + 1}&limit=6&search=${encodeURIComponent(keyword)}`, { headers: { 'User-Agent': ua }, timeout: 9000 });
    const list = dr.data?.data?.docs || dr.data?.data || [];
    if (Array.isArray(list)) {
      let c = 0;
      for (const item of list.slice(0, 6)) {
        const title = item.role || item.title;
        const company = item.company?.name || item.companyName || 'Dealls Company';
        const jobLoc = item.city?.name || item.location || kotaUtama;
        const slug = item.slug || item.id;
        if (title && slug) {
          hasil.push({ sumber: 'Dealls Jobs', title, company, jobLoc, link: `https://dealls.com/loker/${slug}`, snippet: item.description || `${title} di ${company}` });
          c++;
        }
      }
      if (c > 0 && logFn) logFn(`Dealls Jobs: +${c} loker`);
    }
  })().catch(() => {}));

  // 3. SIAPkerja Kemnaker API
  tasks.push((async () => {
    const kr = await axios.get(`https://api.kemnaker.go.id/karirhub/catalogue/v1/industrial-vacancies?limit=6&page=${pageIdx + 1}&keyword=${encodeURIComponent(keyword)}`, { headers: { 'User-Agent': ua }, timeout: 9000 });
    const list = kr.data?.data || [];
    if (Array.isArray(list)) {
      let c = 0;
      for (const item of list.slice(0, 6)) {
        const title = item.title || item.job_title;
        const company = item.company_name || item.company?.name || 'Perusahaan SIAPkerja';
        const jobLoc = item.city_name || item.location || kotaUtama;
        const vid = item.id || item.vacancy_id;
        if (title && vid) {
          hasil.push({ sumber: 'SIAPkerja', title, company, jobLoc, link: `https://karirhub.kemnaker.go.id/lowongan-dalam-negeri/lowongan/${vid}`, snippet: item.description || `${title} - ${company}` });
          c++;
        }
      }
      if (c > 0 && logFn) logFn(`SIAPkerja: +${c} loker`);
    }
  })().catch(() => {}));

  // 4. Kalibrr API
  tasks.push((async () => {
    const kalRes = await axios.get(`https://www.kalibrr.com/kjs/job_board/search?limit=6&offset=${startOffset}&text=${encodeURIComponent(keyword)}`, { headers: { 'User-Agent': ua }, timeout: 9000 });
    const list = kalRes.data?.jobs || [];
    if (Array.isArray(list)) {
      let c = 0;
      for (const item of list.slice(0, 6)) {
        const title = item.name;
        const company = item.company_name || 'Kalibrr Company';
        const jobLoc = item.google_location?.address_components?.city || kotaUtama;
        const slug = item.slug || item.id;
        const compCode = item.company?.code || 'company';
        if (title && slug) {
          hasil.push({ sumber: 'Kalibrr', title, company, jobLoc, link: `https://www.kalibrr.com/c/${compCode}/jobs/${item.id}/${slug}`, snippet: item.description || `${title} - ${company}` });
          c++;
        }
      }
      if (c > 0 && logFn) logFn(`Kalibrr: +${c} loker`);
    }
  })().catch(() => {}));

  // 5. Pencarian 9 Portal Lainnya
  const webPortals = PORTAL_LIST.filter(x => !['Jooble', 'LinkedIn', 'Dealls Jobs', 'SIAPkerja', 'Kalibrr'].includes(x.nama));
  for (const plt of webPortals) {
    tasks.push((async () => {
      const q = plt.nama === 'Upwork' ? `site:upwork.com/freelance-jobs ${keyword}` : `site:${plt.domain} ${keyword} ${kotaUtama}`;
      const res = await axios.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': ua }, timeout: 9000 });
      const $ = cheerio.load(res.data);
      let c = 0;
      $('.result').slice(0, 4).each((i, el) => {
        const rawTitle = $(el).find('.result__a').text().trim();
        const link = decodeDdgUrl($(el).find('.result__a').attr('href'));
        const snippet = $(el).find('.result__snippet').text().trim();
        if (rawTitle && link && link.includes(plt.domain.replace('id.', ''))) {
          const parts = rawTitle.split(/[-|–]/);
          hasil.push({
            sumber: plt.nama,
            title: (parts[0] || keyword).trim(),
            company: (parts[1] || plt.nama).trim(),
            jobLoc: plt.nama === 'Upwork' ? 'Remote / Global' : kotaUtama,
            link,
            snippet
          });
          c++;
        }
      });
      if (c > 0 && logFn) logFn(`${plt.nama}: +${c} loker`);
    })().catch(() => {}));
  }

  await Promise.allSettled(tasks);
  const seen = new Set();
  return hasil.filter(item => {
    const key = (item.link || '').split('?')[0].toLowerCase() || `${item.title}|${item.company}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = { kumpulkanSemuaPlatform, PORTAL_LIST };
