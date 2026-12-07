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
const p316 = path.join(__dirname, 'patch316_append.js');
try {
  const out316 = execFileSync(process.execPath, [p316], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out316);
  console.log('::error::perf316 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf316 threw ' + msg);
  process.exit(1);
}
const p317 = path.join(__dirname, 'patch317_append.js');
try {
  const out317 = execFileSync(process.execPath, [p317], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out317);
  console.log('::error::perf317 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf317 threw ' + msg);
  process.exit(1);
}
const p318 = path.join(__dirname, 'patch318_boot_probe.js');
try {
  const out318 = execFileSync(process.execPath, [p318], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out318);
  console.log('::error::perf318 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf318 threw ' + msg);
  process.exit(1);
}
const p324 = path.join(__dirname, 'patch324_mcp_cap.js');
try {
  const out324 = execFileSync(process.execPath, [p324], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out324);
  console.log('::error::perf324 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf324 threw ' + msg);
  process.exit(1);
}
const p325 = path.join(__dirname, 'patch325_boot_phases.js');
try {
  const out325 = execFileSync(process.execPath, [p325], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out325);
  console.log('::error::perf325 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf325 threw ' + msg);
  process.exit(1);
}
const p327 = path.join(__dirname, 'patch327_coldstart.js');
try {
  const out327 = execFileSync(process.execPath, [p327], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
  console.log(out327);
  console.log('::error::perf327 ok');
} catch (e) {
  const msg = String(e.stderr || e.stdout || e.message).replace(/\n/g,' | ').slice(0, 900);
  console.log('::error::perf327 threw ' + msg);
  process.exit(1);
}
