// patch_fix125 — the canvas section keeps its title above the custom control (and the build guard
// that looks for canvas_title in SettingsScreen stays true).
const fs = require('fs');
const F = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
let s = fs.readFileSync(F, 'utf8');
const from = '        // canvas: the four fixed surfaces are gone; the custom canvas below is the only control.\n';
if (!s.includes(from)) { console.log('ANCHOR MISS ' + F); process.exit(1); }
s = s.replace(from, from +
  '        Text(stringResource(R.string.canvas_title), style = DshType.s14m, color = c.labelPrimary)\n' +
  '        Spacer(Modifier.height(8.dp))\n');
fs.writeFileSync(F, s);
console.log('ok ' + F);
