// 0.2.65: apply 0.2.64 state tail, then phrase packs / praying ball / icon.
const fs = require('fs');
const { spawnSync } = require('child_process');
process.on('uncaughtException', e => {
  console.error('::error::' + String((e && e.stack) || e).replace(/\n/g, '%0A'));
  process.exit(1);
});
let base = process.env.BASE_HOOK || '/tmp/hook264.js';
if (!process.env.BASE_HOOK) {
  const url = 'https://raw.githubusercontent.com/KyabetsuCC/DSH-kcc/vkcc-0.2.64/patch_fix155.js';
  const dl = spawnSync('curl', ['-fsSL', '--max-time', '90', '-o', base, url], { stdio: 'inherit' });
  if (dl.status !== 0 || !fs.existsSync(base) || fs.statSync(base).size < 5000) {
    console.error('::error::0.2.64 hook download failed');
    process.exit(1);
  }
}
let r = spawnSync(process.execPath, [base], { cwd: process.cwd(), stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status);
r = spawnSync(process.execPath, ['patch65_extra.js'], { cwd: process.cwd(), stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status);
console.log('0.2.65 applied');
