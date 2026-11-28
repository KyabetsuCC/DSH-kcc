// patch_fix90: avatar-right — the pair (bubble + avatar) hugs the right edge again.
// patch_fix89 gave the bubble column weight(1f, fill = false), which made the row start at
// the left margin, so every user message jumped to the left. A leading weighted spacer keeps
// the bubble at its own width and pushes the whole group to the right.
const fs = require('fs');
const root = process.argv[2] || '.';
const MARK = 'avatar-right';

function edit(rel, fn) {
  const p = root + '/' + rel;
  let src = fs.readFileSync(p, 'utf8');
  const out = fn(src);
  if (out === src) { console.log('SKIP ' + rel); return; }
  fs.writeFileSync(p, out);
  console.log('OK ' + rel);
}
function need(src, s, what) {
  if (!src.includes(s)) { console.log('ANCHOR0 ' + what); return false; }
  return true;
}

const STREAM = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
edit(STREAM, (src) => {
  if (src.includes(MARK)) return src;
  const old = [
    '        // avatar-beside: beside the bubble, nudged up. The row fills the width and the bubble',
    '        // takes what is left, so the avatar can never hang off the right edge.',
    '        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(8.dp)) {',
    '            Column(Modifier.weight(1f, fill = false), horizontalAlignment = Alignment.End) {',
  ].join('\n');
  if (!need(src, old, 'avatar row')) return src;
  src = src.replace(old, [
    '        // avatar-right: a weighted spacer leads, so the bubble keeps its own width and the',
    '        // bubble + avatar pair sits against the right edge instead of the left margin.',
    '        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {',
    '            Spacer(Modifier.weight(1f))',
    '            Column(horizontalAlignment = Alignment.End) {',
  ].join('\n'));
  const oldTail = [
    '            }',
    '            if (showAvatar) UserAvatar(ownPic ?: avatar)',
    '        }',
  ].join('\n');
  if (!need(src, oldTail, 'avatar tail')) return src;
  src = src.replace(oldTail, [
    '            }',
    '            if (showAvatar) {',
    '                Spacer(Modifier.width(8.dp))',
    '                UserAvatar(ownPic ?: avatar)',
    '            }',
    '        }',
  ].join('\n'));
  src = src.replace(
    '    Box(Modifier.offset(y = (-4).dp).size(24.dp).clip(CircleShape).background(c.bgLayer2), contentAlignment = Alignment.Center) {',
    '    Box(Modifier.padding(top = 2.dp).size(24.dp).clip(CircleShape).background(c.bgLayer2), contentAlignment = Alignment.Center) {');
  return src;
});
console.log('done');

