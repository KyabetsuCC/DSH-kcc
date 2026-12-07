#!/usr/bin/env node
// perf309: TurnView must receive only stable primitives, not the whole live state,
// otherwise every live tick recomposes every visible turn (and its markdown).
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'app/src/main/java/io/github/jackwener/dsh/feature/conversation/Stream.kt');
let s = fs.readFileSync(file, 'utf8');
const MARK = 'perf309-stable-live-params';
if (s.includes(MARK)) { console.log(MARK + ' already applied'); process.exit(0); }
console.error('::error::perf309 calls=' + s.split('\n').filter(l => l.includes('TurnView(')).join(' || ').slice(0,700));
const callOld = 'TurnView(turn, isLast, live, details, onInspect, onRetry, onOpenSettings, onContinue, compact)';
const callNew = 'TurnView(turn, isLast, live.running, live.sessionId, details, onInspect, onRetry, onOpenSettings, onContinue, compact)';
if (!s.includes(callOld)) throw new Error('perf309: TurnView call not found');
s = s.replace(callOld, callNew);
const sigOld = 'private fun TurnView(\n    turn: Turn, isLast: Boolean, live: SessionLive, details: WorkDetails,';
const sigNew = 'private fun TurnView(\n    turn: Turn, isLast: Boolean, liveRunning: Boolean, sessionId: String, details: WorkDetails,';
if (!s.includes(sigOld)) throw new Error('perf309: TurnView signature not found');
s = s.replace(sigOld, sigNew);
const reps = [
  ['ProcessBlocks(turn.key, process, running, live.sessionId, onInspect)', 'ProcessBlocks(turn.key, process, running, sessionId, onInspect)'],
  ['canContinue = isLast && !live.running', 'canContinue = isLast && !liveRunning'],
  ['retryable = isLast && !live.running', 'retryable = isLast && !liveRunning'],
];
for (const [a,b] of reps) {
  if (!s.includes(a)) throw new Error('perf309: missing ' + a);
  s = s.split(a).join(b);
}
s = s.replace('@Composable\nprivate fun TurnView(', '// ' + MARK + '\n@Composable\nprivate fun TurnView(');
fs.writeFileSync(file, s);
console.log('perf309 OK: stable TurnView params');