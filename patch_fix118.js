/* patch_fix118: the skill switch did not stay where you put it.
   The engine's skill catalog trails the directory move by a moment, so the immediate reload
   right after `setEnabled` read the old value and the switch snapped back on.
   Keep the just-made choice until the engine reports it, then drop the override. */
const fs = require('fs');

function edit(file, marker, fn) {
  if (!fs.existsSync(file)) { console.log('MISSING  ' + file); return false; }
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(marker)) { console.log('SKIP     ' + file); return true; }
  const n = fn(s);
  if (n === null || n === undefined) { console.log('ANCHOR0  ' + file); return false; }
  if (n === s) { console.log('NOCHANGE ' + file); return false; }
  fs.writeFileSync(file, n);
  console.log('OK       ' + file);
  return true;
}

const state = 'app/src/main/java/io/github/jackwener/dsh/feature/extensions/ExtensionsState.kt';
let problems = 0;

if (!edit(state, '// skill-switch:', s => {
  const loadAnchor = `    fun load() = scope.launch {
        try { _skills.value = client.skills().skills; _error.value = null } catch (e: ExtException) { _error.value = e.error }
    }`;
  if (!s.includes(loadAnchor)) { console.log('ANCHOR0 load()'); return null; }
  s = s.replace(loadAnchor, `    /** // skill-switch: choices not yet reflected by the engine, so a reload cannot undo them. */
    private val _pendingSwitch = MutableStateFlow<Map<String, Boolean>>(emptyMap())

    fun load() = scope.launch {
        try {
            val list = client.skills().skills
            val pending = _pendingSwitch.value.toMutableMap()
            _skills.value = list.map { s ->
                val want = pending[s.name]
                when {
                    want == null -> s
                    // the engine caught up: the override is no longer needed.
                    s.enabled == want -> { pending.remove(s.name); s }
                    else -> s.copy(enabled = want)
                }
            }
            _pendingSwitch.value = pending
            _error.value = null
        } catch (e: ExtException) { _error.value = e.error }
    }`);
  return s;
})) problems += 1;

if (!edit(state, '// skill-switch-set:', s => {
  const anchor = `    fun setEnabled(name: String, on: Boolean) = scope.launch {
        // Optimistic: the directory watch makes it real within a moment.
        _skills.update { l -> l?.map { if (it.name == name) it.copy(enabled = on) else it } }
        try { client.skillSetEnabled(name, on) } catch (e: ExtException) { _error.value = e.error }
        load()
    }`;
  if (!s.includes(anchor)) { console.log('ANCHOR0 setEnabled()'); return null; }
  return s.replace(anchor, `    // skill-switch-set: hold the choice until the catalog agrees, then look once more.
    fun setEnabled(name: String, on: Boolean) = scope.launch {
        _pendingSwitch.update { it + (name to on) }
        _skills.update { l -> l?.map { if (it.name == name) it.copy(enabled = on) else it } }
        try { client.skillSetEnabled(name, on) } catch (e: ExtException) {
            _error.value = e.error
            _pendingSwitch.update { it - name }
        }
        load()
        // The catalog is rebuilt asynchronously; one late look catches the settled state.
        delay(900)
        load()
    }`);
})) problems += 1;

if (problems > 0) { console.log('patch_fix118: ' + problems + ' problem(s)'); process.exit(1); }
console.log('patch_fix118: done');
