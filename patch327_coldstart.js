const fs = require('fs'), path = require('path');
const f = path.join(__dirname, 'app/src/main/java/io/github/jackwener/dsh/MainActivity.kt');
let s = fs.readFileSync(f, 'utf8');
if (s.includes('coldstart')) { console.log('p327 already applied'); process.exit(0); }
function rep(a, b, label) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error('p327 anchor ' + label + ' count=' + n);
  s = s.replace(a, b);
}
rep('        super.onCreate(savedInstanceState)\n        enableEdgeToEdge()',
`        super.onCreate(savedInstanceState)
        android.util.Log.i("coldstart", "onCreate +" + (android.os.SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis()) + "ms")
        enableEdgeToEdge()`, 'onCreate');
rep('            val theme = boot?.first\n',
`            val theme = boot?.first
            androidx.compose.runtime.LaunchedEffect(theme) {
                if (theme != null) android.util.Log.i("coldstart", "theme +" + (android.os.SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis()) + "ms")
            }
`, 'theme');
rep('            routed = true; navReady = true\n',
`            routed = true; navReady = true
            android.util.Log.i("coldstart", "navReady +" + (android.os.SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis()) + "ms")
            window.decorView.post {
                window.decorView.viewTreeObserver.addOnDrawListener(object : android.view.ViewTreeObserver.OnDrawListener {
                    override fun onDraw() {
                        window.decorView.viewTreeObserver.removeOnDrawListener(this)
                        android.util.Log.i("coldstart", "content drawn +" + (android.os.SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis()) + "ms")
                    }
                })
            }
`, 'navReady');
fs.writeFileSync(f, s);
console.log('p327 applied');
