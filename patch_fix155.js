#!/usr/bin/env node
const { execFileSync } = require('child_process');
const fs = require('fs'); const path = require('path'); const os = require('os');
const tmp = path.join(os.tmpdir(), 'old273m.js');
if (!fs.existsSync(tmp)) execFileSync('curl', ['-fsSL','--retry','3','--max-time','120','https://raw.githubusercontent.com/KyabetsuCC/DSH-kcc/vkcc-0.2.73/patch_fix155.js','-o',tmp], {stdio:'inherit'});
execFileSync(process.execPath, [tmp], {stdio:'inherit'});
const p309 = path.join(__dirname, 'patch309_append.js');
try {
  const out = execFileSync(process.execPath, [p309], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out);
  console.log('::error::perf309 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf309 threw ' + msg);
  process.exit(1);
}
for (const f of ['patch88_append.js','patch85_icon.js','patch99_append.js','patch100_append.js','patch301_append.js','patch303_append.js']) {
  execFileSync(process.execPath, [path.join(__dirname, f)], {stdio:'inherit'});
}
const p310 = path.join(__dirname, 'patch310_append.js');
try {
  const out310 = execFileSync(process.execPath, [p310], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out310);
  console.log('::error::perf310 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf310 threw ' + msg);
  process.exit(1);
}
const p311 = path.join(__dirname, 'patch311_append.js');
try {
  const out311 = execFileSync(process.execPath, [p311], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out311);
  console.log('::error::perf311 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf311 threw ' + msg);
  process.exit(1);
}

const p313 = path.join(__dirname, 'patch313_append.js');
try {
  const out313 = execFileSync(process.execPath, [p313], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out313);
  console.log('::error::perf313 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf313 threw ' + msg);
  process.exit(1);
}

const p314 = path.join(__dirname, 'patch314_append.js');
try {
  const out314 = execFileSync(process.execPath, [p314], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out314);
  console.log('::error::perf314 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf314 threw ' + msg);
  process.exit(1);
}
