const fs = require('fs'), path = require('path');
const EL = '(android.os.SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis())';
const MA = path.join(__dirname, 'app/src/main/java/io/github/jackwener/dsh/MainActivity.kt');
const EM = path.join(__dirname, 'app/src/main/java/io/github/jackwener/dsh/core/engine/EngineManager.kt');
function rep1(s, a, b, label) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error('p327 anchor ' + label + ' count=' + n);
  return s.replace(a, b);
}
function cs(indent, tag, dir) {
  return indent + 'try { java.io.File(' + dir + ', "logs/coldstart.log").appendText("' + tag + ' +" + ' + EL + ' + "ms t=" + System.currentTimeMillis() + ";") } catch (e: Throwable) { }';
}
const DRAW = [
  '',
  '            window.decorView.post {',
  '                val cd = window.decorView',
  '                val vto = cd.viewTreeObserver',
  '                vto.addOnDrawListener(object : android.view.ViewTreeObserver.OnDrawListener {',
  '                    override fun onDraw() {',
  '                        try {',
  '                            cd.post { runCatching { if (vto.isAlive) vto.removeOnDrawListener(this) } }',
  '                            android.util.Log.i("coldstart", "content drawn +" + ' + EL + ' + "ms")',
  '                        } catch (e: Throwable) { }',
  '                    }',
  '                })',
  '            }'
].join('\n');
let s = fs.readFileSync(MA, 'utf8');
if (!s.includes('coldstart')) {
  s = rep1(s, '        super.onCreate(savedInstanceState)',
    '        super.onCreate(savedInstanceState)' + '\n' + '        android.util.Log.i("coldstart", "onCreate +" + ' + EL + ' + "ms")' + '\n' + '        ' + cs('', 'onCreate', 'filesDir'), 'onCreate');
  s = rep1(s, '            routed = true; navReady = true',
    '            routed = true; navReady = true' + '\n' + '            android.util.Log.i("coldstart", "navReady +" + ' + EL + ' + "ms")' + '\n' + '            ' + cs('', 'navReady', 'filesDir') + DRAW, 'navReady');
  s = rep1(s, '            val theme = boot?.first',
    '            val theme = boot?.first' + '\n' + '            androidx.compose.runtime.LaunchedEffect(theme) {' + '\n' + '                if (theme != null) android.util.Log.i("coldstart", "theme +" + ' + EL + ' + "ms")' + '\n' + '            }', 'theme');
  fs.writeFileSync(MA, s);
  console.log('p327 MainActivity ok');
} else console.log('p327 MainActivity already');
let e = fs.readFileSync(EM, 'utf8');
if (!e.includes('engine start requested')) {
  e = rep1(e, '        val intent = Intent(context, EngineService::class.java)',
    '        val intent = Intent(context, EngineService::class.java)' + '\n' + '        ' + cs('', 'engine start requested', 'context.filesDir'), 'engineStart');
  fs.writeFileSync(EM, e);
  console.log('p327 EngineManager ok');
} else console.log('p327 EngineManager already');
