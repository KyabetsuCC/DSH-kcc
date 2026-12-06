const fs = require('fs');
const path = require('path');
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
const fox = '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';

// Fox asset
for (const dir of ['app/src/main/res/drawable-nodpi', 'custom/pets']) {
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, 'pet_fox.png'), Buffer.from(fox, 'base64'));
}

let p = read(BASE + 'feature/conversation/Pets.kt');
// Add Fox to the species list.
if (!p.includes('R.drawable.pet_fox')) {
  p = p.replace(/(R\.drawable\.pet_whale,\s*\n\s*\))/, '$1'.replace('$1', 'R.drawable.pet_whale,\n    R.drawable.pet_fox,\n)'));
}
p = p.replace(/private val PET_FIT = floatArrayOf\(1f, 1f, 1f, 1f\)/, 'private val PET_FIT = floatArrayOf(1f, 1f, 1f, 1f, 1f)');
p = p.replace(/private val EMOTE_BY_SPECIES = intArrayOf\(EMOTE_BANG, EMOTE_Q, EMOTE_SPARK, EMOTE_HEART\)/, 'private val EMOTE_BY_SPECIES = intArrayOf(EMOTE_BANG, EMOTE_Q, EMOTE_SPARK, EMOTE_HEART, EMOTE_HEART)');
p = p.replace(/private val fr = floatArrayOf\(-1f, -1f, -1f, -1f\)/, 'private val fr = floatArrayOf(-1f, -1f, -1f, -1f, -1f)');
p = p.replace(/FloatArray\(4\)/g, 'FloatArray(5)');
p = p.replace(/IntArray\(4\)/g, 'IntArray(5)');
p = p.replace(/floatArrayOf\(-1f, -1f, -1f, -1f\)/g, 'floatArrayOf(-1f, -1f, -1f, -1f, -1f)');
// Scale the actual composable, not just the cactus.
if (!p.includes('// 0.2.74: pet size scales layout')) {
  p = p.replace('val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)',
    '// 0.2.74: pet size scales layout\n    val petScale = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.65f, 1f)\n    val petHeight = PET_HEIGHT * petScale\n    val petWidth = petHeight * (PET_CELL_W / PET_CELL_H)');
  p = p.replace('val petHeightPx = with(density) { PET_HEIGHT.toPx() }', 'val petHeightPx = with(density) { petHeight.toPx() }');
  p = p.replace('val petHeight = PET_HEIGHT\n', 'val petHeight = PET_HEIGHT * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.65f, 1f)\n');
  p = p.replace('val markHeight = PET_HEIGHT * (24f / 11f)', 'val markHeight = petHeight * (24f / 11f)');
}
// PetOne must use the scaled height for its own Canvas.
p = p.replace(/fun PetOne\(modifier: Modifier = Modifier, index: Int, shelf: PetShelf\) \{\n    val context = LocalContext.current\n    val petWidth = PET_HEIGHT \* \(PET_CELL_W \/ PET_CELL_H\)/,
  "fun PetOne(modifier: Modifier = Modifier, index: Int, shelf: PetShelf) {\n    val context = LocalContext.current\n    val petScale = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.65f, 1f)\n    val petHeight = PET_HEIGHT * petScale\n    val petWidth = petHeight * (PET_CELL_W / PET_CELL_H)");
p = p.replace(/\.height\(PET_HEIGHT\),/g, '.height(petHeight),');
  // PetOne already receives the scaled height; drop the old double-scaling layer.
  p = p.replace(/\},\s*$/m, '},');
  p = p.replace(/\.height\(height\)\.graphicsLayer \{ scaleX = io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale[^\n]*\},\s*/g, '.height(height),');
p = p.replace(/,,/g, ',');
write(BASE + 'feature/conversation/Pets.kt', p);

// Settings: 3 sizes + Fox; lift the 4-bit mask limit.
const sf = BASE + 'feature/settings/SettingsScreen.kt';
let s = read(sf);
if (!s.includes('// 0.2.74: fox chip')) {
  s = s.replace(
    'listOf(R.string.pet_clawd to 0, R.string.pet_cat to 1, R.string.pet_dragon to 2, R.string.pet_whale to 3).forEach { pair ->',
    'listOf(R.string.pet_clawd to 0, R.string.pet_cat to 1, R.string.pet_dragon to 2, R.string.pet_whale to 3).forEach { pair ->');
  const need =    '                    Text("Fox", style = DshType.xxs12m, color = if ((s.petMask shr 4) and 1 == 1) Dsh.colors.business else Dsh.colors.labelSecondary,\n' +
    '                        modifier = Modifier.clip(Radius.sm).background(if ((s.petMask shr 4) and 1 == 1) Dsh.colors.business.copy(alpha = 0.16f) else androidx.compose.ui.graphics.Color.Transparent).border(0.5.dp, if ((s.petMask shr 4) and 1 == 1) Dsh.colors.business else Dsh.colors.borderL2, Radius.sm).clickable { vm.setPetMask(s.petMask xor (1 shl 4)) }.padding(horizontal = 4.dp, vertical = 5.dp))\n' +
    '                    // 0.2.74: fox chip\n';
  s = s.replace('                    val cactusOn = s.petPlant', need + '                    val cactusOn = s.petPlant');
  s = s.replace(/val petSizes = listOf\(R\.string\.pet_size_small to 0\.55f, R\.string\.pet_size_medium to 0\.7f, R\.string\.pet_size_large to 0\.85f, R\.string\.pet_size_max to 1f\)/,
    'val petSizes = listOf(R.string.pet_size_small to 0.7f, R.string.pet_size_medium to 0.85f, R.string.pet_size_large to 1f)');
  write(sf, s);
}

// Allow bit 4 in the persisted mask.
for (const f of fs.readdirSync(BASE + 'core/data')) {
  if (!f.endsWith('.kt')) continue;
  const q = BASE + 'core/data/' + f;
  const t = read(q);
  if (t.includes('petMask') && t.includes('0xF')) write(q, t.replace(/0xF/g, '0x1F'));
}
console.log('patch74 applied');
