const puppeteer = require('puppeteer-core');
const { execSync } = require('child_process');
const fs = require('fs');

const PORTAL_LOGIN_URL = {
  'KitaLulus': 'https://www.kitalulus.com/masuk',
  'JobStreet': 'https://id.jobstreet.com/id/oauth/login',
  'Glints TapLoker': 'https://glints.com/id/login',
  'LinkedIn': 'https://www.linkedin.com/login',
  'SIAPkerja': 'https://account.kemnaker.go.id/auth/login',
  'Dealls Jobs': 'https://dealls.com/masuk',
  'Cari Lowongan': 'https://carilowongan.id/login',
  'Pintarnya': 'https://pintarnya.com/masuk',
  'Indeed': 'https://secure.indeed.com/auth',
  'Glassdoor': 'https://www.glassdoor.com/profile/login_input.htm',
  'Kalibrr': 'https://www.kalibrr.com/login',
  'Cake': 'https://www.cake.me/users/sign_in',
  'Upwork': 'https://www.upwork.com/ab/account-security/login'
};

let sharedBrowser = null, browserLock = false, lockSince = 0, browserJobsCount = 0;

function cariPathChromium() {
  const kandidat = [
    '/data/data/com.termux/files/usr/bin/chromium-browser',
    '/data/data/com.termux/files/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium'
  ];
  for (const p of kandidat) if (fs.existsSync(p)) return p;
  return 'chromium-browser';
}

function withTimeout(promise, ms, fallbackVal) {
  let timer;
  const tp = new Promise((resolve) => { timer = setTimeout(() => resolve(fallbackVal), ms); });
  return Promise.race([promise, tp]).finally(() => clearTimeout(timer));
}

async function resetBrowserHard() {
  try { if (sharedBrowser) await sharedBrowser.close(); } catch (e) {}
  sharedBrowser = null;
  try { execSync('pkill -9 -f chromium 2>/dev/null || true'); } catch (e) {}
  try { execSync('rm -f browser_profile/Singleton* 2>/dev/null || true'); } catch (e) {}
}

async function getBrowser() {
  if (browserJobsCount >= 15) { browserJobsCount = 0; await resetBrowserHard(); }
  if (sharedBrowser) {
    const alive = typeof sharedBrowser.isConnected === 'function' ? sharedBrowser.isConnected() : Boolean(sharedBrowser.connected);
    if (alive) {
      try { await withTimeout(sharedBrowser.pages(), 4000, null); return sharedBrowser; }
      catch (e) { await resetBrowserHard(); }
    } else { await resetBrowserHard(); }
  }
  if (!fs.existsSync('browser_profile')) fs.mkdirSync('browser_profile');
  try { execSync('rm -f browser_profile/Singleton* 2>/dev/null || true'); } catch (e) {}
  sharedBrowser = await puppeteer.launch({
    executablePath: cariPathChromium(),
    userDataDir: './browser_profile',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--single-process']
  });
  return sharedBrowser;
}
async function cekStatusLoginPortal(page, portal) {
  const urlAkhir = page.url().toLowerCase();
  const info = await page.evaluate(() => {
    const bodyText = (document.body?.innerText || '').toLowerCase();
    const hasPassField = !!document.querySelector('input[type="password"]');
    const hasEmailField = !!document.querySelector('input[type="email"], input[name="email"], input[name="username"]');
    return { bodyText, hasPassField, hasEmailField };
  });
  if (/(account not found|akun tidak ditemukan|email tidak terdaftar|belum terdaftar|tidak terdaftar|couldn't find.*account|no account found|doesn't exist|does not exist|unrecognized email|create an account|buat akun baru)/i.test(info.bodyText) || /\/(register|signup|sign-up|daftar|onboarding)\b/.test(urlAkhir)) {
    return { ok: false, msg: `Akun belum terdaftar di ${portal}. Silakan daftar terlebih dahulu di aplikasi resmi ${portal}.` };
  }
  if (/(kata sandi salah|password.*incorrect|wrong password|invalid email|invalid password|credentials do not match|login failed|gagal masuk|email atau kata sandi salah|incorrect username or password)/i.test(info.bodyText)) {
    return { ok: false, msg: `Email atau kata sandi ${portal} belum sesuai.` };
  }
  const masihLogin = /\/(login|masuk|signin|sign_in|auth|oauth\/login)\b/.test(urlAkhir) || urlAkhir.includes('accounts.google.com');
  if (masihLogin && (info.hasPassField || info.hasEmailField)) {
    return { ok: false, msg: `Masuk ke ${portal} tertahan verifikasi keamanan/OTP atau akun belum terdaftar.` };
  }
  const cookies = await page.cookies();
  if (cookies.length === 0) return { ok: false, msg: `Sesi ${portal} belum terbentuk, silakan coba kembali.` };
  return { ok: true, cookieCount: cookies.length, urlAkhir };
}

