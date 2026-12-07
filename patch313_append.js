// perf313: make the engine Ready as soon as its route is initialized; account/reasoning warm up after.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
function edit(file, marker, fn) {
  const p = path.join(ROOT, file);
  let s = read(file);
  if (s.includes(marker)) { console.log('skip ' + file); return; }
  s = fn(s);
  fs.writeFileSync(p, s);
  console.log('patched ' + file);
}
edit('app/src/main/java/io/github/jackwener/dsh/core/engine/EngineManager.kt', 'perf313: ready before account warmup', (s) => {
  const start = s.indexOf('    private suspend fun startLocked(');
  const end = s.indexOf('    private fun engineLogTail(');
  if (start < 0 || end < 0 || end <= start) throw new Error('EngineManager anchors not found');
  const snippet = read('engine313.kt');
  return s.slice(0, start) + '    // perf313: ready before account warmup\n' + snippet.replace(/\s+$/, '') + '\n\n' + s.slice(end);
});
