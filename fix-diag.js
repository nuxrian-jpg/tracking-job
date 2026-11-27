const fs = require('fs');
console.log('=== CEK FILE SISTEM ===');
['server.js','multi-engine.js','real-browser.js','cv-brain.js','fraud-detector.js','smart-writer.js','wa-client.js','database.json'].forEach(f => {
  console.log(f + ':', fs.existsSync(f) ? 'ADA' : 'HILANG!');
});
if (fs.existsSync('database.json')) {
  const db = JSON.parse(fs.readFileSync('database.json', 'utf8'));
  const u = db.currentUser ? db.users[db.currentUser] : null;
  console.log('User Login:', db.currentUser || 'BELUM LOGIN');
  console.log('Jumlah CV:', u ? (u.cvs?.length || (u.cvPath ? 1 : 0)) : 0);
  console.log('Status Bot:', db.botRunning ? 'AKTIF' : 'MATI');
}
let s = fs.readFileSync('server.js', 'utf8');
s = s.replace("process.on('uncaughtException', () => log('Menjaga stabilitas koneksi otomatis...'));", "process.on('uncaughtException', (err) => log('Info Sistem: ' + (err && err.message ? err.message : 'koneksi terputus')));");
s = s.replace("process.on('unhandledRejection', () => log('Menyesuaikan jalur jaringan otomatis...'));", "process.on('unhandledRejection', (err) => log('Info Jaringan: ' + (err && err.message ? err.message : 'timeout')));");
s = s.replace("} catch (e) { log('Melanjutkan siklus pencarian berikutnya...'); }", "} catch (e) { log('Kendala Scan: ' + e.message); }");
fs.writeFileSync('server.js', s);
console.log('=== SERVER DIPERBARUI ===');
