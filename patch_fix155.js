// 155 — REVERTED in 0.2.35 (session-replay truncation). See git history.
//
// This file is also the engine-build hook. The workflow calls it after the official
// engine has been unpacked into toolchains/out/engine and before Gradle runs, so it can
// replace that engine with one built from js/build-engine.sh at a different
// @deepseek-ai/dsh version.
//
// Enable: commit engine-target.txt holding an exact version (e.g. 0.2.2-rc.5).
// Without that file this script does nothing, and the build keeps the official engine.
//
// Fail-soft by design: if anything goes wrong the official engine.zip is restored and the
// build continues, so a broken experiment can never produce a broken APK.
const fs = require('fs');
const { execSync } = require('child_process');

const OUT = 'toolchains/out/engine';
const TARGET_FILE = 'engine-target.txt';

function done(msg) {
  console.log(msg);
  process.exit(0);
}

if (!fs.existsSync(TARGET_FILE)) {
  done('SKIP patch_fix155: reverted in 0.2.35, and no engine-target.txt (official engine kept)');
}

const target = fs.readFileSync(TARGET_FILE, 'utf8').trim();
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(target)) {
  done('SKIP patch_fix155: engine-target.txt must hold an exact version, got: ' + target);
}

console.log('patch_fix155: building engine from js/build-engine.sh at @deepseek-ai/dsh@' + target);

// Keep a copy of whatever the previous step produced, so a failure cannot ship a half tree.
const keep = [];
for (const name of ['engine.zip', 'engine.sha256', 'engine-version.txt']) {
  const f = OUT + '/' + name;
  if (fs.existsSync(f)) {
    const b = OUT + '/' + name + '.official';
    fs.copyFileSync(f, b);
    keep.push([b, f]);
  }
}

try {
  const p = 'js/engine/package.json';
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  j.dependencies['@deepseek-ai/dsh'] = target;
  fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');

  // The committed lockfile pins the old dsh; build-engine.sh runs `npm ci`, which needs a
  // lock that matches package.json, so refresh the lock only (no install here).
  console.log('patch_fix155: refreshing js/engine/package-lock.json');
  execSync('npm install --package-lock-only --ignore-scripts --no-audit --no-fund --loglevel=error', {
    cwd: 'js/engine',
    stdio: 'inherit',
    env: process.env,
  });

  console.log('patch_fix155: running js/build-engine.sh (this takes a few minutes)');
  execSync('bash js/build-engine.sh', {
    stdio: 'inherit',
    env: { ...process.env, AGENT_DIR: process.cwd() },
  });

  const zip = OUT + '/engine.zip';
  const st = fs.statSync(zip);
  const ver = fs.readFileSync(OUT + '/engine-version.txt', 'utf8').trim();
  console.log('patch_fix155: OK engine.zip ' + (st.size / 1048576).toFixed(1) + ' MB, version ' + ver);
  for (const pair of keep) fs.rmSync(pair[0], { force: true });
} catch (e) {
  console.log('patch_fix155: ENGINE BUILD FAILED — restoring the official engine');
  console.log(String((e && e.message) || e).slice(0, 500));
  for (const pair of keep) {
    try { fs.copyFileSync(pair[0], pair[1]); } catch (_) {}
  }
}
process.exit(0);
