const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const OLD = 'https://raw.githubusercontent.com/KyabetsuCC/DSH-kcc/vkcc-0.2.74/patch_fix155.js';
const tmp = path.join(require('os').tmpdir(), 'old274.js');
if (!fs.existsSync(tmp)) execFileSync('curl', ['-fsSL', '--retry', '3', '--max-time', '90', OLD, '-o', tmp], {stdio:'inherit'});
execFileSync(process.execPath, [tmp], {stdio:'inherit'});
execFileSync(process.execPath, [path.join(__dirname, 'patch75_append.js')], {stdio:'inherit'});
