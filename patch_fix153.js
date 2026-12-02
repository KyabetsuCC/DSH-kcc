// Subagent sessions in the left drawer (#43 follow-up): a drawer-level toggle switches the list
// between the conversation (its) own sessions and its subagent sessions, lit only while a subagent
// runs; subagent rows also carry the running light in the left slot.
//
// Applied to: Database.kt, SessionStore.kt, ConversationViewModel.kt, HomeScreen.kt,
//             SessionDrawer.kt, values/strings.xml, values-en/strings.xml
const fs = require('fs');
const path = require('path');
const ROOT = process.argv[2] ? process.argv[2] + '/' : 'app/src/main/';
let ok = 0, skip = 0, fail = 0;

function patch(rel, anchor, replacement, label, doneIncludes) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { console.log('MISSING', rel); fail++; return; }
  const s = fs.readFileSync(p, 'utf8');
  if (doneIncludes && s.includes(doneIncludes)) { console.log('SKIP  ', label); skip++; return; }
  if (!s.includes(anchor)) { console.log('ANCHOR MISS', label); fail++; return; }
  fs.writeFileSync(p, s.split(anchor).join(replacement));
  console.log('OK    ', label); ok++;
}

// 1. Database: observe every subagent row grouped by parent.
patch('java/io/github/jackwener/dsh/core/data/Database.kt',
  '    suspend fun children(id: String): List<SessionEntity>',
  '    suspend fun children(id: String): List<SessionEntity>\n' +
  '    @Query("SELECT * FROM sessions WHERE parentId IS NOT NULL ORDER BY updatedAt DESC")\n' +
  '    fun observeChildrenByParent(): Flow<List<SessionEntity>>',
  'database.observeChildrenByParent',
  'observeChildrenByParent');

// 2. SessionStore: the flow the drawer binds to.
patch('java/io/github/jackwener/dsh/core/session/SessionStore.kt',
  '    val conversations: Flow<List<SessionEntity>> = dao.observeTopLevel().map { rows -> rows.filter(SessionVisibility::listed) }',
  '    val conversations: Flow<List<SessionEntity>> = dao.observeTopLevel().map { rows -> rows.filter(SessionVisibility::listed) }\n' +
  '\n' +
  '    /** Subagent rows of every conversation, grouped by parent (the drawer (its) subagent list). */\n' +
  '    val childrenByParent: Flow<Map<String, List<SessionEntity>>> =\n' +
  '        dao.observeChildrenByParent().map { rows -> rows.groupBy { it.parentId ?: "" } }',
  'store.childrenByParent',
  'val childrenByParent: Flow<Map<String, List<SessionEntity>>>');

// 3. SessionStore: mark subagent rows running on start, clear on finish (the engine emits both).
patch('java/io/github/jackwener/dsh/core/session/SessionStore.kt',
  '            if (dao.get(child) == null) {\n' +
  '                val now = System.currentTimeMillis()\n' +
  '                dao.upsert(SessionEntity(child, "", now, now, ruleIdOfSession(parent), parentId = parent))\n' +
  '            }\n' +
  '            return\n' +
  '        }',
  '            if (dao.get(child) == null) {\n' +
  '                val now = System.currentTimeMillis()\n' +
  '                dao.upsert(SessionEntity(child, "", now, now, ruleIdOfSession(parent), parentId = parent, running = true))\n' +
  '            } else dao.setRunning(child, true)\n' +
  '            return\n' +
  '        }\n' +
  '        if (method == "subagent.finished") {\n' +
  '            params.s("childSessionId")?.let { dao.setRunning(it, false) }\n' +
  '            return\n' +
  '        }',
  'store.subagent.started/finished',
  'subagent.finished');

// 4. ConversationViewModel: the open conversation (its) subagents, newest first.
patch('java/io/github/jackwener/dsh/feature/conversation/ConversationViewModel.kt',
  '    val rowStatus: StateFlow<Map<String, RowStatus>> = store.status',
  '    val rowStatus: StateFlow<Map<String, RowStatus>> = store.status\n' +
  '\n' +
  '    /** Subagent sessions of the open conversation, newest first (the drawer (its) subagent list). */\n' +
  '    val subagents: StateFlow<List<SessionEntity>> = combine(currentId, store.childrenByParent) { id, byParent ->\n' +
  '        byParent[id] ?: emptyList()\n' +
  '    }.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())',
  'vm.subagents',
  'val subagents: StateFlow<List<SessionEntity>>');

// 5. HomeScreen: pass them down.
patch('java/io/github/jackwener/dsh/feature/conversation/HomeScreen.kt',
  '                SessionDrawer(\n                    sessions, status, currentId,',
  '                SessionDrawer(\n                    sessions, status, subagents, currentId,',
  'homescreen.SessionDrawer args',
  'sessions, status, subagents, currentId,');

// 6. HomeScreen: collect them.
patch('java/io/github/jackwener/dsh/feature/conversation/HomeScreen.kt',
  '    val sessions by vm.sessions.collectAsStateWithLifecycle()',
  '    val sessions by vm.sessions.collectAsStateWithLifecycle()\n    val subagents by vm.subagents.collectAsStateWithLifecycle()',
  'homescreen.subagents state',
  'val subagents by vm.subagents.collectAsStateWithLifecycle()');

