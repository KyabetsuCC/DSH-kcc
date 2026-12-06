// 0.2.73: fixed dock, one-time arrangement, scaled volume, restore size, new icon.
const fs = require('fs');
const BASE = process.env.BASE || 'app/src/main/java/io/github/jackwener/dsh/feature/';
const read = f => fs.readFileSync(f, 'utf8');
const write = (f, s) => fs.writeFileSync(f, s);

const pf = BASE + 'conversation/Pets.kt';
if (fs.existsSync(pf)) {
  let p = read(pf);
  if (!p.includes('val petScale')) {
    p = p.replace('val petWidthPx = with(density) { petWidth.toPx() }',
      'val petWidthPx = with(density) { petWidth.toPx() }\n    val petScale = io.github.jackwener.dsh.core.data.UiPrefs.petScale.coerceIn(0.55f, 1f)\n    val visualWidthPx = petWidthPx * petScale');
  }
  if (!p.includes('val visualHeightPx')) {
    const m = p.match(/val petHeightPx = with\(density\) \{ (?:PET_HEIGHT|petHeight)\.toPx\(\) \}/);
    if (m) p = p.replace(m[0], m[0] + '\n    val visualHeightPx = petHeightPx * petScale');
  }
  // Restore the pet size after a process restart (same dsh-ui prefs).
  p = p.replace(
    '        for (i in fr.indices) fr[i] = p.getFloat(X + i, -1f)',
    '        for (i in fr.indices) fr[i] = p.getFloat(X + i, -1f)\n        io.github.jackwener.dsh.core.data.UiPrefs.petScale = p.getFloat("pet_scale", io.github.jackwener.dsh.core.data.UiPrefs.petScale).coerceIn(0.55f, 1f)');
  // Floor-level companions must never be treated as a stack. Only inside floorFor.
  const fi = p.indexOf('fun floorFor');
  const si = p.indexOf('fun stackOf', fi);
  if (fi >= 0 && si > fi) {
    const body = p.slice(fi, si)
      .replace(
        'if (o != i && abs(shelf.x[o] - shelf.x[i]) < petWidthPx * 0.55f) {',
        'if (cur > 0.5f && o != i && abs(shelf.x[o] - shelf.x[i]) < visualWidthPx * 0.55f) {')
      .replace(/petHeightPx/g, 'visualHeightPx')
      .replace(/petWidthPx/g, 'visualWidthPx');
    p = p.slice(0, fi) + body + p.slice(si);
  }
  // Stack hit tests must use the drawn body, not the full layout box.
  const st = p.indexOf('fun stackOf', fi + 1);
  const pl = p.indexOf('fun plan', st);
  if (st >= 0 && pl > st) {
    const body = p.slice(st, pl)
      .replace(/petHeightPx/g, 'visualHeightPx')
      .replace(/petWidthPx/g, 'visualWidthPx');
    p = p.slice(0, st) + body + p.slice(pl);
  }
  p = p.replace('.pointerInput(shown, roomPx, petWidthPx)', '.pointerInput(shown, roomPx, visualWidthPx)');
  p = p.replace('if (down.position.x < shelf.x[i] || down.position.x > shelf.x[i] + petWidthPx) return@forEach',
    'val vx = shelf.x[i] + (petWidthPx - visualWidthPx) / 2\n                            if (down.position.x < vx || down.position.x > vx + visualWidthPx) return@forEach');
  // Remove the every-frame forced snap added in 0.2.68.
  const startM = p.match(/\/\/ 0\.2\.6[89]: fixed two-column stacks/);
  const start = startM ? startM.index - 20 : -1;
  if (start >= 0) {
    const endMarker = '                    if (PetGrip.species == i) {';
    const end = p.indexOf(endMarker, start);
    if (end > start) p = p.slice(0, start) + p.slice(end);
  }
  // Fixed dock height: a pile may draw above, but the composer never moves.
  p = p.replace('val bandPx = petHeightPx + pilePx', 'val bandPx = petHeightPx');
  // Arrange 3/4 pets once, not every frame.
  const anchor = `            shelf.phase[i] = Random.nextFloat() * 3f
        }
    }`;
  const add = `            shelf.phase[i] = Random.nextFloat() * 3f
        }
        // 0.2.69: arrange the 3rd/4th companions once; later drags stay where dropped.
        if (n >= 3) {
            val a = shown[0]; val b = shown[2]
            shelf.x[b] = shelf.x[a]
            shelf.air[b] = visualHeightPx
            shelf.stack[b] = a
        }
        if (n >= 4) {
            val a = shown[1]; val b = shown[3]
            shelf.x[b] = shelf.x[a]
            shelf.air[b] = visualHeightPx
            shelf.stack[b] = a
        }
    }`;
  if (p.includes('// 0.2.69: arrange the 3rd')) {
    write(pf, p);
  } else if (p.includes(anchor)) {
    p = p.replace(anchor, add);
    write(pf, p);
    console.log('fixed dock and one-time arrangement');
  } else {
    write(pf, p);
    console.log('WARN arrange anchor not found');
  }
}

// 0.2.73: keep the new app icon across builds (0.2.65 changed it only once).
const icon = 'app_icon.b64';
if (fs.existsSync(icon)) {
  const dir = 'app/src/main/res/drawable-nodpi';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/app_icon.png', Buffer.from(fs.readFileSync(icon, 'utf8').trim(), 'base64'));
  const mf = 'app/src/main/AndroidManifest.xml';
  if (fs.existsSync(mf)) {
    let m = read(mf);
    m = m.replace(/android:icon="@mipmap\/ic_launcher"/g, 'android:icon="@drawable/app_icon"')
         .replace(/android:roundIcon="@mipmap\/ic_launcher"/g, 'android:roundIcon="@drawable/app_icon"');
    write(mf, m);
    console.log('app icon manifest=', m.includes('@drawable/app_icon'));
  }
}
console.log('0.2.73 append done');
