// patch_fix135 — every skill gets its own page: details, a switch, and a delete button.
// Plugin and MCP entries already open a page; skills only had inline controls (or none at all).
const fs = require('fs');
const ST = 'app/src/main/java/io/github/jackwener/dsh/feature/extensions/SkillsTab.kt';
const ZH = 'app/src/main/res/values/strings.xml';
const EN = 'app/src/main/res/values-en/strings.xml';

function edit(file, already, fn) {
  let s;
  try { s = fs.readFileSync(file, 'utf8'); } catch (e) { return 'MISSING ' + file; }
  if (already(s)) return 'SKIP ' + file;
  const out = fn(s);
  if (out == null) return 'ANCHOR0 ' + file;
  fs.writeFileSync(file, out);
  return 'OK ' + file;
}

const problems = [];
function step(name, res) {
  const r = res;
  if (r.startsWith('ANCHOR0')) problems.push('ANCHOR0 ' + name);
  console.log(r.startsWith('OK') || r.startsWith('SKIP') ? r.padEnd(8) + ' ' + name : r + '  ' + name);
}

// ── 1. the two lists become tappable ──────────────────────────────────────────
step('state', edit(ST, s => s.includes('var skillDetail by remember'), s => {
  const a = '    var confirmDelete by remember { mutableStateOf<String?>(null) }\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a + '    // skill-page: tapping any skill opens its own page.\n    var skillDetail by remember { mutableStateOf<String?>(null) }\n');
}));

step('mine row', edit(ST, s => s.includes('skillLine(s), divider = i > 0, onClick'), s => {
  const a = '            SettingsRow(s.name, skillLine(s), divider = i > 0,\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '            SettingsRow(s.name, skillLine(s), divider = i > 0, onClick = { skillDetail = s.name },\n');
}));

step('others row', edit(ST, s => s.includes('s.description.take(140).ifEmpty { null }, divider = i > 0, onClick'), s => {
  const a = '                SettingsRow(s.name, s.description.take(140).ifEmpty { null }, divider = i > 0, trailing = {\n';
  if (!s.includes(a)) return null;
  return s.replace(a, '                SettingsRow(s.name, s.description.take(140).ifEmpty { null }, divider = i > 0, onClick = { skillDetail = s.name }, trailing = {\n');
}));

step('dialog', edit(ST, s => s.includes('SkillDetailPage(sk,'), s => {
  const a = '    SkillImportDialog(vm)\n}';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '    skillDetail?.let { name -> skills?.firstOrNull { it.name == name }?.let { sk ->\n' +
    '        SkillDetailPage(sk, onClose = { skillDetail = null },\n' +
    '            onToggle = { vm.skills.setEnabled(name, it) },\n' +
    '            onDelete = { skillDetail = null; vm.skills.remove(name) })\n' +
    '    } }\n' + a);
}));

step('page', edit(ST, s => s.includes('private fun SkillDetailPage('), s => {
  const a = '/** Preview of what an import would add';
  if (!s.includes(a)) return null;
  const page =
    '/** skill-page: what the skill is, whether it can be switched off, and how to remove it. */\n' +
    '@Composable\n' +
    'private fun SkillDetailPage(s: SkillInfo, onClose: () -> Unit, onToggle: (Boolean) -> Unit, onDelete: () -> Unit) {\n' +
    '    val c = Dsh.colors\n' +
    '    val context = LocalContext.current\n' +
    '    val onDisk = skillOnDisk(context, s.name)\n' +
    '    DDialog(onClose, s.name, buttons = {\n' +
    '        DButton(stringResource(R.string.close), onClose, variant = BtnVariant.Outline)\n' +
    '        if (onDisk) DButton(stringResource(R.string.delete), onDelete, variant = BtnVariant.Danger)\n' +
    '    }) {\n' +
    '        Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()),\n' +
    '            verticalArrangement = Arrangement.spacedBy(10.dp)) {\n' +
    '            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {\n' +
    '                Tag(originLabel(s), Tone.Neutral)\n' +
    '                if (onDisk) Text(stringResource(R.string.skill_on_disk), style = DshType.xxs12, color = c.labelTertiary)\n' +
    '            }\n' +
    '            if (s.description.isNotBlank()) Text(s.description, style = DshType.s14, color = c.labelSecondary)\n' +
    '            if (s.scripts.isNotEmpty()) Text(stringResource(R.string.ext_skills_scripts, s.scripts.take(6).joinToString(", ")),\n' +
    '                style = DshType.xxs12, color = c.labelTertiary)\n' +
    '            if (onDisk) SettingsCard { SettingsRow(stringResource(R.string.skill_enabled), null, divider = false,\n' +
    '                onClick = { onToggle(!s.enabled) }, trailing = { DSwitch(s.enabled, { onToggle(it) }) }) }\n' +
    '        }\n' +
    '    }\n' +
    '}\n\n';
  return s.replace(a, page + a);
}));

// ── 2. strings ────────────────────────────────────────────────────────────────
function addStrings(file, lines) {
  return edit(file, s => s.includes('name="skill_on_disk"'), s => {
    const a = '</resources>';
    if (!s.includes(a)) return null;
    return s.replace(a, lines + a);
  });
}
step('strings zh', addStrings(ZH, '    <string name="skill_on_disk">可关闭或删除</string>\n    <string name="skill_enabled">启用</string>\n'));
step('strings en', addStrings(EN, '    <string name="skill_on_disk">Can be switched off or deleted</string>\n    <string name="skill_enabled">Enabled</string>\n'));

if (problems.length) { console.log('problems: ' + problems.length); process.exit(1); }
console.log('done');
