// 0.2.67: keep pet layout stable when scaled; merge cactus + size chips into companion row.
const fs = require('fs');
const read = f => fs.readFileSync(f, 'utf8');
const write = (f, s) => fs.writeFileSync(f, s);
const BASE = 'app/src/main/java/io/github/jackwener/dsh/';
function bal(s, start) {
  let i = s.indexOf('{', start), d = 0;
  for (; i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}') { d--; if (!d) return i; } }
  return -1;
}
let ok = true;

// ---- Settings: merge cactus and size chips into the companion row ----
const sf = BASE + 'feature/settings/SettingsScreen.kt';
let s = read(sf);
if (!s.includes('// 0.2.67: merged companion chips')) {
  // remove old separate cactus row (patch150)
  const pStart = s.indexOf('                Spacer(Modifier.height(8.dp))\n                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween');
  if (pStart >= 0) {
    const pEnd = bal(s, pStart);
    if (pEnd > pStart) s = s.slice(0, pStart) + s.slice(pEnd + 1);
  }
  // remove old separate size row (patch66) up to cost currency row
  const zStart = s.indexOf('        val petScaleIndex = when {');
  const zEnd = s.indexOf('        SettingsRow(stringResource(R.string.set_cost_currency)', zStart);
  if (zStart >= 0 && zEnd > zStart) s = s.slice(0, zStart) + s.slice(zEnd);
  // replace four-chip row with nine compact chips
  const marker = '                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {';
  const rStart = s.indexOf(marker);
  if (rStart < 0) { console.log('MISS companion row'); ok = false; }
  else {
    const rEnd = bal(s, rStart);
    if (rEnd < 0) { console.log('MISS row end'); ok = false; }
    else {
      const row = `                val petCtx = androidx.compose.ui.platform.LocalContext.current
                Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    listOf(R.string.pet_clawd to 0, R.string.pet_cat to 1, R.string.pet_dragon to 2, R.string.pet_whale to 3).forEach { pair ->
                        val bit = pair.second
                        val on = (s.petMask shr bit) and 1 == 1
                        Text(stringResource(pair.first), style = DshType.xxs12m, color = if (on) Dsh.colors.business else Dsh.colors.labelSecondary,
                            modifier = Modifier.clip(Radius.sm).background(if (on) Dsh.colors.business.copy(alpha = 0.16f) else androidx.compose.ui.graphics.Color.Transparent).border(0.5.dp, if (on) Dsh.colors.business else Dsh.colors.borderL2, Radius.sm).clickable { vm.setPetMask(s.petMask xor (1 shl bit)) }.padding(horizontal = 7.dp, vertical = 5.dp))
                    }
                    val cactusOn = s.petPlant
                    Text(stringResource(R.string.pet_cactus), style = DshType.xxs12m, color = if (cactusOn) Dsh.colors.business else Dsh.colors.labelSecondary,
                        modifier = Modifier.clip(Radius.sm).background(if (cactusOn) Dsh.colors.business.copy(alpha = 0.16f) else androidx.compose.ui.graphics.Color.Transparent).border(0.5.dp, if (cactusOn) Dsh.colors.business else Dsh.colors.borderL2, Radius.sm).clickable { vm.setPetPlant(!s.petPlant) }.padding(horizontal = 7.dp, vertical = 5.dp))
                    val petSizes = listOf(R.string.pet_size_small to 0.55f, R.string.pet_size_medium to 0.7f, R.string.pet_size_large to 0.85f, R.string.pet_size_max to 1f)
                    val curScale = io.github.jackwener.dsh.core.data.UiPrefs.petScale
                    petSizes.forEach { pair ->
                        val v = pair.second
                        val on = kotlin.math.abs(curScale - v) < 0.01f
                        Text(stringResource(pair.first), style = DshType.xxs12m, color = if (on) Dsh.colors.business else Dsh.colors.labelSecondary,
                            modifier = Modifier.clip(Radius.sm).background(if (on) Dsh.colors.business.copy(alpha = 0.16f) else androidx.compose.ui.graphics.Color.Transparent).border(0.5.dp, if (on) Dsh.colors.business else Dsh.colors.borderL2, Radius.sm).clickable {
                                io.github.jackwener.dsh.core.data.UiPrefs.petScale = v
                                petCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putFloat("pet_scale", v).apply()
                            }.padding(horizontal = 7.dp, vertical = 5.dp))
                    }
                }
                // 0.2.67: merged companion chips`;
      s = s.slice(0, rStart) + row + s.slice(rEnd + 1);
    }
  }
  write(sf, s);
  console.log('settings merged');
}

// ---- Pets: fixed layout height, visual scale around the feet ----
const pf = BASE + 'feature/conversation/Pets.kt';
let p = read(pf);
if (!p.includes('// 0.2.67: scale visually')) {
  p = p.replace(/val petHeight = PET_HEIGHT \* io\.github\.jackwener\.dsh\.core\.data\.UiPrefs\.petScale\.coerceIn\(0\.55f, 1f\)/, 'val petHeight = PET_HEIGHT');
  if (!p.includes('import androidx.compose.ui.graphics.TransformOrigin')) {
    p = p.replace('import androidx.compose.ui.graphics.FilterQuality', 'import androidx.compose.ui.graphics.FilterQuality\nimport androidx.compose.ui.graphics.TransformOrigin\nimport androidx.compose.ui.graphics.graphicsLayer');
  }
  const layer = '.graphicsLayer { scaleX = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f); scaleY = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f); transformOrigin = TransformOrigin(0.5f, 1f) },';
  p = p.replace(/\.height\(height\),/g, '.height(height)' + layer + ',');
  p = p.replace(/\.height\(petHeight\),/g, '.height(petHeight)' + layer + ',');
  p = p.replace(/\n\s*\/\* 0\.2\.67: scale visually \*\/\n/, '\n');
  if (!p.includes('// 0.2.67: scale visually')) p = p.replace('private val PET_HEIGHT = 26.dp', 'private val PET_HEIGHT = 26.dp\n// 0.2.67: scale visually around the feet, keep the shelf layout at 26dp');
  write(pf, p);
  console.log('pets scaled visually');
}

// ---- strings ----
for (const [f, val] of [['app/src/main/res/values/strings.xml', '仙人掌'], ['app/src/main/res/values-en/strings.xml', 'Cactus']]) {
  if (!fs.existsSync(f)) continue;
  let x = read(f);
  if (!x.includes('name="pet_cactus"')) x = x.replace('</resources>', `    <string name="pet_cactus">${val}</string>\n</resources>`);
  write(f, x);
}
console.log('0.2.67 append done ok=' + ok);
