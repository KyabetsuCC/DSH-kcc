/* patch_fix92: the floating ball page gets real sliders and a live preview.
 * ball-slider: four percentage dials (0-100 style bars) instead of four fixed levels, and the
 * preview now shows the bubble next to the ball so both look is set in one place.
 * Idempotent: every edit checks for its marker first and returns null (SKIP) when it is there.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';

const APP = root + '/app/src/main/java/io/github/jackwener/dsh/feature/settings/BallLook.kt';
const SRC = root + '/ball_look.kt';

const edit = (file, fn) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes('ball-slider')) { console.log('SKIP     ' + path.relative(root, file)); return; }
  const out = fn(src);
  if (out == null) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + path.relative(root, file));
};

const need = (src, s, what) => {
  if (!src.includes(s)) { console.log('  missing anchor: ' + what); return false; }
  return true;
};

const transform = (src) => {
  let s = src;

  // 1. imports: material3 Slider + runtime helpers, drop the now unused Segmented.
  const imp = 'import io.github.jackwener.dsh.core.designsystem.Segmented\n';
  if (!need(s, imp, 'import Segmented')) return null;
  s = s.replace(imp,
    'import androidx.compose.foundation.layout.Row\n' +
    'import androidx.compose.material3.Slider\n' +
    'import androidx.compose.material3.SliderDefaults\n' +
    'import androidx.compose.runtime.getValue\n' +
    'import androidx.compose.runtime.mutableFloatStateOf\n' +
    'import androidx.compose.runtime.remember\n' +
    'import androidx.compose.runtime.setValue\n' +
    'import androidx.compose.ui.unit.sp\n' +
    'import io.github.jackwener.dsh.core.designsystem.Radius\n');
  if (!s.includes('import kotlin.math.roundToInt')) {
    s = s.replace('import io.github.jackwener.dsh.core.designsystem.Dsh\n',
      'import io.github.jackwener.dsh.core.designsystem.Dsh\n' +
      'import kotlin.math.roundToInt\n');
  }

  // 2. the four rows become sliders with their own ranges.
  const rows =
    '                    LookRow(R.string.ball_size_setting, SIZES, s.ballSize) { vm.setBallLook(ballSize = it) }\n' +
    '                    LookRow(R.string.ball_alpha_setting, ALPHAS, s.ballAlpha) { vm.setBallLook(ballAlpha = it) }\n' +
    '                    LookRow(R.string.bubble_size_setting, SIZES, s.bubbleSize) { vm.setBallLook(bubbleSize = it) }\n' +
    '                    LookRow(R.string.bubble_alpha_setting, ALPHAS, s.bubbleAlpha) { vm.setBallLook(bubbleAlpha = it) }\n';
  if (!need(s, rows, 'four look rows')) return null;
  s = s.replace(rows,
    '                    // ball-slider: continuous dials, committed when the finger leaves the track.\n' +
    '                    LookRow(R.string.ball_size_setting, s.ballSize, 60f, 200f) { vm.setBallLook(ballSize = it) }\n' +
    '                    LookRow(R.string.ball_alpha_setting, s.ballAlpha, 10f, 100f) { vm.setBallLook(ballAlpha = it) }\n' +
    '                    LookRow(R.string.bubble_size_setting, s.bubbleSize, 60f, 200f) { vm.setBallLook(bubbleSize = it) }\n' +
    '                    LookRow(R.string.bubble_alpha_setting, s.bubbleAlpha, 10f, 100f) { vm.setBallLook(bubbleAlpha = it) }\n');

  // 3. the preview box shows ball and bubble together.
  const preview =
    '                Box(Modifier.fillMaxWidth().height(140.dp), contentAlignment = Alignment.Center) {\n' +
    '                    Box(\n' +
    '                        Modifier.size((48.dp) * (s.ballSize / 100f))\n' +
    '                            .alpha(s.ballAlpha / 100f)\n' +
    '                            .clip(CircleShape)\n' +
    '                            .background(c.business),\n' +
    '                    )\n' +
    '                }\n';
  if (!need(s, preview, 'preview box')) return null;
  s = s.replace(preview,
    '                Box(Modifier.fillMaxWidth().height(150.dp), contentAlignment = Alignment.Center) {\n' +
    '                    Row(verticalAlignment = Alignment.CenterVertically) {\n' +
    '                        Box(\n' +
    '                            Modifier.size((48.dp) * (s.ballSize / 100f))\n' +
    '                                .alpha(s.ballAlpha / 100f)\n' +
    '                                .clip(CircleShape)\n' +
    '                                .background(c.business),\n' +
    '                        )\n' +
    '                        Box(\n' +
    '                            Modifier.padding(start = 10.dp)\n' +
    '                                .clip(Radius.sm)\n' +
    '                                .background(c.bubble)\n' +
    '                                .padding(horizontal = 10.dp, vertical = 6.dp)\n' +
    '                                .alpha(s.bubbleAlpha / 100f),\n' +
    '                        ) {\n' +
    '                            Text(\n' +
    '                                stringResource(R.string.app_name),\n' +
    '                                style = DshType.xs13.copy(fontSize = (13f * s.bubbleSize / 100f).sp),\n' +
    '                                color = c.labelPrimary,\n' +
    '                            )\n' +
    '                        }\n' +
    '                    }\n' +
    '                }\n');

  // 4. the row itself: label + live percentage + slider.
  const oldRow =
    'private val SIZES = listOf(80, 100, 120, 140)\n' +
    'private val ALPHAS = listOf(40, 60, 80, 100)\n' +
    '\n' +
    '@Composable\n' +
    'private fun LookRow(title: Int, levels: List<Int>, current: Int, onPick: (Int) -> Unit) {\n' +
    '    val near = levels.indices.minByOrNull { kotlin.math.abs(levels[it] - current) } ?: 0\n' +
    '    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {\n' +
    '        Text(stringResource(title), style = DshType.s14, color = Dsh.colors.labelPrimary)\n' +
    '        Segmented(levels.map { "$it%" }, near, { onPick(levels[it]) }, compact = true)\n' +
    '    }\n' +
    '}\n';
  if (!need(s, oldRow, 'LookRow body')) return null;
  s = s.replace(oldRow,
    '@Composable\n' +
    'private fun LookRow(title: Int, current: Int, from: Float, to: Float, onPick: (Int) -> Unit) {\n' +
    '    val c = Dsh.colors\n' +
    '    var draft by remember(current) { mutableFloatStateOf(current.toFloat().coerceIn(from, to)) }\n' +
    '    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)) {\n' +
    '        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {\n' +
    '            Text(stringResource(title), style = DshType.s14, color = c.labelPrimary)\n' +
    '            Text("${draft.roundToInt()}%", style = DshType.xs13, color = c.labelSecondary)\n' +
    '        }\n' +
    '        Slider(\n' +
    '            value = draft,\n' +
    '            onValueChange = { draft = it },\n' +
    '            onValueChangeFinished = { onPick(draft.roundToInt()) },\n' +
    '            valueRange = from..to,\n' +
    '            colors = SliderDefaults.colors(\n' +
    '                thumbColor = c.business,\n' +
    '                activeTrackColor = c.business,\n' +
    '                inactiveTrackColor = c.bgLayer2,\n' +
    '            ),\n' +
    '            modifier = Modifier.fillMaxWidth().padding(top = 2.dp),\n' +
    '        )\n' +
    '    }\n' +
    '}\n');

  return s;
};

edit(APP, transform);
edit(SRC, transform);

let bad = 0;
