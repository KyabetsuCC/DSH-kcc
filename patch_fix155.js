#!/usr/bin/env node
const { execFileSync } = require('child_process');
const fs = require('fs'); const path = require('path'); const os = require('os');
const tmp = path.join(os.tmpdir(), 'old273m.js');
if (!fs.existsSync(tmp)) execFileSync('curl', ['-fsSL','--retry','3','--max-time','120','https://raw.githubusercontent.com/KyabetsuCC/DSH-kcc/vkcc-0.2.73/patch_fix155.js','-o',tmp], {stdio:'inherit'});
execFileSync(process.execPath, [tmp], {stdio:'inherit'});
for (const f of ['patch88_append.js','patch85_icon.js','patch99_append.js','patch100_append.js','patch301_append.js','patch303_append.js','patch303b_append.js']) {
  execFileSync(process.execPath, [path.join(__dirname, f)], {stdio:'inherit'});
}
