const fs = require('fs');
const P = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
const S = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';

if (fs.existsSync(S)) {
  let s = fs.readFileSync(S, 'utf8');
  // Remove the whole "Pet size" SettingsRow (and its petScaleIndex helper).
  let idx = s.indexOf('R.string.set_pets_size');
  if (idx >= 0) {
    let start = s.lastIndexOf('SettingsRow(', idx);
    const v = s.lastIndexOf('val petScaleIndex', idx);
    if (v >= 0 && v > start - 1500) start = s.lastIndexOf('\n', v);
    const end = s.indexOf('\n        }\n', idx);
    if (start >= 0 && end > idx) {
      s = s.slice(0, start) + s.slice(end + '\n        }\n'.length);
      console.log('removed size row');
    }
  }
  // Remove the Fox chip if the old build left it behind.
  const fox = s.indexOf('Text("Fox"');
  if (fox >= 0) {
    const line = s.lastIndexOf('\n', fox);
    const end = s.indexOf('val cactusOn', fox);
    if (end > fox) {
      s = s.slice(0, line) + '\n                    ' + s.slice(end);
      console.log('removed Fox chip');
    }
  }

  // Remove the inline S/M/L/Max chips in the Companions row (they are not a SettingsRow).
  let ps = s.indexOf('val petSizes =');
  if (ps >= 0) {
    const st = s.lastIndexOf('\n', ps);
    const fe = s.indexOf('petSizes.forEach', ps);
    const en = s.indexOf('\n                    }', fe);
    if (st >= 0 && fe > ps && en > fe) {
      s = s.slice(0, st) + s.slice(en + '\n                    }'.length);
      console.log('removed inline size chips');
    }
  }

  fs.writeFileSync(S, s);
}

let p = fs.readFileSync(P, 'utf8');
if (!p.includes('import kotlin.math.sqrt')) {
  p = p.replace('import kotlin.math.sin', 'import kotlin.math.sin\nimport kotlin.math.sqrt');
}
// No size presets any more: always the original size.
p = p.replace(/val petScale = [^\n]+/, 'val petScale = 1f');
p = p.replace(/val petHeight = PET_HEIGHT \* [^\n]+/, 'val petHeight = PET_HEIGHT');
p = p.replace(/\.graphicsLayer \{ scaleX = [^\n]*petScale[^\n]*\}/g, '');

// Fixed headroom above the dock for jumps; bottom-anchored, composer never moves.
p = p.replace('val bandPx = petHeightPx + pilePx',
  'val jumpRoomPx = petHeightPx * 1.25f\n    val bandPx = petHeightPx + jumpRoomPx + pilePx');

// Remove the old random "teleport up" hop from the mood plan.
p = p.replace(/if \(Random\.nextFloat\(\) < 0\.18f\) \{[\s\S]*?\n\s*\}/, '');

// Jump timer: one calm hop at a time, never in quick succession.
p = p.replace('val pairCd = remember(mask) { FloatArray(4) }',
  'val pairCd = remember(mask) { FloatArray(4) }\n    val jumpCd = remember(mask) { FloatArray(4) { 10f + Random.nextFloat() * 14f } }\n    val jumpGate = remember(mask) { FloatArray(1) { 4f } }');
p = p.replace('last = now\n                shown.forEach { i ->',
  'last = now\n                jumpGate[0] = (jumpGate[0] - dt).coerceAtLeast(0f)\n                shown.forEach { i ->');

const marker = 'if (PetGrip.species == i) {\n                        shelf.pose[i] = POSE_DANGLE';
const jump = [
  'if (PetGrip.species != i) {',
  '                        jumpCd[i] -= dt',
  '                        if (jumpCd[i] <= 0f && jumpGate[0] <= 0f && shelf.air[i] <= 0.5f) {',
  '                            jumpCd[i] = 22f + Random.nextFloat() * 22f',
  '                            jumpGate[0] = 7f + Random.nextFloat() * 5f',
  '                            // Mostly a tiny in-place hop; sometimes a low/high or near/far one.',
  '                            val high = Random.nextFloat() < 0.22f',
  '                            val jumpDp = if (high) 16f + Random.nextFloat() * 8f else 4f + Random.nextFloat() * 7f',
  '                            val jumpPx = with(density) { jumpDp.dp.toPx() }',
  '                            shelf.vy[i] = -sqrt(2f * gravity * jumpPx)',
  '                            shelf.air[i] = 0.5f',
  '                            val roll = Random.nextFloat()',
  '                            if (roll < 0.32f) {',
  '                                val far = roll > 0.24f',
  '                                val dist = petWidthPx * (if (far) 1.1f + Random.nextFloat() * 1.2f else 0.3f + Random.nextFloat() * 0.7f)',
  '                                val dir = if (Random.nextFloat() < 0.5f) -1f else 1f',
  '                                shelf.goal[i] = settleFor(shelf.x[i] + dir * dist)',
  '                            }',
  '                        }',
  '                    }',
  '                    '
].join('\n') + marker;
p = p.replace(marker, jump);

// Landing: squash + one damped bounce, then settle.
p = p.replace('if (shelf.air[i] <= floor) {\n                                shelf.air[i] = floor\n                                if (shelf.vy[i] > gravity * 0.10f) shelf.squash[i] = 1f\n                                shelf.vy[i] = 0f\n                                shelf.x[i] = settleFor(shelf.x[i])\n                            }',
  'if (shelf.air[i] <= floor) {\n                                shelf.air[i] = floor\n                                if (shelf.vy[i] > with(density) { 40.dp.toPx() }) {\n                                    shelf.squash[i] = 1f\n                                    shelf.vy[i] = -shelf.vy[i] * 0.34f\n                                    shelf.air[i] = floor + 0.5f\n                                } else {\n                                    shelf.vy[i] = 0f\n                                }\n                                shelf.x[i] = settleFor(shelf.x[i])\n                            }');

fs.writeFileSync(P, p);
console.log('0.2.98 applied: no size UI, calm variable jumps, bounce');