;(function () {
const fs = require('fs');
const root = process.argv[2] || '.';
const MARK = 'queue-bubble';

function edit(rel, fn) {
  const p = root + '/' + rel;
  let src = fs.readFileSync(p, 'utf8');
  const out = fn(src);
  if (out === src) { console.log('SKIP ' + rel); return; }
  fs.writeFileSync(p, out);
  console.log('OK ' + rel);
}
function need(src, s, what) {
  if (!src.includes(s)) { console.log('ANCHOR0 ' + what); return false; }
  return true;
}

const STREAM = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt';
edit(STREAM, (src) => {
  if (src.includes(MARK)) return src;

  const sig = '    onContinue: () -> Unit = {},\n    compact: Boolean = false,';
  if (!need(src, sig, 'chatstream signature')) return src;
  src = src.replace(sig, '    onContinue: () -> Unit = {},\n    onDropQueued: (String) -> Unit = {},\n    compact: Boolean = false,');

  const impFrom = 'import io.github.jackwener.dsh.core.session.EndReason';
  if (!need(src, impFrom, 'queued import')) return src;
  src = src.replace(impFrom, impFrom + '\nimport io.github.jackwener.dsh.core.session.QueuedMessage');

  const lastIndex = '    val lastIndex = conv.turns.size + live.steers.size';
  if (!need(src, lastIndex, 'lastIndex')) return src;
  src = src.replace(lastIndex, '    val lastIndex = conv.turns.size + live.steers.size + live.queue.size');

  const steers = [
    '            // Sent into the running turn, not logged yet: the logged user/message takes its place.',
    '            items(live.steers, key = { "steer/${it.id}" }) { PendingSteer(it) }',
  ].join('\n');
  if (!need(src, steers, 'steer items')) return src;
  src = src.replace(steers, [
    steers,
    '            // queue-bubble: waiting for the running turn to end is a bubble too, so a queued',
    '            // message never looks unsent while the dock above the composer is out of sight.',
    '            items(live.queue, key = { "queue/${it.id}" }) { PendingQueued(it, onDropQueued) }',
  ].join('\n'));

  const steerFn = [
    '        Spacer(Modifier.height(6.dp))',
    '        Tag(stringResource(R.string.steer_pending), Tone.Neutral)',
    '    }',
    '}',
  ].join('\n');
  if (!need(src, steerFn, 'pending steer tail')) return src;
  src = src.replace(steerFn, [
    steerFn,
    '',
    '/** queue-bubble: a message waiting for the running turn: the same dimmed bubble, with a drop tag. */',
    '@Composable',
    'private fun PendingQueued(m: QueuedMessage, onDrop: (String) -> Unit) {',
    '    val c = Dsh.colors',
    '    val maxW = (LocalConfiguration.current.screenWidthDp * 0.82f).dp',
    '    Column(Modifier.fillMaxWidth().padding(bottom = 12.dp).alpha(0.6f), horizontalAlignment = Alignment.End) {',
    '        if (m.text.isNotBlank()) Text(m.text, Modifier.widthIn(max = maxW).clip(Radius.xl).background(c.bubble).padding(horizontal = 16.dp, vertical = 10.dp),',
    '            style = DshType.s14, color = c.labelPrimary)',
    '        Spacer(Modifier.height(6.dp))',
    '        Row(Modifier.pressable({ onDrop(m.id) }, Radius.sm), verticalAlignment = Alignment.CenterVertically) {',
    '            Tag(stringResource(R.string.queue_waiting), Tone.Neutral)',
    '            Spacer(Modifier.width(8.dp))',
    '            Text(stringResource(R.string.queue_drop), style = DshType.xxs12, color = c.labelTertiary)',
    '        }',
    '    }',
    '}',
  ].join('\n'));
  return src;
});

const HOME = 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/HomeScreen.kt';
edit(HOME, (src) => {
  // queue-bubble: the marker lives in the callback name here, not in a comment.
  if (src.includes('onDropQueued')) return src;
  const old = 'onContinue = { vm.continueTask() }, onOpenSettings = { onSettings(it) }, modifier = Modifier.fillMaxSize())';
  if (!need(src, old, 'chatstream call')) return src;
  return src.replace(old, 'onContinue = { vm.continueTask() }, onOpenSettings = { onSettings(it) }, onDropQueued = { vm.removeQueued(it) }, modifier = Modifier.fillMaxSize())');
});

for (const [file, waiting, drop] of [
  ['app/src/main/res/values/strings.xml', '排队中 · 点这里撤回', '撤回'],
  ['app/src/main/res/values-en/strings.xml', 'Queued · tap to drop', 'Drop'],
]) {
  edit(file, (src) => {
    if (src.includes('name="queue_waiting"')) return src;
    const at = src.lastIndexOf('</resources>');
    if (at < 0) { console.log('ANCHOR0 ' + file); return src; }
    const add = '    <!-- queue-bubble: a queued message is a bubble in the stream now. -->\n'
      + '    <string name="queue_waiting">' + waiting + '</string>\n'
      + '    <string name="queue_drop">' + drop + '</string>\n';
    return src.slice(0, at) + add + src.slice(at);
  });
}

})();
