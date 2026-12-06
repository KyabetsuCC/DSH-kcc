const fs = require('fs');
const files = ['app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt', 'pets.kt'];
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  // Hard-stop the 4/5 mismatch: the dock always has room for eight species.
  for (const name of ['x','air','bob','squash','cheer','jiggle','emoteT','vy','phase','left','goal']) {
    s = s.replace(new RegExp('val ' + name + ' = FloatArray\\([^)]*\\)'), 'val ' + name + ' = FloatArray(8)');
  }
  for (const name of ['pose','frame','facing','prop','emote','doing','stack']) {
    s = s.replace(new RegExp('val ' + name + ' = IntArray\\([^)]*\\)'), 'val ' + name + ' = IntArray(8)');
  }
  // Belt and braces: never index a dock array outside its bounds.
  s = s.replace(/shown\.forEach \{ i ->\n/g, 'shown.forEach { i ->\n                    if (i !in shelf.air.indices) return@forEach\n');
  s = s.replace(/shown\.forEachIndexed \{ k, i ->\n/g, 'shown.forEachIndexed { k, i ->\n            if (i !in shelf.air.indices) return@forEachIndexed\n');
  s = s.replace(/coerceIn\(0\.65f, 1f\)/g, 'coerceIn(0.55f, 1f)');
  s = s.replace(/coerceIn\(0\.65f,1f\)/g, 'coerceIn(0.55f,1f)');
  fs.writeFileSync(f, s);
}
const sf = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
if (fs.existsSync(sf)) {
  let t = fs.readFileSync(sf, 'utf8');
  t = t.replace(/val petSizes = listOf\([^\n]*\)/, 'val petSizes = listOf(R.string.pet_size_small to 0.55f, R.string.pet_size_medium to 0.75f, R.string.pet_size_large to 1f)');
  fs.writeFileSync(sf, t);
}
console.log('0.2.77 applied');
