const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');
s = "const { kumpulkanSemuaPlatform } = require('./multi-engine');\n" + s;

s = s.replace(/const r = await axios\.get\(`https:\/\/www\.linkedin\.com[\s\S]*?const jobs = \[\];[\s\S]*?\}\);/, `
    const areaList = WILAYAH_MAP[targetLoc.toLowerCase()] || [targetLoc];
    const rawJobs = await kumpulkanSemuaPlatform(kw, areaList, log);
    const jobs = rawJobs.map(x => ({ ...x, title: '[' + x.sumber + '] ' + x.title }));
`);

s = s.replace('const d = await axios.get(j.link', 'const gabunganAwal = (j.snippet || "").toLowerCase(); const d = await axios.get(j.link');
s = s.replace("const desc = cheerio.load(d.data)('.show-more-less-html__markup').text().toLowerCase();", "const desc = gabunganAwal + ' ' + cheerio.load(d.data)('body').text().toLowerCase();");
s = s.replace('const em = d.data.match(', 'const em = (j.snippet + " " + d.data).match(');

fs.writeFileSync('server.js', s);
console.log('MULTI-PLATFORM & MEDSOS AKTIF!');
