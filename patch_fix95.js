/* patch_fix95: a global background picture, the way a photo-backed chat app does it.
 * bg-image: the picture sits at the bottom of the window, pages and cards turn see-through by an
 * amount the user sets, and the setting lives under 偏好设置 → 显示.
 * Idempotent: every edit checks for its marker first and returns null (SKIP) when it is there.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';

const edit = (file, marker, fn) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes(marker)) { console.log('SKIP     ' + path.relative(root, file)); return; }
  const out = fn(src);
  if (out == null) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + path.relative(root, file));
};
const need = (src, s, what) => { if (!src.includes(s)) { console.log('  missing anchor: ' + what); return false; } return true; };

// ---- 1. UiPrefs: the two switches plus the file the picture lives in ------------------------
edit(D + '/core/data/UiPrefs.kt', 'bg-image', (src) => {
  if (!need(src, '    var immersive by mutableStateOf(false)\n', 'immersive')) return null;
  let s = src.replace('    var immersive by mutableStateOf(false)\n',
    '    var immersive by mutableStateOf(false)\n\n' +
    '    /** bg-image: a picture behind the whole app, and how strongly the pages cover it. */\n' +
    '    var bgImage by mutableStateOf(false)\n' +
    '    var bgOpacity by mutableIntStateOf(70)\n');
  s = s.trimEnd() + '\n\n' +
    '/**\n' +
    ' * bg-image: the chosen picture, kept in filesDir so it survives restarts without touching the\n' +
    ' * gallery permission. [rev] bumps on every change so a screen that reads [load] re-reads it.\n' +
    ' */\n' +
    'object AppBackground {\n' +
    '    var rev by mutableIntStateOf(0)\n' +
    '        private set\n' +
    '\n' +
    '    private fun file(c: android.content.Context) = java.io.File(c.filesDir, "app-bg.img")\n' +
    '\n' +
    '    fun has(c: android.content.Context): Boolean = runCatching { file(c).exists() }.getOrDefault(false)\n' +
    '\n' +
    '    private var cached: android.graphics.Bitmap? = null\n' +
    '    private var cachedRev = -1\n' +
    '\n' +
    '    fun load(c: android.content.Context): android.graphics.Bitmap? {\n' +
    '        if (cachedRev == rev && cached != null) return cached\n' +
    '        val bmp = runCatching {\n' +
    '            val f = file(c)\n' +
    '            if (f.exists()) android.graphics.BitmapFactory.decodeFile(f.path) else null\n' +
    '        }.getOrNull()\n' +
    '        cached = bmp\n' +
    '        cachedRev = rev\n' +
    '        return bmp\n' +
    '    }\n' +
    '\n' +
    '    fun save(c: android.content.Context, uri: android.net.Uri) {\n' +
    '        runCatching {\n' +
    '            val bytes = c.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@runCatching\n' +
    '            file(c).writeBytes(bytes)\n' +
    '            rev += 1\n' +
    '            cached = null\n' +
    '        }\n' +
    '    }\n' +
    '\n' +
    '    fun clear(c: android.content.Context) {\n' +
    '        runCatching { file(c).delete() }\n' +
    '        rev += 1\n' +
    '        cached = null\n' +
    '    }\n' +
    '}\n';
  return s;
});

// ---- 2. the setting itself -------------------------------------------------------------------
edit(D + '/core/data/SettingsRepository.kt', 'bg-image', (src) => {
  let s = src;
  const a = '    val chatName: String = "",\n';
  if (!need(s, a, 'chatName field')) return null;
  s = s.replace(a, a + '    // bg-image\n    val bgImage: Boolean = false,\n    val bgOpacity: Int = 70,\n');

  const b = '        val chatName = stringPreferencesKey("chat_name")\n';
  if (!need(s, b, 'chatName key')) return null;
  s = s.replace(b, b + '        val bgImage = booleanPreferencesKey("bg_image")\n        val bgOpacity = intPreferencesKey("bg_opacity")\n');

  const c = '            UiPrefs.chatName = it.chatName\n';
  if (!need(s, c, 'onEach mirror')) return null;
  s = s.replace(c, c + '            UiPrefs.bgImage = it.bgImage\n            UiPrefs.bgOpacity = it.bgOpacity\n');

  const d = '        chatName = this[K.chatName] ?: "",\n';
  if (!need(s, d, 'toSettings read')) return null;
  s = s.replace(d, d + '        bgImage = this[K.bgImage] ?: false,\n        bgOpacity = this[K.bgOpacity] ?: 70,\n');

  const e = '    suspend fun setChatName(v: String) = context.store.edit { it[K.chatName] = v }\n';
  if (!need(s, e, 'setChatName')) return null;
  s = s.replace(e, e +
    '    suspend fun setBgImage(on: Boolean) = context.store.edit { it[K.bgImage] = on }\n' +
    '    suspend fun setBgOpacity(v: Int) = context.store.edit { it[K.bgOpacity] = v.coerceIn(0, 100) }\n');
  return s;
});

