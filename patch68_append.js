// 0.2.68: fixed two-column pet stacks + breathing room before the size chips.
const fs = require('fs');
const BASE = process.env.BASE || 'app/src/main/java/io/github/jackwener/dsh/feature/';
const read = f => fs.readFileSync(f, 'utf8');
const write = (f, s) => fs.writeFileSync(f, s);

const sf = BASE + 'settings/SettingsScreen.kt';
if (fs.existsSync(sf)) {
  let s = read(sf);
  if (!s.includes('Spacer(Modifier.width(10.dp))') && s.includes('val petSizes = listOf(')) {
    if (s.includes('Spacer(Modifier.width(8.dp))')) {
      s = s.replace('Spacer(Modifier.width(8.dp))', 'Spacer(Modifier.width(10.dp))');
    } else {
      s = s.replace('                    val petSizes = listOf(',
        '                    Spacer(Modifier.width(10.dp))\n                    val petSizes = listOf(');
    }
    write(sf, s);
    console.log('settings gap added');
  }
}

const pf = BASE + 'conversation/Pets.kt';
if (fs.existsSync(pf)) {
  let p = read(pf);
  if (!p.includes('val visualHeightPx')) {
    p = p.replace('val petHeightPx = with(density) { petHeight.toPx() }',
      'val petHeightPx = with(density) { petHeight.toPx() }\n    val visualHeightPx = petHeightPx * io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)');
  }
  p = p.replace(/val top = shelf\.air\[o\] \+ petHeightPx/g, 'val top = shelf.air[o] + visualHeightPx');
  p = p.replace(/shelf\.air\[i\] = shelf\.air\[carrier\] \+ petHeightPx/g, 'shelf.air[i] = shelf.air[carrier] + visualHeightPx');
  if (!p.includes('// 0.2.68: fixed two-column stacks')) {
    const marker = '                    if (PetGrip.species == i) {';
    const idx = p.indexOf(marker);
    if (idx > 0) {
      const block = `                    // 0.2.68: fixed two-column stacks. 3rd rides the 1st, 4th rides the 2nd.
                    val slot = shown.indexOf(i)
                    val autoCarrier = when {
                        n >= 4 && slot == 2 -> shown[0]
                        n >= 4 && slot == 3 -> shown[1]
                        n == 3 && slot == 2 -> shown[0]
                        else -> -1
                    }
                    if (autoCarrier >= 0 && PetGrip.species != i) {
                        shelf.stack[i] = autoCarrier
                        shelf.x[i] = shelf.x[autoCarrier]
                        shelf.air[i] = shelf.air[autoCarrier] + visualHeightPx
                        shelf.vy[i] = 0f
                    }
`;
      p = p.slice(0, idx) + block + p.slice(idx);
      console.log('fixed stacks added');
    } else {
      console.log('WARN pets loop marker not found');
    }
  }
  write(pf, p);
}
console.log('0.2.68 append done');
