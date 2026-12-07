#!/usr/bin/env node
// 0.3.03b: use the incremental projection and keep todo-only changes visible.
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || '.';
function edit(rel, marker, fn) {
  const p = path.join(root, rel);
  const src = fs.readFileSync(p, 'utf8');
  if (src.includes(marker)) { console.log('SKIP ' + rel); return; }
  const out = fn(src);
  fs.writeFileSync(p, out);
  console.log('OK  ' + rel);
}
function must(s, a, what) { if (!s.includes(a)) throw new Error('ANCHOR ' + what); }

edit('app/src/main/java/io/github/jackwener/dsh/core/session/Projection.kt', 'perf303b-meta', src => {
  let a = '        private var dirtyFrom = Int.MAX_VALUE';
  must(src, a, 'dirtyFrom');
  src = src.replace(a, a + '\n        private var metaDirty = false');
  const todo = '                    todos = d.a("todos")?.mapNotNull { (it as? JsonObject)?.let { o -> TodoItem(o.s("content") ?: "", o.s("status") ?: "pending") } }';
  must(src, todo, 'todo');
  src = src.replace(todo, todo + '\n                    metaDirty = true');
  const fast = '            if (prev != null && dirtyFrom >= turns.size) return prev';
  must(src, fast, 'fast path');
  src = src.replace(fast, '            if (prev != null && !metaDirty && dirtyFrom >= turns.size) return prev');
  const prev = '            previous = c\n            dirtyFrom = turns.size';
  must(src, prev, 'previous');
  src = src.replace(prev, '            previous = c\n            dirtyFrom = turns.size\n            metaDirty = false');
  return src;
});

edit('app/src/main/java/io/github/jackwener/dsh/feature/conversation/ConversationViewModel.kt', 'perf303b-incremental', src => {
  const field = '    private val sessionId = MutableStateFlow(store.newSessionId())';
  must(src, field, 'sessionId');
  src = src.replace(field, field + '\n    // perf303b-incremental: one projection state per controller, rebuilt only from the changed tail.\n    private val projection = Projector.Incremental()');
  const map = '.map { Projector.conversation(it.events, it.running) }';
  must(src, map, 'map');
  src = src.replace(map, '.map { projection.project(it.sessionId, it.events, it.running) }');
  return src;
});