// ---- 3. view model passthrough ---------------------------------------------------------------
edit(D + '/feature/settings/SettingsViewModel.kt', 'fun setBgImage', (src) => {
  const a = '    fun setChatName(v: String) = viewModelScope.launch { repo.setChatName(v) }\n';
  if (!need(src, a, 'setChatName')) return null;
  return src.replace(a, a +
    '    fun setBgImage(on: Boolean) = viewModelScope.launch { repo.setBgImage(on) }\n' +
    '    fun setBgOpacity(v: Int) = viewModelScope.launch { repo.setBgOpacity(v) }\n');
});

// ---- 4. a translucent colour scope, so every page and card lets the picture through ------------
edit(D + '/core/designsystem/Theme.kt', 'bg-image', (src) => {
  const a = 'object Dsh {\n';
  if (!need(src, a, 'Dsh object')) return null;
  return src.replace(a,
    '/**\n' +
    ' * bg-image: pages and cards become see-through so the picture behind them shows. The page keeps\n' +
    ' * [pageAlpha] of its own colour, cards keep a little more so text stays readable on a busy photo.\n' +
    ' */\n' +
    '@Composable\n' +
    'fun DshTranslucent(pageAlpha: Float, content: @Composable () -> Unit) {\n' +
    '    val c = LocalDshColors.current\n' +
    '    val page = pageAlpha.coerceIn(0f, 1f)\n' +
    '    val card = (page + 0.4f).coerceAtMost(1f)\n' +
    '    CompositionLocalProvider(\n' +
    '        LocalDshColors provides c.copy(\n' +
    '            bgBase = c.bgBase.copy(alpha = page),\n' +
    '            bgGrouped = c.bgGrouped.copy(alpha = page),\n' +
    '            bgLayer1 = c.bgLayer1.copy(alpha = card),\n' +
    '            bgLayer2 = c.bgLayer2.copy(alpha = card),\n' +
    '            bgModule = c.bgModule.copy(alpha = card),\n' +
    '        ),\n' +
    '    ) { content() }\n' +
    '}\n\n' + a);
});

// ---- 5. the window root: picture at the bottom, page on top of it ------------------------------
edit(D + '/MainActivity.kt', 'DshTranslucent(pageAlpha)', (src) => {
  let s = src;
  const a = '                CompositionLocalProvider(LocalAccount provides account) {\n' +
    '                    Box(Modifier.fillMaxSize().background(c.bgBase)) {\n';
  if (!need(s, a, 'root box')) return null;
  s = s.replace(a,
    '                CompositionLocalProvider(LocalAccount provides account) {\n' +
    '                    val bgRev = io.github.jackwener.dsh.core.data.AppBackground.rev\n' +
    '                    val bgOn = io.github.jackwener.dsh.core.data.UiPrefs.bgImage\n' +
    '                    val bgPic = remember(bgRev, bgOn) {\n' +
    '                        if (bgOn) io.github.jackwener.dsh.core.data.AppBackground.load(this@MainActivity) else null\n' +
    '                    }\n' +
    '                    val pageAlpha = if (bgOn) (100 - io.github.jackwener.dsh.core.data.UiPrefs.bgOpacity) / 100f else 1f\n' +
    '                    Box(Modifier.fillMaxSize()) {\n' +
    '                        if (bgPic != null) {\n' +
    '                            androidx.compose.foundation.Image(\n' +
    '                                bgPic.asImageBitmap(),\n' +
    '                                contentDescription = null,\n' +
    '                                modifier = Modifier.fillMaxSize(),\n' +
    '                                contentScale = androidx.compose.ui.layout.ContentScale.Crop,\n' +
    '                            )\n' +
    '                        }\n' +
    '                        io.github.jackwener.dsh.core.designsystem.DshTranslucent(pageAlpha) {\n' +
    '                            Box(Modifier.fillMaxSize().background(Dsh.colors.bgBase)) {\n');
  const b = '                        boot?.let { AppNav(it.second, platformPage) }\n' +
    '                        AccountToastHost(account)\n' +
    '                        // The update prompt (AppUpdater), over whatever page is showing.\n' +
    '                        io.github.jackwener.dsh.feature.update.UpdateHost(updater)\n' +
    '                    }\n';
  if (!need(s, b, 'root children')) return null;
  s = s.replace(b,
    '                                boot?.let { AppNav(it.second, platformPage) }\n' +
    '                                AccountToastHost(account)\n' +
    '                                // The update prompt (AppUpdater), over whatever page is showing.\n' +
    '                                io.github.jackwener.dsh.feature.update.UpdateHost(updater)\n' +
    '                            }\n' +
    '                        }\n' +
    '                    }\n');
  if (!s.includes('import androidx.compose.ui.graphics.asImageBitmap')) {
    s = s.replace('import androidx.compose.ui.graphics.toArgb\n', 'import androidx.compose.ui.graphics.asImageBitmap\nimport androidx.compose.ui.graphics.toArgb\n');
  }
  return s;
});

