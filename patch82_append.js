const fs = require('fs');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
let p = read(BASE + 'feature/conversation/Pets.kt');
// Stack height was multiplied by petScale twice.
p = p.replace('val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f) * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)',
  'val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)');
// The prop sheet is being drawn as a large pixel block behind dragon/cactus; skip props until sized correctly.
p = p.replace('if (propIdx < 0 || propSheet == null) return', 'return');
write(BASE + 'feature/conversation/Pets.kt', p);
console.log('0.2.82 applied');
