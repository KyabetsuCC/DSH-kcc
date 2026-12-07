#!/usr/bin/env node
// perf310: freeze the pet frame loop while the chat list is scrolling.
// The shelf is decoration behind the stream; pausing its frame clock during a fling
// removes a whole-tree invalidation from every scroll frame without changing layout.
const fs = require('fs');
const path = require('path');
const root = __dirname;
const stream = path.join(root, 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt');
const pets = path.join(root, 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Pets.kt');
const MARK = 'perf310-pet-calm-scroll';
let s = fs.readFileSync(stream, 'utf8');
if (s.includes(MARK)) { console.log(MARK + ' already applied'); process.exit(0); }
const anchor = '    val atBottom by remember { derivedStateOf { !listState.canScrollForward } }';
if (!s.includes(anchor)) throw new Error('perf310: ChatStream atBottom anchor missing');
s = s.replace(anchor, anchor + '\n    // ' + MARK + '\n    LaunchedEffect(listState.isScrollInProgress) { PetCalm.scrolling = listState.isScrollInProgress }');
fs.writeFileSync(stream, s);
let p = fs.readFileSync(pets, 'utf8');
if (!p.includes('object PetCalm')) {
  p += '\n\n/** perf310: set while the chat list is flinging, so the pet shelf stops requesting frames. */\nobject PetCalm { @Volatile var scrolling = false }\n';
}
const loopOld = '        while (true) {\n            withFrameNanos { now ->';
const loopNew = '        while (true) {\n            if (PetCalm.scrolling) {\n                kotlinx.coroutines.delay(16)\n                last = 0L\n                continue\n            }\n            withFrameNanos { now ->';
if (!p.includes(loopOld)) throw new Error('perf310: pet frame loop anchor missing');
p = p.replace(loopOld, loopNew);
fs.writeFileSync(pets, p);
console.log('perf310 OK: pet loop pauses while scrolling');