const fs = require('fs');
const F = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt';
let p = fs.readFileSync(F, 'utf8');

// 1) per-stroll speed, 5..29 dp/s like the standalone Pets app
p = p.replace('val vy = FloatArray(4)', 'val vy = FloatArray(4)\n    val speed = FloatArray(4)');
p = p.replace('shelf.left[i] = 12f\n            }\n            roll < if (work) 0.78f else 0.91f',
  'shelf.speed[i] = with(density) { (5f + Random.nextFloat() * 24f).dp.toPx() }\n                // An occasional happy hop: leave the ground, then let gravity bring it down.\n                if (Random.nextFloat() < 0.18f) {\n                    shelf.air[i] = petHeightPx * (0.55f + Random.nextFloat() * 0.45f)\n                    shelf.vy[i] = 0f\n                }\n                shelf.left[i] = 12f\n            }\n            roll < if (work) 0.78f else 0.91f');

// use the per-stroll speed
p = p.replace('val step = walkPx * dt', 'val step = (if (shelf.speed[i] > 0f) shelf.speed[i] else walkPx) * dt');

// 2) vertical drag: follow the finger, keep the body under it; release drops with gravity
p = p.replace('shelf.jiggle[who] = 0.30f\n                                shelf.vy[who] = 0f\n                                shelf.goal[who] = Float.NaN',
  'shelf.jiggle[who] = 0.30f\n                                shelf.vy[who] = 0f\n                                shelf.air[who] = liftPx\n                                shelf.goal[who] = Float.NaN');
p = p.replace('shelf.x[who] = (shelf.x[who] + (change.position.x - last.x)).coerceIn(0f, roomPx)',
  'shelf.x[who] = (shelf.x[who] + (change.position.x - last.x)).coerceIn(0f, roomPx)\n                                shelf.air[who] = (shelf.air[who] + (last.y - change.position.y)).coerceIn(0f, liftPx * 2.2f)');

// 3) the frame loop must not snap the held pet back to a fixed height
p = p.replace('if (PetGrip.species == i) {\n                        shelf.air[i] = liftPx\n                        shelf.vy[i] = 0f\n                    } else {',
  'if (PetGrip.species == i) {\n                        shelf.air[i] = shelf.air[i].coerceIn(0f, liftPx * 2.2f)\n                        shelf.vy[i] = 0f\n                    } else {');

// 4) jumps must not push the composer up; only real stacks grow the dock band
p = p.replace('val pilePx = shown\n        .filter { it != PetGrip.species && shelf.air[it] > 0f && abs(shelf.vy[it]) < 1f }',
  'val pilePx = shown\n        .filter { it != PetGrip.species && shelf.stack[it] >= 0 }');

fs.writeFileSync(F, p);
console.log('0.2.91 applied');
