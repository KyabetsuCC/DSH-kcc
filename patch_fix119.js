/* patch_fix119: three things the phone asked for.
   1. inline code loses its block background and takes the accent colour instead.
   2. the surfaces that stayed solid under a picture (composer, drawer, menus) drop to card level.
   3. skills that live in the phone's skills folder get a switch even when the engine calls them built-in. */
const fs = require('fs');

function edit(file, marker, fn) {
  if (!fs.existsSync(file)) { console.log('MISSING  ' + file); return false; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(marker)) { console.log('SKIP     ' + file); return true; }
  const n = fn(s);
  if (n === null || n === undefined) { console.log('ANCHOR0  ' + file); return false; }
  if (n === s) { console.log('NOCHANGE ' + file); return false; }
  fs.writeFileSync(file, n);
  console.log('OK       ' + file);
  return true;
}

const root = 'app/src/main/java/io/github/jackwener/dsh/';
let problems = 0;

// 1. inline code: no chip, accent ink.
if (!edit(root + 'core/designsystem/Content.kt', 'inline-code-ink:', s => {
  const a = 'colors = markdownColor(text = color, codeBackground = c.codeBlock, inlineCodeBackground = c.inlineCode, dividerColor = c.borderL2, tableBackground = c.bgModule),';
  if (!s.includes(a)) { console.log('ANCHOR0 inline bg'); return null; }
  s = s.replace(a, '// inline-code-ink: no chip behind inline code; the accent colour carries it instead.\n        colors = markdownColor(text = color, codeBackground = c.codeBlock, inlineCodeBackground = androidx.compose.ui.graphics.Color.Transparent, dividerColor = c.borderL2, tableBackground = c.bgModule),');
  const b = 'inlineCode = body.copy(fontFamily = FontFamily.Monospace, fontSize = body.fontSize * 0.875f),';
  if (!s.includes(b)) { console.log('ANCHOR0 inline ink'); return null; }
  return s.replace(b, 'inlineCode = body.copy(fontFamily = FontFamily.Monospace, fontSize = body.fontSize * 0.875f, fontWeight = FontWeight(500), color = c.business),');
})) problems += 1;

// 2. composer / drawer / menus follow the picture at card level.
if (!edit(root + 'core/designsystem/Theme.kt', 'thin-glass:', s => {
  const pairs = [
    ['sidebar = c.sidebar.copy(alpha = (page + 0.42f).coerceAtMost(1f)),', 'sidebar = c.sidebar.copy(alpha = (page + 0.10f).coerceAtMost(1f)),'],
    ['sidebarActive = c.sidebarActive.copy(alpha = (page + 0.55f).coerceAtMost(1f)),', 'sidebarActive = c.sidebarActive.copy(alpha = (page + 0.22f).coerceAtMost(1f)),'],
    ['bubble = c.bubble.copy(alpha = glass),', 'bubble = c.bubble.copy(alpha = glass),'],
    ['inputMajor = c.inputMajor.copy(alpha = glass),', 'inputMajor = c.inputMajor.copy(alpha = card),'],
    ['selector = c.selector.copy(alpha = glass),', 'selector = c.selector.copy(alpha = card),'],
    ['menuFill = c.menuFill.copy(alpha = glass),', 'menuFill = c.menuFill.copy(alpha = card),'],
  ];
  let hit = 0;
  for (const [from, to] of pairs) { if (s.includes(from)) { s = s.replace(from, to); hit += 1; } }
  if (hit < 5) { console.log('ANCHOR0 theme (' + hit + '/6)'); return null; }
  return s.replace('            bgSkeleton = c.bgSkeleton.copy(alpha = glass),', '            // thin-glass: the composer, the drawer and menus are card-level so the picture reads through.\n            bgSkeleton = c.bgSkeleton.copy(alpha = glass),');
})) problems += 1;

// 3. a switch for skills the phone can actually move, whatever the engine calls them.
if (!edit(root + 'feature/extensions/SkillsTab.kt', 'skill-switch-any:', s => {
  const a = `            others.forEachIndexed { i, s ->
                SettingsRow(s.name, s.description.take(140).ifEmpty { null }, divider = i > 0, trailing = { Tag(originLabel(s), Tone.Neutral) })
            }`;
  if (!s.includes(a)) { console.log('ANCHOR0 others'); return null; }
  s = s.replace(a, `            others.forEachIndexed { i, s ->
                // skill-switch-any: the phone's own skills folder decides what can be switched off,
                // not the label the engine puts on it.
                val switchable = skillOnDisk(context, s.name)
                SettingsRow(s.name, s.description.take(140).ifEmpty { null }, divider = i > 0, trailing = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Tag(originLabel(s), Tone.Neutral)
                        if (switchable) DSwitch(s.enabled, { vm.skills.setEnabled(s.name, it) })
                    }
                })
            }`);
  const b = `@Composable
private fun skillLine(s: SkillInfo): String? = listOfNotNull(`;
  if (!s.includes(b)) { console.log('ANCHOR0 skillLine'); return null; }
  return s.replace(b, `/** skill-switch-any: what the engine moves between skills/ and skills-disabled/ lives here. */
private fun skillOnDisk(context: android.content.Context, name: String): Boolean {
    val dir = java.io.File(context.filesDir, "dsh-home/skills")
    return java.io.File(dir, name).exists() || java.io.File(dir, "\$name.md").exists()
}

` + b);
})) problems += 1;

if (problems > 0) { console.log('patch_fix119: ' + problems + ' problem(s)'); process.exit(1); }
console.log('patch_fix119: done');
