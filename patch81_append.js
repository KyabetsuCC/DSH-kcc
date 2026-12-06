const fs = require('fs');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
let p = read(BASE + 'feature/conversation/Pets.kt');
// Keep the original layout box (feet and hit area stay put); scale only the drawing around the feet.
p = p.replace(/val petHeight = PET_HEIGHT \* io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale\.coerceIn\(0\.55f, 1f\)/g, 'val petHeight = PET_HEIGHT');
p = p.replace(/val petHeight = PET_HEIGHT \* io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale\.coerceIn\(0\.65f, 1f\)/g, 'val petHeight = PET_HEIGHT');
p = p.replace('val petHeightPx = with(density) { petHeight.toPx() }', 'val petHeightPx = with(density) { PET_HEIGHT.toPx() }');
p = p.replace('val markHeight = petHeight * (24f / 11f)', 'val markHeight = PET_HEIGHT * (24f / 11f)');
p = p.replace('val visualHeightPx = petHeightPx', 'val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)');
const layer = '.graphicsLayer { scaleX = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f); scaleY = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f); transformOrigin = TransformOrigin(0.5f, 1f) }';
// PetOne canvas
p = p.replace(/\.height\(height\),/g, '.height(height)' + layer + ',');
// Cactus canvas
p = p.replace(/\.height\(PET_HEIGHT\),/g, '.height(PET_HEIGHT)' + layer + ',');
p = p.replace(/\.height\(PET_HEIGHT\)\.graphicsLayer [^\n]*?,/g, '.height(PET_HEIGHT)' + layer + ',');
p = p.replace(/,,/g, ',');
write(BASE + 'feature/conversation/Pets.kt', p);
console.log('0.2.81 applied');
