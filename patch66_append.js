// 0.2.66: move rotating-status switch out of General, remove duplicate tail switch, add pet scale.
const fs = require('fs');
function read(f){return fs.readFileSync(f,'utf8')}
function write(f,s){fs.writeFileSync(f,s)}
function must(s, a, label){ if(!s.includes(a)){ console.log('MISS '+label); return false } return true }

const settings = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';
if (fs.existsSync(settings)) {
  let s = read(settings);
  const generalRows = `
        SettingsRow(stringResource(R.string.set_status_rotate), stringResource(R.string.set_status_rotate_desc), trailing = {
            DSwitch(io.github.jackwener.dsh.core.data.UiPrefs.statusRotate, { on ->
                io.github.jackwener.dsh.core.data.UiPrefs.statusRotate = on
                context.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putBoolean("status_rotate", on).apply()
            })
        })
        SettingsRow(stringResource(R.string.set_thinking_tail), stringResource(R.string.set_thinking_tail_desc), trailing = {
            DSwitch(io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail, { on ->
                io.github.jackwener.dsh.core.data.UiPrefs.thinkingTail = on
                context.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putBoolean("thinking_tail", on).apply()
            })
        })`;
  if (s.includes(generalRows)) { s = s.replace(generalRows, ''); console.log('removed duplicate general rows'); }
  else console.log('general duplicate block not found');

  const anchor = '        SettingsRow(stringResource(R.string.set_cost_currency)';
  if (must(s, anchor, 'cost-currency')) {
    const row = `        val rotateCtx = androidx.compose.ui.platform.LocalContext.current
        SettingsRow(stringResource(R.string.set_status_rotate), stringResource(R.string.set_status_rotate_desc), trailing = {
            DSwitch(io.github.jackwener.dsh.core.data.UiPrefs.statusRotate, { on ->
                io.github.jackwener.dsh.core.data.UiPrefs.statusRotate = on
                rotateCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putBoolean("status_rotate", on).apply()
            })
        })
        val petScaleIndex = when {
            io.github.jackwener.dsh.core.data.UiPrefs.petScale <= 0.6f -> 0
            io.github.jackwener.dsh.core.data.UiPrefs.petScale <= 0.75f -> 1
            io.github.jackwener.dsh.core.data.UiPrefs.petScale <= 0.9f -> 2
            else -> 3
        }
        SettingsRow(stringResource(R.string.set_pets_size), stringResource(R.string.set_pets_size_desc), stacked = true) {
            Segmented(listOf(stringResource(R.string.pet_size_small), stringResource(R.string.pet_size_medium), stringResource(R.string.pet_size_large), stringResource(R.string.pet_size_max)),
                petScaleIndex, { i ->
                    val v = listOf(0.55f, 0.7f, 0.85f, 1f)[i]
                    io.github.jackwener.dsh.core.data.UiPrefs.petScale = v
                    rotateCtx.getSharedPreferences("dsh-ui", android.content.Context.MODE_PRIVATE).edit().putFloat("pet_scale", v).apply()
                })
        }
`;
    s = s.replace(anchor, row + anchor);
    console.log('inserted preference rows');
  }
  write(settings, s);
}

const prefs = 'app/src/main/java/io/github/jackwener/dsh/core/data/UiPrefs.kt';
if (fs.existsSync(prefs)) {
  let s = read(prefs);
  if (!s.includes('var petScale')) {
    const a = '    var thinkingTail by mutableStateOf(false)';
    if (s.includes(a)) {
      s = s.replace(a, a + '\n\n    /** 0.2.66: uniform pet/cactus scale, 0.55..1. */\n    var petScale by mutableStateOf(1f)');
    } else {
      const b = '    var immersive by mutableStateOf(false)';
      if (s.includes(b)) s = s.replace(b, b + '\n\n    var petScale by mutableStateOf(1f)');
    }
    write(prefs, s);
    console.log('UiPrefs petScale added=', s.includes('var petScale'));
  }
}

const pets = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
if (fs.existsSync(pets)) {
  let s = read(pets);
  const decl = 'private val PET_HEIGHT = 26.dp';
  if (s.includes(decl)) {
    s = s.replace('    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)\n',
      '    val petHeight = PET_HEIGHT * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)\n    val petWidth = petHeight * (PET_CELL_W / PET_CELL_H)\n');
    s = s.replace('val petHeightPx = with(density) { PET_HEIGHT.toPx() }', 'val petHeightPx = with(density) { petHeight.toPx() }');
    s = s.replace('val markHeight = PET_HEIGHT * (24f / 11f)', 'val markHeight = petHeight * (24f / 11f)');
    s = s.replace('.height(PET_HEIGHT),', '.height(petHeight),');
    s = s.replace('PetOne(Modifier.align(Alignment.BottomStart), i, shelf)', 'PetOne(Modifier.align(Alignment.BottomStart), i, shelf, petHeight)');
    const sig = 'private fun PetOne(modifier: Modifier = Modifier, index: Int, shelf: PetShelf) {';
    if (s.includes(sig)) {
      const at = s.indexOf(sig);
      let tail = s.slice(at);
      tail = tail.replace('val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)', 'val petWidth = height * (PET_CELL_W / PET_CELL_H)');
      tail = tail.replace('.height(PET_HEIGHT),', '.height(height),');
      s = s.slice(0, at) + sig.replace('shelf: PetShelf)', 'shelf: PetShelf, height: androidx.compose.ui.unit.Dp)') + tail.slice(sig.length);
    }
    write(pets, s);
    console.log('Pets.kt patched, remaining PET_HEIGHT=', (s.match(/PET_HEIGHT/g)||[]).length);
  }
}

for (const [f, entries] of [
  ['app/src/main/res/values/strings.xml', true],
  ['app/src/main/res/values-en/strings.xml', false],
]) {
  if (!fs.existsSync(f)) continue;
  let s = read(f);
  const add = entries
    ? `<string name="set_pets_size">桌宠大小</string>\n    <string name="set_pets_size_desc">等比缩放桌宠和仙人掌，当前为最大</string>\n    <string name="pet_size_small">小</string>\n    <string name="pet_size_medium">标准</string>\n    <string name="pet_size_large">大</string>\n    <string name="pet_size_max">最大</string>\n`
    : `<string name="set_pets_size">Pet size</string>\n    <string name="set_pets_size_desc">Scale pets and the cactus together; max is current</string>\n    <string name="pet_size_small">Small</string>\n    <string name="pet_size_medium">Normal</string>\n    <string name="pet_size_large">Large</string>\n    <string name="pet_size_max">Max</string>\n`;
  if (!s.includes('name="set_pets_size"')) s = s.replace('</resources>', add + '</resources>');
  write(f, s);
}
console.log('0.2.66 append done');
