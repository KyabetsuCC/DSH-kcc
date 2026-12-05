// 0.2.67: run the 0.2.66 chain, then the 0.2.67 UI fixups.
const fs = require('fs');
const { spawnSync } = require('child_process');
process.on('uncaughtException', e => {
  console.error('::error::' + String((e && e.stack) || e).replace(/\n/g, '%0A'));
  process.exit(1);
});
const base = '/tmp/hook266.js';
const url = 'https://raw.githubusercontent.com/KyabetsuCC/DSH-kcc/vkcc-0.2.66/patch_fix155.js';
let dl = spawnSync('curl', ['-fsSL', '--max-time', '90', '-o', base, url], { stdio: 'inherit' });
if (dl.status !== 0 || !fs.existsSync(base) || fs.statSync(base).size < 500) {
  console.error('::error::0.2.66 hook download failed');
  process.exit(1);
}
let r = spawnSync(process.execPath, [base], { cwd: process.cwd(), stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status);
r = spawnSync(process.execPath, ['patch67_append.js'], { cwd: process.cwd(), stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status);
console.log('0.2.67 applied');
