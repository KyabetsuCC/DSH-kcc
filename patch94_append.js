const fs = require('fs');
const P = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
const S = 'app/src/main/java/io/github/jackwener/dsh/feature/settings/SettingsScreen.kt';

if (fs.existsSync(S)) {
  let s = fs.readFileSync(S, 'utf8');
  const a = s.indexOf('        val petScaleIndex');
  const b = a >= 0 ? s.indexOf('        SettingsRow(stringResource(R.string.set_cost_currency', a) : -1;
  if (a >= 0 && b > a) {
    s = s.slice(0, a) + s.slice(b);
    console.log('removed size row');
  }
  const fox = s.indexOf('Text("Fox"');
  if (fox >= 0) {
    const line = s.lastIndexOf('\n', fox);
    const end = s.indexOf('val cactusOn', fox);
    if (end > fox) {
      s = s.slice(0, line) + '\n                    ' + s.slice(end);
      console.log('removed Fox chip');
    }
  }
  fs.writeFileSync(S, s);
}

let p = fs.readFileSync(P, 'utf8');
// No size presets any more: always render at the original size.
p = p.replace(/val petScale = [^\n]+/, 'val petScale = 1f');
p = p.replace(/val petHeight = PET_HEIGHT \* [^\n]+/, 'val petHeight = PET_HEIGHT');
p = p.replace(/\.graphicsLayer \{ scaleX = [^\n]*petScale[^\n]*\}/g, '');

// Give jumps their own fixed headroom above the dock. The dock is bottom-anchored,
// so this grows the stage upwards and never moves the composer.
p = p.replace('val bandPx = petHeightPx + pilePx',
  'val jumpRoomPx = petHeightPx * 1.25f\n    val bandPx = petHeightPx + jumpRoomPx + pilePx');

// Per-pet jump cooldown.
p = p.replace('val speed = FloatArray(4)',
    // 0.2.94: jump cooldown lives in the stage, not the shelf.
  'val speed = FloatArray(4)\n    val jumpCd = FloatArray(4)');
    // 0.2.94: jump cooldown lives in the stage, not the shelf.
p = p.replace('val pairCd = remember(mask) { FloatArray(4) }',
  'val pairCd = remember(mask) { FloatArray(4) }\n    val jumpCd = remember(mask) { FloatArray(4) { 2f + Random.nextFloat() * 6f } }');

// Replace the old "teleport up and fall" hop with a real upward launch + gravity.
p = p.replace(/if \(Random\.nextFloat\(\) < 0\.18f\) \{\n\s*shelf\.air\[i\] = petHeightPx \* \(0\.55f \+ Random\.nextFloat\(\) \* 0\.45f\)\n\s*shelf\.vy\[i\] = 0f\n\s*\}/,
  'if (Random.nextFloat() < 0.35f) {\n                    shelf.vy[i] = -with(density) { (300f + Random.nextFloat() * 80f).dp.toPx() }\n                    shelf.air[i] = 0.5f\n                }');

// Autonomous jump timer, independent of the mood plan.
const marker = 'if (PetGrip.species == i) {\n                        shelf.pose[i] = POSE_DANGLE';
p = p.replace(marker,
  'if (PetGrip.species != i) {\n                        jumpCd[i] -= dt\n                        if (jumpCd[i] <= 0f && shelf.air[i] <= 0.5f) {\n                            jumpCd[i] = 4f + Random.nextFloat() * 8f\n                            shelf.vy[i] = -with(density) { (300f + Random.nextFloat() * 80f).dp.toPx() }\n                            shelf.air[i] = 0.5f\n                        }\n                    }\n                    ' + marker);

// Landing: squash, then a damped bounce instead of a dead stop.
p = p.replace('if (shelf.air[i] <= floor) {\n                                shelf.air[i] = floor\n                                if (shelf.vy[i] > gravity * 0.10f) shelf.squash[i] = 1f\n                                shelf.vy[i] = 0f\n                                shelf.x[i] = settleFor(shelf.x[i])\n                            }',
  'if (shelf.air[i] <= floor) {\n                                shelf.air[i] = floor\n                                if (shelf.vy[i] > with(density) { 40.dp.toPx() }) {\n                                    shelf.squash[i] = 1f\n                                    shelf.vy[i] = -shelf.vy[i] * 0.34f\n                                    shelf.air[i] = floor + 0.5f\n                                } else {\n                                    shelf.vy[i] = 0f\n                                }\n                                shelf.x[i] = settleFor(shelf.x[i])\n                            }');

fs.writeFileSync(P, p);
console.log('0.2.94 applied: no size, real jump, damped bounce');
