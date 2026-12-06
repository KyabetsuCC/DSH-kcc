const fs = require('fs');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
let p = fs.readFileSync(BASE + 'feature/conversation/Pets.kt', 'utf8');
// Width follows the preset; height stays fixed so feet never lift.
if (!p.includes('val petScaleLayout')) {
  p = p.replace('val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)',
    'val petScaleLayout = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)\n    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H) * petScaleLayout');
}
// Layout width is already scaled; only shrink the drawing vertically around the feet.
p = p.replace(/scaleX = io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale\.coerceIn\(0\.55f, 1f\); scaleY = io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale\.coerceIn\(0\.55f, 1f\);/g,
  'scaleX = 1f; scaleY = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f);');
// Emote marks were landing as blocks behind every pet; skip them until placed above the head.
p = p.replace('if (marks != null) {', 'if (marks != null && shown.size < 0) {');
fs.writeFileSync(BASE + 'feature/conversation/Pets.kt', p);
console.log('0.2.86 applied');
