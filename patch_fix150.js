/* patch_fix150.js — an optional cactus ornament in the corner of the companion row:
 * Settings.petPlant (key pet_plant), UiPrefs.petPlant, the view-model setter, the switch in
 * the companion block of the settings screen, and its two strings. The drawing itself lives
 * in pets.kt (pet_hab). */
const fs = require("fs");

function edit(file, marker, already, fn) {
  let s;
  try { s = fs.readFileSync(file, "utf8"); } catch (e) { console.log("MISSING " + marker); process.exitCode = 1; return; }
  if (already(s)) { console.log("SKIP  " + marker); return; }
  const out = fn(s);
  if (out === null || out === undefined || out === s) { console.log("ANCHOR0 " + marker); process.exitCode = 1; return; }
  fs.writeFileSync(file, out);
  console.log("OK    " + marker);
}

const BASE = "app/src/main/java/io/github/jackwener/dsh/";

// 1) the setting itself
edit(BASE + "core/data/SettingsRepository.kt", "pet-plant-field",
  (s) => s.includes("val petPlant: Boolean = true"),
  (s) => {
    const a = "    val petsOn: Boolean = true,\n    val petMask: Int = 1,\n";
    if (!s.includes(a)) return null;
    return s.replace(a, "    val petsOn: Boolean = true,\n    val petMask: Int = 1,\n    val petPlant: Boolean = true,\n");
  });

edit(BASE + "core/data/SettingsRepository.kt", "pet-plant-key",
  (s) => s.includes('val petPlant = booleanPreferencesKey("pet_plant")'),
  (s) => {
    const a = '        val petMask = intPreferencesKey("pet_mask")\n';
    if (!s.includes(a)) return null;
    return s.replace(a, a + '        val petPlant = booleanPreferencesKey("pet_plant")\n');
  });

edit(BASE + "core/data/SettingsRepository.kt", "pet-plant-mirror",
  (s) => s.includes("UiPrefs.petPlant = it.petPlant"),
  (s) => {
    const a = "            UiPrefs.petMask = it.petMask\n";
    if (!s.includes(a)) return null;
    return s.replace(a, a + "            UiPrefs.petPlant = it.petPlant\n");
  });

edit(BASE + "core/data/SettingsRepository.kt", "pet-plant-read",
  (s) => s.includes("petPlant = this[K.petPlant] ?: true"),
  (s) => {
    const a = "        petMask = this[K.petMask] ?: 1,\n";
    if (!s.includes(a)) return null;
    return s.replace(a, a + "        petPlant = this[K.petPlant] ?: true,\n");
  });

edit(BASE + "core/data/SettingsRepository.kt", "pet-plant-setter",
  (s) => s.includes("suspend fun setPetPlant("),
  (s) => {
    const a = "    suspend fun setPetMask(v: Int) = context.store.edit { it[K.petMask] = v and 0xF }\n";
    if (!s.includes(a)) return null;
    return s.replace(a, a + "    suspend fun setPetPlant(v: Boolean) = context.store.edit { it[K.petPlant] = v }\n");
  });

// 2) the live preference
edit(BASE + "core/data/UiPrefs.kt", "pet-plant-pref",
  (s) => s.includes("var petPlant"),
  (s) => {
    const a = "    var petMask by mutableIntStateOf(1)\n";
    if (!s.includes(a)) return null;
    return s.replace(a, a + "    var petPlant by mutableStateOf(true)\n");
  });

// 3) the view model
edit(BASE + "feature/settings/SettingsViewModel.kt", "pet-plant-vm",
  (s) => s.includes("fun setPetPlant("),
  (s) => {
    const a = "    fun setPetMask(v: Int) = viewModelScope.launch { repo.setPetMask(v) }\n";
    if (!s.includes(a)) return null;
    return s.replace(a, a + "    fun setPetPlant(v: Boolean) = viewModelScope.launch { repo.setPetPlant(v) }\n");
  });

// 4) the switch, right under the four species chips
edit(BASE + "feature/settings/SettingsScreen.kt", "pet-plant-row",
  (s) => s.includes("R.string.set_pets_plant"),
  (s) => {
    const a = "                    }\n                }\n            }\n        }\n        SettingsRow(stringResource(R.string.set_cost_currency)";
    if (!s.includes(a)) return null;
    const row = "                    }\n" +
      "                }\n" +
      "                Spacer(Modifier.height(8.dp))\n" +
      "                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {\n" +
      "                    Column(Modifier.weight(1f)) {\n" +
      "                        Text(stringResource(R.string.set_pets_plant), style = DshType.xs13, color = Dsh.colors.labelPrimary)\n" +
      "                        Text(stringResource(R.string.set_pets_plant_desc), style = DshType.xxs12, color = Dsh.colors.labelTertiary)\n" +
      "                    }\n" +
      "                    DSwitch(s.petPlant, { on -> vm.setPetPlant(on) })\n" +
      "                }\n" +
      "            }\n" +
      "        }\n" +
      "        SettingsRow(stringResource(R.string.set_cost_currency)";
    return s.replace(a, row);
  });

// 5) strings
edit("app/src/main/res/values/strings.xml", "pet-plant-zh",
  (s) => s.includes("set_pets_plant"),
  (s) => {
    const a = '    <string name="set_pets_desc">';
    if (!s.includes(a)) return null;
    const add = '    <string name="set_pets_plant">仙人掌摆件</string>\n' +
                '    <string name="set_pets_plant_desc">在输入框右角放一盆小仙人掌</string>\n';
    return s.replace(a, add + a);
  });

edit("app/src/main/res/values-en/strings.xml", "pet-plant-en",
  (s) => s.includes("set_pets_plant"),
  (s) => {
    const a = '    <string name="set_pets_desc">';
    if (!s.includes(a)) return null;
    const add = '    <string name="set_pets_plant">Cactus ornament</string>\n' +
                '    <string name="set_pets_plant_desc">A little cactus in the corner of the composer</string>\n';
    return s.replace(a, add + a);
  });

console.log("patch_fix150: done");
