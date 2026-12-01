/* patch_fix146.js — pets v2: smaller, feet on the input box, several can stand at once,
 * and the settings page chooses which ones (plus a master switch). */
const fs = require("fs");

function edit(path, already, marker, fn) {
  if (!fs.existsSync(path)) { console.log("MISSING " + path); process.exitCode = 1; return; }
  let s = fs.readFileSync(path, "utf8");
  if (already(s)) { console.log("SKIP  " + marker); return; }
  const n = fn(s);
  if (n === s) { console.log("ANCHOR0 " + marker); process.exitCode = 1; return; }
  fs.writeFileSync(path, n);
  console.log("OK    " + marker);
}

const A = "app/src/main/java/io/github/jackwener/dsh/";

// 1. the pets sit their feet on the composer: 26dp tall sheet, 2dp of overlap.
edit(A + "feature/conversation/HomeScreen.kt",
  s => s.includes("(-28).dp), working"),
  "pet-stage-home",
  s => s.replace(
    "            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-38).dp), working = live.running)",
    "            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-28).dp), working = live.running)"));

// 2. settings: which companions stand there.
edit(A + "core/data/SettingsRepository.kt",
  s => s.includes("val petsOn: Boolean"),
  "pet-stage-settings",
  s => s.replace(
    "    val focusThink: Boolean = false,",
    "    val focusThink: Boolean = false,\n    // pet-stage: master switch and the four species bits (0/clawd, 1/cat, 2/dragon, 3/whale).\n    val petsOn: Boolean = true,\n    val petMask: Int = 1,")
    .replace(
      '        val focusThink = booleanPreferencesKey("focus_think")',
      '        val focusThink = booleanPreferencesKey("focus_think")\n        val petsOn = booleanPreferencesKey("pets_on")\n        val petMask = intPreferencesKey("pet_mask")')
    .replace(
      "            UiPrefs.focusThink = it.focusThink",
      "            UiPrefs.focusThink = it.focusThink\n            UiPrefs.petsOn = it.petsOn\n            UiPrefs.petMask = it.petMask")
    .replace(
      "        focusThink = this[K.focusThink] ?: false,",
      "        focusThink = this[K.focusThink] ?: false,\n        petsOn = this[K.petsOn] ?: true,\n        petMask = this[K.petMask] ?: 1,")
    .replace(
      "    suspend fun setFocusThink(v: Boolean) = context.store.edit { it[K.focusThink] = v }",
      "    suspend fun setFocusThink(v: Boolean) = context.store.edit { it[K.focusThink] = v }\n    suspend fun setPetsOn(v: Boolean) = context.store.edit { it[K.petsOn] = v }\n    suspend fun setPetMask(v: Int) = context.store.edit { it[K.petMask] = v and 0xF }"));

// 3. live mirror the stage reads on every frame.
edit(A + "core/data/UiPrefs.kt",
  s => s.includes("var petsOn by"),
  "pet-stage-uiprefs",
  s => s.replace(
    "    var focusThink by mutableStateOf(false)",
    "    var focusThink by mutableStateOf(false)\n    // pet-stage: master switch and which companions stand on the input box.\n    var petsOn by mutableStateOf(true)\n    var petMask by mutableIntStateOf(1)"));

edit(A + "feature/settings/SettingsViewModel.kt",
  s => s.includes("fun setPetsOn"),
  "pet-stage-vm",
  s => s.replace(
    "    fun setFocusThink(v: Boolean) = viewModelScope.launch { repo.setFocusThink(v) }",
    "    fun setFocusThink(v: Boolean) = viewModelScope.launch { repo.setFocusThink(v) }\n    fun setPetsOn(v: Boolean) = viewModelScope.launch { repo.setPetsOn(v) }\n    fun setPetMask(v: Int) = viewModelScope.launch { repo.setPetMask(v) }"));

// 4. the row itself, inside the appearance card, above the currency picker.
const row =
  "        // pet-stage: who stands on the input box, and how many.\n" +
  "        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {\n" +
  "            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {\n" +
  "                Column(Modifier.weight(1f)) {\n" +
  "                    Text(stringResource(R.string.set_pets), style = DshType.s14m, color = Dsh.colors.labelPrimary)\n" +
  "                    Text(stringResource(R.string.set_pets_desc), style = DshType.xxs12, color = Dsh.colors.labelTertiary)\n" +
  "                }\n" +
  "                DSwitch(s.petsOn, { on -> vm.setPetsOn(on) })\n" +
  "            }\n" +
  "            if (s.petsOn) {\n" +
  "                Spacer(Modifier.height(8.dp))\n" +
  "                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {\n" +
  "                    listOf(R.string.pet_clawd to 0, R.string.pet_cat to 1, R.string.pet_dragon to 2, R.string.pet_whale to 3).forEach { pair ->\n" +
  "                        val bit = pair.second\n" +
  "                        val on = (s.petMask shr bit) and 1 == 1\n" +
  "                        Text(stringResource(pair.first), style = DshType.xxs12m, color = if (on) Dsh.colors.business else Dsh.colors.labelSecondary,\n" +
  "                            modifier = Modifier.clip(Radius.sm).background(if (on) Dsh.colors.business.copy(alpha = 0.16f) else androidx.compose.ui.graphics.Color.Transparent).border(0.5.dp, if (on) Dsh.colors.business else Dsh.colors.borderL2, Radius.sm).clickable { vm.setPetMask(s.petMask xor (1 shl bit)) }.padding(horizontal = 10.dp, vertical = 5.dp))\n" +
  "                    }\n" +
  "                }\n" +
  "            }\n" +
  "        }\n";

edit(A + "feature/settings/SettingsScreen.kt",
  s => s.includes("// pet-stage: who stands"),
  "pet-stage-row",
  s => s.replace(
    "        SettingsRow(stringResource(R.string.set_cost_currency), stringResource(R.string.set_cost_currency_desc), divider = true, stacked = true) {",
    row + "        SettingsRow(stringResource(R.string.set_cost_currency), stringResource(R.string.set_cost_currency_desc), divider = true, stacked = true) {"));

const zh = {
  set_pets: "桌宠",
  set_pets_desc: "站在输入框上的小宠物,拖动调整位置,点一下会跳",
  pet_clawd: "Clawd",
  pet_cat: "小猫",
  pet_dragon: "小龙",
  pet_whale: "小鲸",
};
const en = {
  set_pets: "Companions",
  set_pets_desc: "Small pets that stand on the input box; drag to move, tap to make them hop",
  pet_clawd: "Clawd",
  pet_cat: "Cat",
  pet_dragon: "Dragon",
  pet_whale: "Whale",
};
for (const [file, dict, anchor] of [
  ["app/src/main/res/values/strings.xml", zh, '    <string name="set_think_focus">专注折叠</string>'],
  ["app/src/main/res/values-en/strings.xml", en, '    <string name="set_think_focus">Focused</string>'],
]) {
  edit(file, s => s.includes('name="set_pets"'), "pet-stage-str-" + (file.includes("values-en") ? "en" : "zh"),
    s => s.replace(anchor, anchor + "\n" + Object.entries(dict).map(([k, v]) => '    <string name="' + k + '">' + v + "</string>").join("\n")));
}
