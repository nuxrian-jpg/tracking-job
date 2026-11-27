const fs = require('fs');
const db = JSON.parse(fs.readFileSync('database.json', 'utf8'));
console.log('Client ID:', db.oauth?.googleId ? 'ADA' : 'KOSONG');
console.log('Client Secret:', db.oauth?.googleSecret ? 'ADA' : 'KOSONG');
