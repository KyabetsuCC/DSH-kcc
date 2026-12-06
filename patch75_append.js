const fs = require('fs');
const files = [
  'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt',
  'pets.kt',
];
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  // Keep the dock arrays large enough for Fox even if an older copy is in play.
  s = s.replace(/FloatArray\([45]\)/g, 'FloatArray(PET_SHEETS.size)');
  s = s.replace(/IntArray\([45]\)/g, 'IntArray(PET_SHEETS.size)');
  // Restore the previous minimum preset and avoid the 0.65 floor.
  s = s.replace(/coerceIn\(0\.65f, 1f\)/g, 'coerceIn(0.55f, 1f)');
  s = s.replace(/coerceIn\(0\.65f,1f\)/g, 'coerceIn(0.55f,1f)');
  // Defensive: never index a shelf array with a species outside its bounds.
  s = s.replace('shown.forEach { i ->\n                    shelf.phase[i] += dt',
    'shown.forEach { i ->\n                    if (i >= shelf.air.size) return@forEach\n                    shelf.phase[i] += dt');
  fs.writeFileSync(f, s);
}
// Three presets, with the original 0.55 minimum restored.
const sf = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
if (fs.existsSync(sf)) {
  let t = fs.readFileSync(sf, 'utf8');
  t = t.replace(/val petSizes = listOf\([^\n]*\)/, 'val petSizes = listOf(R.string.pet_size_small to 0.55f, R.string.pet_size_medium to 0.75f, R.string.pet_size_large to 1f)');
  fs.writeFileSync(sf, t);
}
console.log('0.2.75 applied');
