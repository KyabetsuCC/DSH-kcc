    private suspend fun startLocked(st: io.github.jackwener.dsh.core.data.Settings, hasKey: Boolean): JsonRpcPeer {
        _state.value = EngineState.Starting
        val t0 = System.currentTimeMillis()
        val gen = generation + 1
        try {
            var service = bind(gen, st.engineKeepAlive)
            if (runCatching { service.isRunning() }.getOrDefault(false)) {
                // A previous :main died while :engine survived; Node runs once per process, so replace it.
                Log.w(TAG, "engine process already ran Node; replacing it")
                val dying = death
                connection?.let { runCatching { context.unbindService(it) } }
                connection = null
                killEngineProcess()
                withTimeoutOrNull(5_000) { dying?.await() }
                service = bind(gen, st.engineKeepAlive)
            }
            val tBound = System.currentTimeMillis()
            val fingerprint = profileFingerprint(st, hasKey)
            withContext(Dispatchers.IO) { writeProfilePatch(profilePatch(st, hasKey)) }
            val handles = withContext(Dispatchers.IO) { service.start(environment(secrets.read(), providerKeys(st))) }
            val sdkIn = ParcelFileDescriptor.AutoCloseOutputStream(handles.pfd("sdk_in"))
            val sdkOut = ParcelFileDescriptor.AutoCloseInputStream(handles.pfd("sdk_out"))
            val bridgeFd = handles.pfd("bridge")
            val peer = JsonRpcPeer("sdk", sdkOut, sdkIn, scope,
                onRequest = { m, p -> sessions.get().onServerRequest(m, p) },
                onNotification = { m, p -> if (m.startsWith("account.")) account.get().onNotification(m, p) else sessions.get().onNotification(m, p, gen) },
                onClosed = { onEngineGone(gen) })
            val bridgePeer = JsonRpcPeer("bridge",
                ParcelFileDescriptor.AutoCloseInputStream(bridgeFd),
                ParcelFileDescriptor.AutoCloseOutputStream(ParcelFileDescriptor.dup(bridgeFd.fileDescriptor)),
                scope,
                onRequest = { m, p -> capabilities.get().onBridgeRequest(m, p) },
                onNotification = { m, p -> if (m == "budget/exceeded") sessions.get().onBudgetExceeded(p) else capabilities.get().onBridgeNotification(m, p) },
                onClosed = {})
            peer.start(); bridgePeer.start()
            sessionsOpened = false
            val tPeer = System.currentTimeMillis()
            // The account decides the route only when there is no API key and the route is DeepSeek.
            // A third-party route does not need account/state before it can initialize: get prompts
            // working first, then read account and reasoning levels in the background.
            val want = wantedRoute(st, hasKey)
            val accountFirst = !hasKey && want.isDeepSeek
            if (accountFirst) {
                runCatching { withTimeout(90_000) { peer.request("account/state") } }
                    .onSuccess { account.get().onEngineView(it) }
                    .onFailure { Log.w(TAG, "account/state unavailable", it) }
                engineReasoning = null
                refreshReasoning(peer, st)
            }
            val tInit = System.currentTimeMillis()
            initializeRoute(peer, wantedRoute(st, hasKey), st, hasKey)
            activeFingerprint = fingerprint
            sdk = peer; bridge = bridgePeer
            generation = gen
            capabilities.get().attach(bridgePeer)
            bridgePeer.notify("budget/update", buildJsonObject {
                if (st.sessionTokenLimit > 0) put("sessionTokenLimit", st.sessionTokenLimit)
                if (st.dailyTokenLimit > 0) put("dailyTokenLimit", st.dailyTokenLimit)
            })
            startupMillis = System.currentTimeMillis() - t0
            _state.value = EngineState.Ready
            // bind = :engine process + service up (Android); boot = Node + dsh until the peer answers.
            Log.i(TAG, "engine gen $gen ready in ${startupMillis}ms (bind ${tBound - t0}, boot ${tPeer - tBound}, route ${System.currentTimeMillis() - tInit})")
            if (!accountFirst) scope.launch { warmupRoute(peer, st, gen) }
            scope.launch { delay(RestartPolicy.STABLE_MS); if (generation == gen && sdk === peer) restarts.recordHealthy() }
            return peer
        } catch (e: Exception) {
            Log.e(TAG, "engine start failed", e)
            if (e is EngineBackgroundStartException) { teardown(gen); throw e }
            restarts.recordFailure()
            val detail = engineLogTail()
            teardown(gen)
            killEngineProcess()
            _state.value = EngineState.Failed(listOfNotNull(e.message ?: e.javaClass.simpleName, detail).joinToString("\n"))
            throw EngineStartException(e.message ?: e.javaClass.simpleName, detail, e)
        }
    }

    private suspend fun initializeRoute(peer: JsonRpcPeer, want: EngineRoute, st: io.github.jackwener.dsh.core.data.Settings, hasKey: Boolean) {
        failedRoute = null
        try {
            initialize(peer, want)
        } catch (e: Exception) {
            if (e is kotlinx.coroutines.CancellationException || st.choice.isDeepSeek) throw e
            // A broken third-party route must not take the engine (account login, DeepSeek) down.
            Log.w(TAG, "third-party route ${want.provider}/${want.model} failed; falling back to DeepSeek", e)
            failedRoute = want to (e.message ?: e.javaClass.simpleName)
            initialize(peer, EngineRoute(deepSeekRoute(hasKey), io.github.jackwener.dsh.core.provider.DEFAULT_DEEPSEEK_MODEL, st.effort.id))
        }
    }

    /** Account view and reasoning levels: not needed to answer a third-party prompt, so after Ready. */
    private suspend fun warmupRoute(peer: JsonRpcPeer, st: io.github.jackwener.dsh.core.data.Settings, gen: Int) {
        val t = System.currentTimeMillis()
        runCatching { withTimeout(90_000) { peer.request("account/state") } }
            .onSuccess { account.get().onEngineView(it) }
            .onFailure { Log.w(TAG, "account/state unavailable", it) }
        engineReasoning = null
        refreshReasoning(peer, st)
        if (sdk === peer && generation == gen) Log.i(TAG, "engine warmup done in ${System.currentTimeMillis() - t}ms")
    }