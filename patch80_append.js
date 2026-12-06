const fs = require('fs');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
let p = read(BASE + 'feature/conversation/Pets.kt');
// Make the layout itself follow the size, instead of only scaling the drawing.
p = p.replace('val petHeight = PET_HEIGHT\n', 'val petHeight = PET_HEIGHT * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)\n');
p = p.replace('val petHeightPx = with(density) { PET_HEIGHT.toPx() }', 'val petHeightPx = with(density) { petHeight.toPx() }');
p = p.replace('val markHeight = PET_HEIGHT * (24f / 11f)', 'val markHeight = petHeight * (24f / 11f)');
// Stacks already use the layout height; avoid scaling a second time.
p = p.replace('val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)', 'val visualHeightPx = petHeightPx');
// Remove old draw-only scale layers (PetOne and cactus); layout now has the real size.
p = p.replace(/\.graphicsLayer \{ scaleX = io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale[^\n]*\},?/g, '');
p = p.replace(/,,/g, ',');
write(BASE + 'feature/conversation/Pets.kt', p);
console.log('0.2.80 applied');
