const fs = require('fs');
const path = require('path');
const root = process.cwd();
function edit(rel, fn) {
  const p = path.join(root, rel);
  let s = fs.readFileSync(p, 'utf8');
  const before = s;
  s = fn(s);
  if (s === before) throw new Error('no change: ' + rel);
  fs.writeFileSync(p, s);
  console.log('patched ' + rel);
}

edit('app/src/main/java/io/github/jackwener/dsh/core/engine/EngineManager.kt', s => {
  const anchor = '    fun keepAlive(restored: Boolean = false) {';
  if (!s.includes(anchor)) throw new Error('keepAlive anchor missing');
  return s.replace(anchor, `    /** UI warm start: entering the app starts the engine even when 引擎常驻 is off. */\n    fun warmStart() {\n        scope.launch {\n            if (_state.value != EngineState.Stopped || restarts.open) return@launch\n            runCatching { control() }.onFailure { Log.w(TAG, "warm start failed", it) }\n        }\n    }\n\n` + anchor);
});

edit('app/src/main/java/io/github/jackwener/dsh/core/session/SessionStore.kt', s => {
  const anchor = '    /** Stops every run (the SDK has no per-session cancel, so this stops the engine process). */\n    suspend fun stop() = stopEngine()';
  if (!s.includes(anchor)) throw new Error('stop anchor missing');
  const repl = `    /** UI entry: start the engine before the first prompt. */\n    fun warmEngine() { engine.warmStart() }\n\n    /** Stops one session (engine stays up) or, with null, every run (restart/doctor path). */\n    suspend fun stop(sessionId: String? = null) {\n        if (sessionId == null) { stopEngine(); return }\n        val live = flowOf(sessionId).value\n        if (!live.running) return\n        val sdk = engine.sdkIfReady()\n        if (sdk == null) { endStopped(sessionId); return }\n        runCatching {\n            withTimeout(10_000) { sdk.request("session/cancel", buildJsonObject { put("sessionId", sessionId) }) }\n        }.onFailure { e ->\n            android.util.Log.w(TAG, "session cancel failed", e)\n            endStopped(sessionId)\n        }\n    }\n\n    /** Local cleanup only; the engine is untouched. */\n    private suspend fun endStopped(sessionId: String) {\n        dao.setRunning(sessionId, false)\n        autoContinued.remove(sessionId)\n        appendLocal(sessionId, "app/stopped", JsonObject(emptyMap()))\n        mutate(sessionId) { it.idle() }\n    }`;
  return s.replace(anchor, repl);
});

edit('app/src/main/java/io/github/jackwener/dsh/core/session/SessionStore.kt', s => {
  if (s.includes('import kotlinx.coroutines.withTimeout')) return s;
  return s.replace('import kotlinx.coroutines.withContext', 'import kotlinx.coroutines.withContext\nimport kotlinx.coroutines.withTimeout');
});

edit('app/src/main/java/io/github/jackwener/dsh/feature/conversation/ConversationViewModel.kt', s => {
  const anchor = '        store.setViewing(this, id)';
  if (!s.includes(anchor)) throw new Error('init anchor missing');
  s = s.replace(anchor, '        store.warmEngine()\n' + anchor);
  const stopAnchor = '    fun stop() = viewModelScope.launch { store.stop() }';
  if (!s.includes(stopAnchor)) throw new Error('stop call missing');
  return s.replace(stopAnchor, '    fun stop() = viewModelScope.launch { store.stop(sessionId.value) }');
});

edit('app/src/main/java/io/github/jackwener/dsh/feature/conversation/HomeScreen.kt', s => {
  if (s.includes('drawerScrimOverlay')) return s;
  const anchor = '        scrimColor = c.scrim,';
  if (!s.includes(anchor)) throw new Error('scrim anchor missing');
  s = s.replace(anchor, '        scrimColor = Color.Transparent,');
  const content = `    ) {\n        ConversationPane(vm, onMenu = { scope.launch { drawer.open() } }, onSettings = onSettings, onAutomation = onAutomation)\n    }`;
  if (!s.includes(content)) throw new Error('content anchor missing');
  s = s.replace(content, `    ) {\n        Box(Modifier.fillMaxSize()) {\n            ConversationPane(vm, onMenu = { scope.launch { drawer.open() } }, onSettings = onSettings, onAutomation = onAutomation)\n            if (drawer.currentValue == DrawerValue.Open || drawer.targetValue == DrawerValue.Open) {\n                Box(Modifier.fillMaxSize().background(c.scrim).clickable { scope.launch { drawer.close() } })\n            }\n        }\n    }`);
  if (!s.includes('import androidx.compose.foundation.clickable')) {
    s = s.replace('import androidx.compose.foundation.background', 'import androidx.compose.foundation.background\nimport androidx.compose.foundation.clickable');
  }
  if (!s.includes('import androidx.compose.ui.graphics.Color')) {
    s = s.replace('import androidx.compose.ui.Modifier', 'import androidx.compose.ui.Modifier\nimport androidx.compose.ui.graphics.Color');
  }
  return s;
});
console.log('0.3.01 patches applied');
