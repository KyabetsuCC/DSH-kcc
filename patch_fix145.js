// patch_fix145 — the pixel companions from the Obsidian Prism port: Pets.kt (copied in by the
// workflow) plus one PetStage() call standing on the composer's top edge.
const fs = require('fs');
const HOME = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/HomeScreen.kt';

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
  if (res.startsWith('ANCHOR0') || res.startsWith('MISSING')) problems.push(res);
  console.log((res.startsWith('OK') || res.startsWith('SKIP') ? res.padEnd(8) : res + '  ') + ' ' + name);
}

step('offset import', edit(HOME, s => s.includes('import androidx.compose.foundation.layout.offset'), s => {
  const a = 'import androidx.compose.foundation.layout.navigationBarsPadding\n';
  if (!s.includes(a)) return null;
  return s.replace(a, a + 'import androidx.compose.foundation.layout.offset\n');
}));

step('pet dock', edit(HOME, s => s.includes('PetStage('), s => {
  const a = '        Box(Modifier.padding(horizontal = 8.dp)) { ComposerSlot(vm, composer, settings, live, conv, hero = false, onAutomation = onAutomation, onManageModes = { onSettings("Modes") }) }\n';
  if (!s.includes(a)) return null;
  return s.replace(a,
    '        Box(Modifier.padding(horizontal = 8.dp)) {\n' +
    '            // pet-dock: the companion stands on the top edge of the input box.\n' +
    '            PetStage(Modifier.align(Alignment.TopStart).offset(y = (-38).dp), working = live.running)\n' +
    '            ComposerSlot(vm, composer, settings, live, conv, hero = false, onAutomation = onAutomation, onManageModes = { onSettings("Modes") })\n' +
    '        }\n');
}));

if (problems.length) { console.log('patch_fix145: ' + problems.length + ' problem(s)'); process.exit(1); }
console.log('patch_fix145: all done');
