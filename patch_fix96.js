/* patch_fix96: give the picture-backed UI its paper feel back.
 * bg-tint: one slider value drives every surface — the page keeps a floor of its own colour, cards
 * sit almost opaque on top of it, bubbles and the composer fully so. Without this the picture shows
 * through the chat page and the message bubbles, which reads as washed out instead of layered.
 * Idempotent: the Theme edit looks for its marker, the MainActivity edit for its own text.
 */
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
const D = root + '/app/src/main/java/io/github/jackwener/dsh';

const edit = (file, marker, fn) => {
  if (!fs.existsSync(file)) { console.log('SKIP     ' + path.relative(root, file) + ' (absent)'); return; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes(marker)) { console.log('SKIP     ' + path.relative(root, file)); return; }
  const out = fn(src);
  if (out == null) { console.log('ANCHOR0  ' + path.relative(root, file)); return; }
  fs.writeFileSync(file, out);
  console.log('OK       ' + path.relative(root, file));
};
const need = (src, s, what) => { if (!src.includes(s)) { console.log('  missing anchor: ' + what); return false; } return true; };

// ---- 1. every surface follows the one slider ---------------------------------------------------
edit(D + '/core/designsystem/Theme.kt', 'bg-tint', (src) => {
  const a = 'fun DshTranslucent(pageAlpha: Float, content: @Composable () -> Unit) {';
  const b = '    ) { content() }\n}';
  const i = src.indexOf(a);
  const j = src.indexOf(b, i);
  if (i < 0 || j < 0) { console.log('  missing anchor: DshTranslucent body'); return null; }
  const body =
    'fun DshTranslucent(picture: Float, content: @Composable () -> Unit) {\n' +
    '    // bg-tint: picture = how much of the photo shows (0f..1f). The page keeps a floor of its own\n' +
    '    // colour so text never sits on raw photo; cards and the sidebar sit almost opaque; bubbles and\n' +
    '    // the composer fully, which is what makes the screen read as layered paper instead of a wash.\n' +
    '    val c = LocalDshColors.current\n' +
    '    val o = picture.coerceIn(0f, 1f)\n' +
    '    val page = (1f - o * 0.85f).coerceIn(0f, 1f)\n' +
    '    val card = (page + 0.45f).coerceAtMost(1f)\n' +
    '    val solid = (page + 0.6f).coerceAtMost(1f)\n' +
    '    CompositionLocalProvider(\n' +
    '        LocalDshColors provides c.copy(\n' +
    '            bgBase = c.bgBase.copy(alpha = page),\n' +
    '            bgGrouped = c.bgGrouped.copy(alpha = page),\n' +
    '            bgLayer1 = c.bgLayer1.copy(alpha = card),\n' +
    '            bgLayer2 = c.bgLayer2.copy(alpha = card),\n' +
    '            bgLayer3 = c.bgLayer3.copy(alpha = card),\n' +
    '            bgModule = c.bgModule.copy(alpha = card),\n' +
    '            bgSkeleton = c.bgSkeleton.copy(alpha = card),\n' +
    '            sidebar = c.sidebar.copy(alpha = card),\n' +
    '            sidebarActive = c.sidebarActive.copy(alpha = solid),\n' +
    '            menuFill = c.menuFill.copy(alpha = card),\n' +
    '            inputMajor = c.inputMajor.copy(alpha = solid),\n' +
    '            selector = c.selector.copy(alpha = card),\n' +
    '            codeBlock = c.codeBlock.copy(alpha = card),\n' +
    '            codeBanner = c.codeBanner.copy(alpha = card),\n' +
    '            inlineCode = c.inlineCode.copy(alpha = card),\n' +
    '            bubble = c.bubble.copy(alpha = solid),\n' +
    '        ),\n' +
    b;
  return src.slice(0, i) + body + src.slice(j + b.length);
});

// ---- 2. hand it the slider value, not its inverse ----------------------------------------------
edit(D + '/MainActivity.kt', 'bg-tint:', (src) => {
  const a = '                    val pageAlpha = if (bgOn) (100 - io.github.jackwener.dsh.core.data.UiPrefs.bgOpacity) / 100f else 1f\n';
  if (!need(src, a, 'pageAlpha')) return null;
  const b = '                    // bg-tint: one slider drives every surface (see DshTranslucent).\n' +
    '                    val pageAlpha = if (bgOn) io.github.jackwener.dsh.core.data.UiPrefs.bgOpacity / 100f else 0f\n';
  return src.replace(a, b);
});