async function loginRealPortal(portal, email, password, logFn, modeGoogle = false) {
  if (browserLock && (Date.now() - lockSince < 30000)) return { ok: false, msg: 'Browser sedang memproses antrean, tunggu beberapa detik.' };
  browserLock = true; lockSince = Date.now();
  let page;
  try {
    logFn(`Menghubungkan akun ${portal}...`);
    const browser = await getBrowser();
    page = await browser.newPage(); browserJobsCount++;
    await page.setUserAgent('Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36');
    const targetUrl = PORTAL_LOGIN_URL[portal];
    if (!targetUrl) return { ok: false, msg: `Alamat login ${portal} belum tersedia.` };
    await withTimeout(page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }), 22000, null);
    await new Promise(r => setTimeout(r, 2000));
    if (modeGoogle) {
      const clickedGoogle = await page.evaluate(() => {
        const gBtn = Array.from(document.querySelectorAll('button, a')).find(el => /google/i.test(el.innerText || el.getAttribute('aria-label') || ''));
        if (gBtn) { gBtn.click(); return true; }
        return false;
      });
      if (!clickedGoogle) return { ok: false, msg: `${portal} memerlukan login menggunakan Email & Kata Sandi akun terdaftar.` };
      await new Promise(r => setTimeout(r, 4000));
      return await cekStatusLoginPortal(page, portal);
    }
    if (!email || !password) return { ok: false, msg: 'Lengkapi email dan kata sandi akun yang sudah terdaftar.' };
    let emailInput = await page.$('input[type="email"], input[name="email"], input[name="username"], input#username, input[name="login[username]"], input[type="text"]');
    if (!emailInput) {
      const clickedEmail = await page.evaluate(() => {
        const eBtn = Array.from(document.querySelectorAll('button, a')).find(el => /(masuk dengan email|login with email|continue with email|log in with email|gunakan email)/i.test(el.innerText || ''));
        if (eBtn) { eBtn.click(); return true; }
        return false;
      });
      if (clickedEmail) {
        await new Promise(r => setTimeout(r, 2000));
        emailInput = await page.$('input[type="email"], input[name="email"], input[name="username"], input#username, input[type="text"]');
      }
    }
    if (!emailInput) return { ok: false, msg: `Halaman ${portal} meminta verifikasi keamanan tambahan.` };
    await emailInput.click({ clickCount: 3 });
    await emailInput.type(email, { delay: 25 });
    if (!(await page.$('input[type="password"]'))) {
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => /lanjut|next|berikutnya|continue|sign in|masuk/i.test(b.innerText));
        if (btn) btn.click();
      });
      await new Promise(r => setTimeout(r, 2500));
    }
    const passInput = await page.$('input[type="password"], input[name="password"], input#password, input[name="login[password]"]');
    if (!passInput) return { ok: false, msg: `Akun ${email} belum terdaftar atau memerlukan kode OTP di ${portal}.` };
    await passInput.click({ clickCount: 3 });
    await passInput.type(password, { delay: 25 });
    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) await submitBtn.click();
    else await page.evaluate(() => { const btn = Array.from(document.querySelectorAll('button')).find(b => /masuk|login|sign in|log in|submit|lanjut/i.test(b.innerText)); if (btn) btn.click(); });
    await new Promise(r => setTimeout(r, 4000));
    return await cekStatusLoginPortal(page, portal);
  } catch (e) {
    await resetBrowserHard();
    return { ok: false, msg: `Koneksi ke ${portal} sedang menyesuaikan jaringan, silakan coba lagi.` };
  } finally {
    if (page) await page.close().catch(() => {});
    browserLock = false;
  }
}

async function lamarRealDiBrowser(job, user, suratLamaran, logFn) {
  if (browserLock && (Date.now() - lockSince < 30000)) return { ok: false, reason: 'Antrean browser sedang berjalan' };
  browserLock = true; lockSince = Date.now();
  let page;
  try {
    const browser = await getBrowser();
    page = await browser.newPage(); browserJobsCount++;
    await page.setUserAgent('Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36');
    await withTimeout(page.goto(job.link, { waitUntil: 'domcontentloaded', timeout: 18000 }), 20000, null);
    await new Promise(r => setTimeout(r, 2000));
    const fileInput = await page.$('input[type="file"]');
    if (fileInput && user.cvPath && fs.existsSync(user.cvPath)) await fileInput.uploadFile(user.cvPath).catch(() => {});
    const textArea = await page.$('textarea');
    if (textArea) await textArea.type(suratLamaran, { delay: 8 }).catch(() => {});
    const berhasilKlik = await withTimeout(page.evaluate(() => {
      const target = Array.from(document.querySelectorAll('button, a')).find(el => ['lamar', 'lamar sekarang', 'lamar cepat', 'easy apply', 'apply now', 'kirim lamaran', 'apply', 'quick apply', 'submit proposal', 'apply on company site'].includes((el.innerText || '').toLowerCase().trim()));
      if (target) { target.click(); return target.innerText.trim(); }
      return null;
    }), 5000, null);
    await new Promise(r => setTimeout(r, 2500));
    await withTimeout(page.evaluate(() => {
      const kirim = Array.from(document.querySelectorAll('button')).find(el => ['kirim', 'submit', 'kirim lamaran', 'selesai', 'submit application', 'submit proposal', 'lanjut'].includes((el.innerText || '').toLowerCase().trim()));
      if (kirim) kirim.click();
    }), 4000, null);
    await new Promise(r => setTimeout(r, 1500));
    if (berhasilKlik) return { ok: true, msg: `TERLAMAR LANGSUNG DI ${job.sumber.toUpperCase()} ("${berhasilKlik}")` };
    return { ok: false, reason: `Dialihkan ke formulir ${job.sumber}` };
  } catch (e) {
    await resetBrowserHard();
    return { ok: false, reason: `Dialihkan ke antrean formulir ${job.sumber}` };
  } finally {
    if (page) await page.close().catch(() => {});
    browserLock = false;
  }
}

module.exports = { loginRealPortal, lamarRealDiBrowser, PORTAL_LOGIN_URL };
