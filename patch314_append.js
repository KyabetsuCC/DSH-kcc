// perf314: persist engine startup timing to files/logs/startup-performance.log for verification.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname);
const file = 'app/src/main/java/io/github/jackwener/dsh/core/engine/EngineManager.kt';
let s = fs.readFileSync(path.join(ROOT, file), 'utf8');
if (s.includes('perf314: persist startup')) { console.log('skip ' + file); process.exit(0); }
const anchor = '            Log.i(TAG, "engine gen $gen ready in ${startupMillis}ms (bind ${tBound - t0}, boot ${tPeer - tBound}, route ${System.currentTimeMillis() - tInit})")';
const i = s.indexOf(anchor);
if (i < 0) throw new Error('ready log anchor not found');
const add = `\n            // perf314: persist startup timing for before/after measurement.\n            runCatching {\n                java.io.File(context.filesDir, "logs/startup-performance.log").appendText(\n                    java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS", java.util.Locale.US).format(java.util.Date()) +\n                        " ready=\${startupMillis}ms bind=\${tBound - t0} boot=\${tPeer - tBound} route=\${System.currentTimeMillis() - tInit}\\n")\n            }`;
s = s.slice(0, i + anchor.length) + add + s.slice(i + anchor.length);
fs.writeFileSync(path.join(ROOT, file), s);
console.log('patched ' + file);
