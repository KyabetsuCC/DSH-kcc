// 155 — REVERTED in 0.2.35. Do not use.
//
// What it did (0.2.34): a session replayed only its newest 1500 events into memory
// (a new SessionDao.recentEvents query + SessionStore.REPLAY_EVENTS) instead of the whole log.
//
// Why it was reverted:
//  1. It changed the data read path (Database.kt events query / SessionStore session open),
//     the one area that is off limits.
//  2. It had a real bug: the KDoc + `private const val REPLAY_EVENTS = 1500` were inserted
//     BETWEEN `@Singleton` and `class SessionStore`, so `@Singleton` decorated the constant
//     (javax.inject.Singleton declares no @Target, so it compiles fine) and SessionStore
//     silently lost its scope — 46 injection points each built their own SessionStore.
//
// The original script is archived at
// /sdcard/Download/dsh-build/patch_fix155.reverted-by-0.2.35.js and in git history.
// The build workflow still calls this file, so it must stay a no-op.
// If a memory fix for huge sessions is wanted later, it needs design approval first and it
// must not start by changing the events read path.
console.log('SKIP patch_fix155: reverted in 0.2.35 (session replay is full again, SessionStore keeps @Singleton)');