// ---- 6. the rows under 偏好设置 → 显示 --------------------------------------------------------
edit(D + '/feature/settings/SettingsScreen.kt', 'bg-image', (src) => {
  let s = src;
  const a = '        SettingsRow(stringResource(R.string.show_copy), stringResource(R.string.show_copy_desc),\n' +
    '            trailing = { DSwitch(s.showCopy, { on -> vm.setShowCopy(on) }) })\n';
  if (!need(s, a, 'show_copy row')) return null;
  const add =
    '        // bg-image\n' +
    '        val bgC = Dsh.colors\n' +
    '        val bgR = AppBackground.rev\n' +
    '        val hasBg = remember(bgR) { AppBackground.has(context) }\n' +
    '        val pickBg = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->\n' +
    '            if (uri != null) { AppBackground.save(context, uri); vm.setBgImage(true) }\n' +
    '        }\n' +
    '        SettingsRow(\n' +
    '            stringResource(R.string.bg_image),\n' +
    '            stringResource(if (hasBg) R.string.bg_image_set else R.string.bg_image_none),\n' +
    '            onClick = { pickBg.launch("image/*") },\n' +
    '        )\n' +
    '        if (hasBg) {\n' +
    '            var bgDraft by remember(s.bgOpacity) { androidx.compose.runtime.mutableFloatStateOf(s.bgOpacity.toFloat()) }\n' +
    '            Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {\n' +
    '                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {\n' +
    '                    Text(stringResource(R.string.bg_opacity), style = DshType.s14m, color = bgC.labelPrimary)\n' +
    '                    Text("${bgDraft.toInt()}%", style = DshType.xs13, color = bgC.labelSecondary)\n' +
    '                }\n' +
    '                androidx.compose.material3.Slider(\n' +
    '                    value = bgDraft,\n' +
    '                    onValueChange = { bgDraft = it },\n' +
    '                    onValueChangeFinished = { vm.setBgOpacity(bgDraft.toInt()) },\n' +
    '                    valueRange = 0f..100f,\n' +
    '                    colors = androidx.compose.material3.SliderDefaults.colors(\n' +
    '                        thumbColor = bgC.business,\n' +
    '                        activeTrackColor = bgC.business,\n' +
    '                        inactiveTrackColor = bgC.bgLayer2,\n' +
    '                    ),\n' +
    '                )\n' +
    '            }\n' +
    '            SettingsRow(\n' +
    '                stringResource(R.string.bg_image_clear),\n' +
    '                null,\n' +
    '                onClick = { AppBackground.clear(context); vm.setBgImage(false) },\n' +
    '                titleColor = bgC.error,\n' +
    '            )\n' +
    '        }\n';
  s = s.replace(a, a + add);

  if (!s.includes('import io.github.jackwener.dsh.core.data.AppBackground')) {
    s = s.replace('import io.github.jackwener.dsh.core.data.ChatAvatar\n',
      'import io.github.jackwener.dsh.core.data.AppBackground\nimport io.github.jackwener.dsh.core.data.ChatAvatar\n');
  }
  if (!s.includes('import androidx.compose.ui.Alignment\n')) {
    s = s.replace('import androidx.compose.ui.Modifier\n', 'import androidx.compose.ui.Alignment\nimport androidx.compose.ui.Modifier\n');
  }
  return s;
});

// ---- 7. strings --------------------------------------------------------------------------------
const addStrings = (file, pairs) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('name="bg_image"')) { console.log('SKIP     ' + path.relative(root, file)); return; }
  let add = '';
  pairs.forEach(([k, v]) => { add += '    <string name="' + k + '">' + v + '</string>\n'; });
  const at = s.lastIndexOf('</resources>');
  if (at < 0) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  s = s.slice(0, at) + add + s.slice(at);
  fs.writeFileSync(file, s);
  console.log('OK       ' + path.relative(root, file));
};

addStrings(root + '/app/src/main/res/values/strings.xml', [
  ['bg_image', '背景图片'],
  ['bg_image_set', '已设置 · 点这里更换'],
  ['bg_image_none', '选一张图铺在界面后面'],
  ['bg_image_clear', '移除背景图片'],
  ['bg_opacity', '背景不透明度'],
]);
addStrings(root + '/app/src/main/res/values-en/strings.xml', [
  ['bg_image', 'Background image'],
  ['bg_image_set', 'Set · tap to replace'],
  ['bg_image_none', 'Pick a picture to sit behind the UI'],
  ['bg_image_clear', 'Remove background image'],
  ['bg_opacity', 'Background opacity'],
]);
