const fs = require('fs');
let baileys = null;
try { baileys = require('@whiskeysockets/baileys'); } catch (e) {}

let sock = null;
let waState = { status: 'disconnected', phone: '', pairingCode: '' };

function getWaState() { return waState; }

async function mintaKodePairingWa(rawPhone, logFn, onConnected) {
  const clean = String(rawPhone || '').replace(/[^0-9]/g, '');
  const phone = clean.startsWith('0') ? '62' + clean.slice(1) : (clean.startsWith('62') ? clean : '62' + clean);
  if (phone.length < 10) return { ok: false, msg: 'Nomor WhatsApp tidak valid.' };
  if (!baileys) return { ok: false, msg: 'Modul WA belum terpasang. Jalankan: npm install @whiskeysockets/baileys' };

  try {
    const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, Browsers } = baileys;
    const { state, saveCreds } = await useMultiFileAuthState('wa_session');
    const { version } = await fetchLatestBaileysVersion();
    sock = makeWASocket({ version, auth: state, printQRInTerminal: false, browser: Browsers.ubuntu('Chrome') });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (u) => {
      if (u.connection === 'open') {
        waState = { status: 'connected', phone, pairingCode: '' };
        if (logFn) logFn('WhatsApp terhubung: +' + phone);
        if (onConnected) onConnected(phone);
      } else if (u.connection === 'close') {
        waState = { status: 'disconnected', phone: '', pairingCode: '' };
      }
    });
    await new Promise(r => setTimeout(r, 2500));
    const code = await sock.requestPairingCode(phone);
    const fmt = (code || '').match(/.{1,4}/g)?.join('-') || code;
    waState = { status: 'pairing', phone, pairingCode: fmt };
    return { ok: true, code: fmt };
  } catch (e) {
    return { ok: false, msg: 'Penyesuaian koneksi WA: ' + e.message };
  }
}

async function kirimLamaranWa(targetPhone, text, cvPath, cvName) {
  if (!sock || waState.status !== 'connected') return false;
  try {
    const clean = String(targetPhone || '').replace(/[^0-9]/g, '');
    const num = clean.startsWith('0') ? '62' + clean.slice(1) : (clean.startsWith('62') ? clean : '62' + clean);
    const jid = num + '@s.whatsapp.net';
    await sock.sendMessage(jid, { text });
    if (cvPath && fs.existsSync(cvPath)) {
      await sock.sendMessage(jid, {
        document: fs.readFileSync(cvPath),
        mimetype: 'application/pdf',
        fileName: cvName || 'CV_Lamaran.pdf'
      });
    }
    return true;
  } catch (e) { return false; }
}

async function putusWa() {
  try { if (sock) await sock.logout(); } catch (e) {}
  sock = null;
  waState = { status: 'disconnected', phone: '', pairingCode: '' };
  try { fs.rmSync('wa_session', { recursive: true, force: true }); } catch (e) {}
}

module.exports = { mintaKodePairingWa, kirimLamaranWa, putusWa, getWaState };