// 7. SessionDrawer: the toggle's outline needs the foundation border modifier.
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  'import androidx.compose.foundation.background',
  'import androidx.compose.foundation.background\nimport androidx.compose.foundation.border',
  'drawer.border import',
  'import androidx.compose.foundation.border');

// 7. SessionDrawer: the subagents parameter.
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  '    sessions: List<SessionEntity>,\n    status: Map<String, RowStatus>,\n    currentId: String,',
  '    sessions: List<SessionEntity>,\n    status: Map<String, RowStatus>,\n' +
  '    /** The open conversation (its) subagent sessions (the drawer (its) subagent list). */\n' +
  '    subagents: List<SessionEntity>,\n    currentId: String,',
  'drawer.subagents param',
  'subagents: List<SessionEntity>,\n    currentId: String,');

// 8. SessionDrawer: subagent view state, auto-closes when nothing runs.
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  '    LaunchedEffect(Unit) { while (true) { delay(30_000); now = System.currentTimeMillis() } }',
  '    LaunchedEffect(Unit) { while (true) { delay(30_000); now = System.currentTimeMillis() } }\n' +
  '\n' +
  '    // 子代理视图: show the open conversation (its) subagents instead of its conversations. A subagent that is\n' +
  '    // running keeps the entry lit (and the list open); when the last one finishes the list closes itself.\n' +
  '    var subView by remember { mutableStateOf(false) }\n' +
  '    val subagentsOn = subagents.any { it.running || status[it.id] == RowStatus.Running }\n' +
  '    LaunchedEffect(subagentsOn, subView) { if (!subagentsOn && subView) subView = false }',
  'drawer.subView',
  'var subView by remember');

// 9. SessionDrawer: the list source follows the view.
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  '    val shown = sessions.filter {',
  '    val pool = if (subView) subagents else sessions\n' +
  '    val shown = pool.filter {',
  'drawer.pool',
  'val pool = if (subView) subagents else sessions');

// 10. SessionDrawer: header title + the toggle button (only acts while a subagent runs).
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  '            Text(stringResource(R.string.sessions), Modifier.weight(1f), style = DshType.xs13m, color = c.labelTertiary)',
  '            Text(if (subView) stringResource(R.string.subagent_sessions) else stringResource(R.string.sessions), Modifier.weight(1f), style = DshType.xs13m, color = c.labelTertiary)\n' +
  '            // Subagent list toggle: the box marks the subagent view, the breathing light marks a subagent\n' +
  '            // that is still running (the only state in which the toggle does anything).\n' +
  '            Box(Modifier.size(40.dp).clip(Radius.md)\n' +
  '                .background(if (subView) c.sidebarActive else androidx.compose.ui.graphics.Color.Transparent)\n' +
  '                .then(if (subView) Modifier.border(1.dp, c.business, Radius.md) else Modifier)\n' +
  '                .pressable({ if (subagentsOn) subView = !subView }, Radius.md), contentAlignment = Alignment.Center) {\n' +
  '                Row(verticalAlignment = Alignment.CenterVertically) {\n' +
  '                    DIcon(R.drawable.dsw_users_outline, size = 14.dp, tint = if (subView) c.business else c.labelTertiary)\n' +
  '                    if (subagentsOn) {\n' +
  '                        Spacer(Modifier.width(3.dp))\n' +
  '                        Spinner(10.dp, c.business)\n' +
  '                    }\n' +
  '                }\n' +
  '            }',
  'drawer.subagent toggle',
  'dsw_users_outline');

// 11. SessionDrawer: empty state wording per view.
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  'EmptyNote(stringResource(if (query.isBlank()) R.string.no_sessions else R.string.no_matching_sessions))',
  'EmptyNote(stringResource(if (subView) R.string.no_subagent_sessions else if (query.isBlank()) R.string.no_sessions else R.string.no_matching_sessions))',
  'drawer.empty note',
  'no_subagent_sessions');

// 12. SessionDrawer: a subagent row's left slot carries the same running light.
patch('java/io/github/jackwener/dsh/feature/conversation/SessionDrawer.kt',
  '                    st == RowStatus.Running -> Spinner(12.dp, c.labelTertiary)',
  '                    st == RowStatus.Running || s.running -> Spinner(12.dp, c.labelTertiary)',
  'drawer.running light',
  'st == RowStatus.Running || s.running');

// 13/14. Strings.
patch('res/values/strings.xml',
  '<string name="sessions">会话</string>',
  '<string name="sessions">会话</string>\n    <string name="subagent_sessions">子代理会话</string>\n    <string name="no_subagent_sessions">暂无子代理会话</string>',
  'strings.zh',
  'no_subagent_sessions');

patch('res/values-en/strings.xml',
  '<string name="sessions">Sessions</string>',
  '<string name="sessions">Sessions</string>\n    <string name="subagent_sessions">Subagent sessions</string>\n    <string name="no_subagent_sessions">No subagent sessions</string>',
  'strings.en',
  'no_subagent_sessions');

console.log('patch_fix153: OK ' + ok + ' SKIP ' + skip + ' FAIL ' + fail);
