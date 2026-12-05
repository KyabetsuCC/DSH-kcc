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

// UI repair (independent of the engine experiment): patch 91's incremental step cache kept the
// same MutableList instance while appending blocks, so Compose kept skipping the live step group
// and only a re-open or the finished turn showed the later thinking/tool rows. Restore the
// original per-block-list segmentation; it is correct and still cheap for phone-sized turns.
function repairStreamSegments() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: stream repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes('segCache.segs.last() += b')) return console.log('patch_fix155: stream repair already applied');
  const start = s.indexOf('    // process-blocks-incremental: remember(blocks)');
  const end = s.indexOf('\n    Column(verticalArrangement', start);
  if (start < 0 || end < 0) return console.log('patch_fix155: stream repair anchors missing');
  const original = '    val segments = remember(blocks) {\n' +
    '        val out = mutableListOf<List<Block>>()\n' +
    '        var run = mutableListOf<Block>()\n' +
    '        for (b in blocks) {\n' +
    '            if (b is Block.Reasoning || b is Block.Tool) run += b\n' +
    '            else { if (run.isNotEmpty()) { out += run; run = mutableListOf() }; out += listOf(b) }\n' +
    '        }\n' +
    '        if (run.isNotEmpty()) out += run\n' +
    '        out\n' +
    '    }\n';
  s = s.slice(0, start) + original + s.slice(end + 1);
  fs.writeFileSync(file, s);
  console.log('patch_fix155: restored full stream segmentation (live steps update again)');
}
repairStreamSegments();

// The floating ball kept a hard-coded 8dp edge margin. Make the default flush with the screen
// edge (the drag snap uses the same value), leaving the user's own drag position untouched.
function repairBallEdge() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: ball edge repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  const marker = '        val margin = 0\n';
  if (s.includes(marker)) return console.log('patch_fix155: ball edge repair already applied');
  const old = '        val margin = (8 * resources.displayMetrics.density).toInt()\n';
  const at = s.indexOf(old);
  if (at < 0) return console.log('patch_fix155: ball edge anchor missing');
  s = s.slice(0, at) + marker + s.slice(at + old.length);
  fs.writeFileSync(file, s);
  console.log('patch_fix155: floating ball now snaps flush to the screen edge');
}
repairBallEdge();

// Compact drawer used to shrink the brand header, New Session and the three panel entries too.
// The setting is meant for the Sessions column only: keep the header and the panel fixed, let
// the session heading/rows continue to use compact.
function repairCompactDrawer() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: compact drawer repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  let changed = 0;
  const reps = [
    ['height(if (compact) 34.dp else 56.dp)', 'height(56.dp)'],
    ['padding(bottom = if (compact) 2.dp else 12.dp).fillMaxWidth().height(if (compact) 26.dp else 40.dp)', 'padding(bottom = 12.dp).fillMaxWidth().height(40.dp)'],
    ['heightIn(min = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 26.dp else 40.dp)', 'heightIn(min = 40.dp)'],
    ['vertical = if (io.github.jackwener.dsh.core.data.UiPrefs.compactDrawer) 4.dp else 7.dp', 'vertical = 7.dp'],
  ];
  for (const [a, b] of reps) {
    if (!s.includes(a)) continue;
    s = s.split(a).join(b);
    changed += 1;
  }
  if (changed === 0) return console.log('patch_fix155: compact drawer repair already applied');
  fs.writeFileSync(file, s);
  console.log('patch_fix155: compact now affects only the Sessions column');
}
repairCompactDrawer();

// Releasing a companion cleared PetGrip while it was still at liftPx; the pile height then
// counted that falling pet, grew the stage and pushed the composer up until it landed (or kept
// it up when it landed on another pet). Only settled stacked pets may raise the dock.
function repairPetDock() {
  const file = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
  if (!fs.existsSync(file)) return console.log('patch_fix155: pet dock repair skipped (no file)');
  let s = fs.readFileSync(file, 'utf8');
  const old = '.filter { it != PetGrip.species && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }';
  const fixed = '.filter { it != PetGrip.species && shelf.stack[it] >= 0 && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }';
  if (s.includes(fixed)) return console.log('patch_fix155: pet dock repair already applied');
  if (!s.includes(old)) return console.log('patch_fix155: pet dock anchor missing');
  fs.writeFileSync(file, s.replace(old, fixed));
  console.log('patch_fix155: pet lift no longer grows the composer dock');
}
repairPetDock();

if (!fs.existsSync(TARGET_FILE)) {
  done('SKIP patch_fix155: reverted in 0.2.35, and no engine-target.txt (official engine kept)');
}

const target = fs.readFileSync(TARGET_FILE, 'utf8').trim();
if (!target || target === 'off') {
  done('SKIP patch_fix155: engine-target.txt is off (official engine kept)');
}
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

  // 0.2.2's loader imports these two host-side UI manifests even on Android. The old
  // prune removed every dsh-client-ui-* package on the assumption that only a browser
  // needed them. Keep just these two host entries; all other browser-only UI packages
  // are still pruned. Their host imports need only Cordis, which is already shared.
  const pruneSource = fs.readFileSync(builder, 'utf8');
  const oldPrune = 'for d in "$NM"/@deepseek-ai/dsh-client-ui-*; do rm -rf "$d"; done';
  const newPrune = 'for d in "$NM"/@deepseek-ai/dsh-client-ui-*; do case "$(basename "$d")" in dsh-client-ui-agent-preset|dsh-client-ui-cordis) ;; *) rm -rf "$d" ;; esac; done';
  if (!pruneSource.includes(oldPrune) && !pruneSource.includes(newPrune)) {
    throw new Error('build-engine.sh client-ui prune anchor missing');
  }
  fs.writeFileSync(builder, pruneSource.replace(oldPrune, newPrune));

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

  // dsh 0.2.2 keeps the same account-task predicate but no longer exports it. Importing
  // that name made the whole android-account plugin fail before its inject could resolve.
  // Copy the original two-line predicate into the phone bridge, preserving its semantics.
  if (target === '0.2.2-rc.5') {
    const accountFile = 'js/packages/plugin-account/index.js';
    let accountSource = fs.readFileSync(accountFile, 'utf8');
    accountSource = accountSource.replace("import { isRunningAccountTask } from '@deepseek-ai/dsh-deepseek-account'\n", '');
    const marker = "import { createLoopbackServer } from './loopback.js'\n";
    if (!marker || !accountSource.includes(marker)) throw new Error('plugin-account import anchor missing');
    const predicate = marker + '\n// Upstream 0.2.2 stopped exporting this unchanged predicate.\nconst isRunningAccountTask = agent => agent.status === \'running\' && agent.session.requestContext()?.provider === \'deepseek-account\'\n';
    accountSource = accountSource.replace(marker, predicate);
    fs.writeFileSync(accountFile, accountSource);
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
