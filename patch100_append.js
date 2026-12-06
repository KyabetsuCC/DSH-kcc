// 0.3.00: stable, direct pet dragging; no auto-stacking on heads.
const fs = require('fs');
const P = 'pets.kt';
let p = fs.readFileSync(P, 'utf8');
function rep(a, b, tag) {
  if (p.includes(a)) { p = p.replace(a, b); console.log('ok ' + tag); }
  else console.log('MISS ' + tag);
}
// 1) bigger touch slop, so taps do not turn into drags
rep('val claim = 3.dp.toPx()', 'val claim = 8.dp.toPx()', 'claim');
// 2) wider horizontal hit area
rep(
  'if (down.position.x < shelf.x[i] || down.position.x > shelf.x[i] + petWidthPx) return@forEach',
  'val padX = 6.dp.toPx()\n                            if (down.position.x < shelf.x[i] - padX || down.position.x > shelf.x[i] + petWidthPx + padX) return@forEach',
  'hit-x');
// 3) hit height a little more forgiving
rep('if (bestDist > (petHeightPx + headPx) * 0.62f) grabbed = -1',
    'if (bestDist > (petHeightPx + headPx) * 0.72f) grabbed = -1', 'hit-y');
// 4) begin a drag on any direction, not only sideways
rep(
  'if (!dragging && (change.position.x - down.position.x).absoluteValue > claim) {',
  'val dx = change.position.x - down.position.x\n                            val dy = change.position.y - down.position.y\n                            if (!dragging && dx * dx + dy * dy > claim * claim) {',
  'drag-any-dir');
// 5) lift the pet a little, then let the finger move it vertically
rep(
  'shelf.jiggle[who] = 0.30f\n                                shelf.vy[who] = 0f\n                                shelf.goal[who] = Float.NaN',
  'shelf.jiggle[who] = 0.30f\n                                shelf.vy[who] = 0f\n                                shelf.goal[who] = Float.NaN\n                                shelf.air[who] = (shelf.air[who] + petHeightPx * 0.12f).coerceAtMost(liftPx)',
  'grab-lift');
rep(
  'shelf.x[who] = (shelf.x[who] + (change.position.x - last.x)).coerceIn(0f, roomPx)',
  'shelf.x[who] = (shelf.x[who] + (change.position.x - last.x)).coerceIn(0f, roomPx)\n                                shelf.air[who] = (shelf.air[who] + (last.y - change.position.y)).coerceIn(0f, liftPx * 1.2f)',
  'drag-y');
// 6) held branch must not pin the pet back to the lift height every frame
rep(
  'if (PetGrip.species == i) {\n                        shelf.air[i] = liftPx\n                        shelf.vy[i] = 0f\n                    }',
  'if (PetGrip.species == i) {\n                        shelf.vy[i] = 0f\n                    }',
  'held-air');
// 7) no automatic sticking to another pet's head: floorFor always returns the composer.
const a = p.indexOf('fun floorFor(i: Int, cur: Float): Float {');
const b = p.indexOf('fun stackOf(i: Int) {');
if (a >= 0 && b > a) {
  p = p.slice(0, a) + 'fun floorFor(i: Int, cur: Float): Float {\n        shelf.stack[i] = -1\n        return 0f\n    }\n\n    ' + p.slice(b);
  console.log('ok floorFor-off');
}
const c = p.indexOf('fun stackOf(i: Int) {');
if (c >= 0) {
  const d = p.indexOf('\n    }', p.indexOf('shown.forEach', c));
  if (d > c) {
    p = p.slice(0, c) + 'fun stackOf(i: Int) {\n        shelf.stack[i] = -1\n    }' + p.slice(d + 6);
    console.log('ok stackOf-off');
  }
}
fs.writeFileSync(P, p);
