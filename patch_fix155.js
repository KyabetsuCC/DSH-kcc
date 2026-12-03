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
// Fail-soft by design: on any failure the official engine.zip is restored, the error tail
// is written to toolchains/out/engine/engine-build-error.txt (readable from the APK with
// unzip -p ... assets/engine-build-error.txt) and the build continues.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const OUT = 'toolchains/out/engine';
const TMP = 'toolchains/tmp/engine-hook';
const TARGET_FILE = 'engine-target.txt';
const ERR = OUT + '/engine-build-error.txt';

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

// Backups live OUTSIDE the assets directory: anything left in OUT is packaged into the APK.
fs.mkdirSync(TMP, { recursive: true });
const keep = [];
for (const name of ['engine.zip', 'engine.sha256', 'engine-version.txt']) {
  const f = path.join(OUT, name);
  if (fs.existsSync(f)) {
    const b = path.join(TMP, name);
    fs.copyFileSync(f, b);
    keep.push([b, f]);
  }
}
try { fs.rmSync(ERR, { force: true }); } catch (_) {}

let tail = '';
function run(cmd, args, opts) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  const outText = (r.stdout || '') + (r.stderr || '');
  if (outText) process.stdout.write(outText);
  tail = (tail + outText).slice(-4000);
  if (r.status !== 0) throw new Error(cmd + ' exited ' + r.status);
}

try {
  const p = 'js/engine/package.json';
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  j.dependencies['@deepseek-ai/dsh'] = target;
  fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');

  // The Android glue deliberately pins engines.dsh so a mismatched engine cannot boot.
  // Move that pin together with the requested engine, but leave every other constraint alone.
  for (const name of fs.readdirSync('js/packages')) {
    const f = path.join('js/packages', name, 'package.json');
    if (!fs.existsSync(f)) continue;
    const manifest = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (manifest.engines && typeof manifest.engines.dsh === 'string') {
      manifest.engines.dsh = target;
      fs.writeFileSync(f, JSON.stringify(manifest, null, 2) + '\n');
    }
  }

  // PROFILE_TEMPLATES moved from dsh-app-boot to dsh-official-bundles in 0.2.2.
  // Accept the canonical location of either engine generation in the build verification.
  const builder = 'js/build-engine.sh';
  const oldCheck = String.raw`grep -q '"@dsh-android/bundle-android"' "$NM/@deepseek-ai/dsh-app-boot/lib/index.js" || die "profile template patch missing"`;
  const newCheck = String.raw`(grep -q '"@dsh-android/bundle-android"' "$NM/@deepseek-ai/dsh-app-boot/lib/index.js" || grep -q '"@dsh-android/bundle-android"' "$NM/@deepseek-ai/dsh-official-bundles/lib/index.js") || die "profile template patch missing"`;
  const buildSource = fs.readFileSync(builder, 'utf8');
  if (!buildSource.includes(oldCheck) && !buildSource.includes(newCheck)) {
    throw new Error('build-engine.sh profile verification anchor missing');
  }
  fs.writeFileSync(builder, buildSource.replace(oldCheck, newCheck));

  // Some backports were folded into newer upstream releases. A patch that only contains
  // comments is obsolete, not a failure: GNU patch rejects it as "only garbage" and aborts
  // the entire engine build. Remove just those marker files in the temporary engine stage.
  const patchDir = 'js/patches';
  for (const name of fs.readdirSync(patchDir)) {
    if (!name.endsWith('.patch')) continue;
    const p = path.join(patchDir, name);
    const text = fs.readFileSync(p, 'utf8');
    if (!/^---\s/m.test(text) && !/^\+\+\+\s/m.test(text)) {
      fs.renameSync(p, p + '.upstreamed');
      console.log('patch_fix155: upstreamed/no-op engine patch ' + name);
    }
  }

  console.log('patch_fix155: refreshing js/engine/package-lock.json');
  run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: 'js/engine' });

  console.log('patch_fix155: running js/build-engine.sh (this takes a few minutes)');
  run('bash', ['js/build-engine.sh'], { env: { ...process.env, AGENT_DIR: process.cwd() } });

  const st = fs.statSync(OUT + '/engine.zip');
  const ver = fs.readFileSync(OUT + '/engine-version.txt', 'utf8').trim();
  if (!ver.startsWith(target)) throw new Error('engine-version.txt is ' + ver + ', expected ' + target);
  console.log('patch_fix155: OK engine.zip ' + (st.size / 1048576).toFixed(1) + ' MB, version ' + ver);
  try { fs.rmSync(ERR, { force: true }); } catch (_) {}
} catch (e) {
  console.log('patch_fix155: ENGINE BUILD FAILED — restoring the official engine');
  for (const pair of keep) {
    try { fs.copyFileSync(pair[0], pair[1]); } catch (_) {}
  }
  const msg = 'target=' + target + '\n' + String((e && e.message) || e) + '\n--- tail ---\n' + tail;
  try { fs.writeFileSync(ERR, msg); } catch (_) {}
  console.log(msg.slice(0, 800));
}
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) {}
process.exit(0);
