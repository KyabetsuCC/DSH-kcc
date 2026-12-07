// 用法: node patch_fix62.js [repoRoot]
// 去掉俄语：删除 values-ru/ 与 locales_config 里的 ru（保留中英）。
// 末尾接 patch328_image_ids.js：图片 chip 的 imageIds 在后面的补丁里被丢成默认空值。
const fs = require('fs'), path = require('path');
const root = process.argv[2] || '.';
let bad = 0;
function p(f) { return path.join(root, f); }

// 1) 删掉整个 values-ru 目录
const RU = p('app/src/main/res/values-ru');
if (fs.existsSync(RU)) {
  fs.rmSync(RU, { recursive: true, force: true });
  console.log('EDIT remove values-ru');
} else {
  console.log('SKIP values-ru');
}

// 2) locales_config 去掉 ru 那一行
const CFG = p('app/src/main/res/xml/locales_config.xml');
if (!fs.existsSync(CFG)) { console.log('ANCHOR locales_config'); bad++; }
else {
  let s = fs.readFileSync(CFG, 'utf8');
  const line = /^[ \t]*<locale android:name="ru" \/>[ \t]*\r?\n/m;
  if (!line.test(s)) { console.log('SKIP locales_config'); }
  else { s = s.replace(line, ''); fs.writeFileSync(CFG, s); console.log('EDIT locales_config -ru'); }
}

// 3) 说明注释里提到的语言列表也顺手更新
const LANG = p('app/src/main/java/io/github/jackwener/dsh/core/platform/AppLanguage.kt');
if (fs.existsSync(LANG)) {
  let s = fs.readFileSync(LANG, 'utf8');
  const before = s;
  s = s.replace('(中文, English)', '(中文, English)');
  if (s !== before) fs.writeFileSync(LANG, s);
}



;(function () {
const fs = require('fs');
const root = process.argv[2] || '.';
const MARK = 'stop-truth';

function edit(rel, fn) {
  const p = root + '/' + rel;
  let src = fs.readFileSync(p, 'utf8');
  const out = fn(src);
  if (out === src) { console.log('SKIP ' + rel); return; }
  fs.writeFileSync(p, out);
  console.log('OK ' + rel);
}
function need(src, s, what) {
  if (!src.includes(s)) { console.log('ANCHOR0 ' + what); return false; }
  return true;
}

const STORE = 'app/src/main/java/io/github/jackwener/dsh/core/session/SessionStore.kt';
edit(STORE, (src) => {
  if (src.includes(MARK)) return src;

  const impFrom = 'import kotlinx.coroutines.flow.update';
  if (!need(src, impFrom, 'flow import')) return src;
  src = src.replace(impFrom, impFrom + '\nimport kotlinx.coroutines.withTimeoutOrNull');

  const impLog = 'import io.github.jackwener.dsh.core.engine.RpcJson';
  if (!need(src, impLog, 'rpc import')) return src;
  src = src.replace(impLog, 'import android.util.Log\n' + impLog);

  const old = [
    '    suspend fun stop(sessionId: String) {',
    '        val sdk = engine.sdkIfReady()',
    '        if (sdk == null) { stopEngine(); return }',
    '        runCatching { sdk.request("session/cancel", buildJsonObject { put("sessionId", sessionId) }) }',
    '        dao.setRunning(sessionId, false)',
  ].join('\n');
  if (!need(src, old, 'stop body')) return src;
  src = src.replace(old, [
    '    suspend fun stop(sessionId: String) {',
    '        val sdk = engine.sdkIfReady()',
    '        if (sdk == null) { stopEngine(); return }',
    '        // stop-truth: believe the engine only when the turn actually ends. A cancel it does not',
    '        // honour used to leave the turn streaming while the app already looked stopped.',
    '        val asked = runCatching { sdk.request("session/cancel", buildJsonObject { put("sessionId", sessionId) }) }',
    '            .onFailure { Log.w(TAG, "session/cancel failed; stopping the engine instead", it) }',
    '            .isSuccess',
    '        val quiet = asked && withTimeoutOrNull(STOP_CONFIRM_MS) {',
    '            val live = states[sessionId] ?: return@withTimeoutOrNull true',
    '            live.first { !it.running }',
    '            true',
    '        } == true',
    '        if (!quiet) {',
    '            Log.w(TAG, "stop: $sessionId still running after ${STOP_CONFIRM_MS}ms; stopping the engine")',
    '            stopEngine()',
    '            return',
    '        }',
    '        dao.setRunning(sessionId, false)',
  ].join('\n'));

  const constAt = '        const val RESUME_RETRY_MS = 1_000L';
  if (!need(src, constAt, 'const anchor')) return src;
  src = src.replace(constAt, '        const val RESUME_RETRY_MS = 1_000L\n        /** stop-truth: how long a session/cancel may take before the engine is stopped outright. */\n        const val STOP_CONFIRM_MS = 4_000L');
  return src;
});
console.log('done');

})();

// patch328: 图片 chip 的 imageIds 修复（补丁链最后一步）
if (bad === 0) {
  try {
    require('child_process').execFileSync(
      process.execPath,
      [require('path').join(__dirname, 'patch328_image_ids.js'), process.argv[2] || '.'],
      { stdio: 'inherit' },
    );
  } catch (e) {
    console.error('patch328 failed');
    process.exit(1);
  }
}

console.log(bad === 0 ? 'fix62 OK' : ('fix62 BAD ' + bad));
process.exit(bad === 0 ? 0 : 1);
