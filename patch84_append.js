const fs = require('fs');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
let p = fs.readFileSync(BASE + 'feature/conversation/Pets.kt', 'utf8');
p = p.replace('val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f) * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)',
  'val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)');
p = p.split('drawProp(propSheet, propIdx, dst, dy)').join('// props temporarily disabled');
fs.writeFileSync(BASE + 'feature/conversation/Pets.kt', p);
console.log('0.2.84 applied');
