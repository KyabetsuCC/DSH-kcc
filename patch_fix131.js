// patch_fix131 — the screen-edge glow follows the theme accent; the ball service hands it the colour.
const fs = require('fs');
const F = 'app/src/main/java/io/github/jackwener/dsh/service/FloatingBallService.kt';
let s = fs.readFileSync(F, 'utf8');
if (s.includes('var ink: Int')) { console.log('SKIP'); process.exit(0); }

const a = '        init { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS }\n';
if (!s.includes(a)) { console.log('ANCHOR0'); process.exit(1); }
s = s.replace(a,
  '        // bubble-border: the ring follows the theme accent; the service pushes it on every look change.\n' +
  '        var ink: Int\n' +
  '            get() = line.color\n' +
  '            set(value) {\n' +
  '                glow.color = value\n' +
  '                line.color = value\n' +
  '                invalidate()\n' +
  '            }\n\n' + a);
fs.writeFileSync(F, s);
console.log('OK       border ink setter');
