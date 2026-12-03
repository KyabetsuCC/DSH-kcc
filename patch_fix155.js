// 155: a session's whole event log was replayed into memory on open (SELECT ... ORDER BY time, seq).
// The worst session seen here holds 73,470 events / 58 MB of JSON, which filled the phone's 512 MB
// heap and made any small allocation (an accessibility event, a vendor touch helper) throw OOM.
// Replay only the newest events; the rest stay in the database.
const fs = require('fs');
const P = (rel) => 'app/src/main/java/io/github/jackwener/dsh/' + rel;

function patch(rel, anchor, replacement, label, done) {
  const p = P(rel);
  let s;
  try { s = fs.readFileSync(p, 'utf8'); } catch (e) { console.log('FAIL missing ' + p); return; }
  if (done && s.includes(done)) { console.log('SKIP ' + label); return; }
  const i = s.indexOf(anchor);
  if (i < 0) { console.log('ANCHOR ' + label); return; }
  if (s.indexOf(anchor, i + 1) >= 0) { console.log('AMBIG ' + label); return; }
  fs.writeFileSync(p, s.slice(0, i) + replacement + s.slice(i + anchor.length));
  console.log('OK ' + label);
}

// 1) a query that takes only the newest events (and skips internal job bookkeeping, which never renders)
patch('core/data/Database.kt',
  `    @Query("SELECT * FROM events WHERE sessionId = :id ORDER BY time, seq")
    suspend fun events(id: String): List<EventEntity>`,
  `    @Query("SELECT * FROM events WHERE sessionId = :id ORDER BY time, seq")
    suspend fun events(id: String): List<EventEntity>

    /** The newest [limit] timeline events, without the internal job bookkeeping rows (they never render). */
    @Query("SELECT * FROM events WHERE sessionId = :id AND type NOT IN ('job/registered', 'job/settled') ORDER BY seq DESC LIMIT :limit")
    suspend fun recentEvents(id: String, limit: Int): List<EventEntity>`,
  'db.recentEvents', 'fun recentEvents(');

// 2) how much of the log a session replays
patch('core/session/SessionStore.kt',
  `class SessionStore @Inject constructor(`,
  `/**
 * How many events a session replays into memory when it is opened. A long session's log can run to tens of
 * thousands of events (58 MB of JSON in the worst case seen on this phone); replaying all of it builds the whole
 * timeline in the heap and the app dies with an OutOfMemoryError. Older events stay in the database.
 */
private const val REPLAY_EVENTS = 1500

class SessionStore @Inject constructor(`,
  'store.REPLAY_EVENTS', 'REPLAY_EVENTS = 1500');

// 3) use it
patch('core/session/SessionStore.kt',
  `        val events = dao.events(sessionId).let { rows -> withContext(Dispatchers.Default) { rows.map { it.toLogged() } } }`,
  `        // See [REPLAY_EVENTS]: newest first from SQLite, then back into timeline order.
        val events = dao.recentEvents(sessionId, REPLAY_EVENTS).asReversed()
            .let { rows -> withContext(Dispatchers.Default) { rows.map { it.toLogged() } } }`,
  'store.loadReplay', 'dao.recentEvents(sessionId, REPLAY_EVENTS)');
