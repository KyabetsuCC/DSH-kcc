private fun visibleItemCount(conv: Conversation, details: WorkDetails, folds: Map<String, Boolean>): Int {
    var n = 0
    conv.turns.forEachIndexed { ti, turn ->
        val running = turn.status == TurnStatus.Running
        val process = turn.process
        val defaultOpen = when (details) {
            WorkDetails.Compact -> false
            WorkDetails.Standard -> ti == conv.turns.lastIndex
            WorkDetails.Detailed -> true
        }
        val open = folds[turn.key] ?: defaultOpen
        if (turn.user != null) n++
        if (process.isNotEmpty()) {
            n++
            if (!running) n++
            if (running || open) {
                if (!running) n++
                n += processSegmentCount(process)
            }
        }
        if (turn.reply != null) n += 2
        val end = turn.endReason
        if (turn.status == TurnStatus.Stopped && turn.error == null && !running && end != EndReason.Budget) n += 2
        if (end != null && end.continuable) n++
        if (turn.error != null) n++
        if (turn.reply != null && !running) n++
        n++
    }
    return n
}

@Composable
fun ChatStream(
    conv: Conversation,
    live: SessionLive,
    details: WorkDetails,
    listState: LazyListState,
    onInspect: (String) -> Unit,
    onRetry: (TurnError) -> Unit,
    onOpenSettings: (section: String) -> Unit,
    modifier: Modifier = Modifier,
    onContinue: () -> Unit = {},
    `onDropQueued`: (String) -> Unit = {},
    compact: Boolean = false,
) {
    // perf304-flatten: one LazyColumn item per visible process segment, not one giant item per turn.
    val scope = rememberCoroutineScope()
    var follow by remember { mutableStateOf(true) }
    val folds = remember { mutableStateMapOf<String, Boolean>() }
    val atBottom by remember { derivedStateOf { !listState.canScrollForward } }
    LaunchedEffect(listState.isScrollInProgress) { if (listState.isScrollInProgress) follow = atBottom }
    LaunchedEffect(atBottom) { if (atBottom) follow = true }
    val tailKey = conv.turns.lastOrNull()?.let { it.blocks.size to it.status } to (live.running to (live.steers.size + live.queue.size))
    fun tailIndex(): Int = (visibleItemCount(conv, details, folds) + live.steers.size + live.queue.size).coerceAtLeast(0)
    LaunchedEffect(tailKey, live.sessionId) { if (follow) listState.scrollToItem(tailIndex(), Int.MAX_VALUE / 2) }

    Box(modifier) {
        LazyColumn(Modifier.fillMaxSize(), state = listState, contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp)) {
            conv.turns.forEachIndexed { ti, turn ->
                val isLast = ti == conv.turns.lastIndex
                val running = turn.status == TurnStatus.Running
                val process = turn.process
                val defaultOpen = when (details) {
                    WorkDetails.Compact -> false
                    WorkDetails.Standard -> isLast
                    WorkDetails.Detailed -> true
                }
                val open = folds[turn.key] ?: defaultOpen
                turn.user?.let { u ->
                    item(key = "t/${turn.key}/user") {
                        if (DshNotice.isNotice(u.text)) DshNoticeRow(u.text) else UserMessage(u, compact)
                    }
                }
                if (process.isNotEmpty()) {
                    item(key = "t/${turn.key}/sp1") { Spacer(Modifier.height(12.dp)) }
                    if (!running) {
                        item(key = "t/${turn.key}/hdr") {
                            TurnHeader(turn, open) { folds[turn.key] = !open }
                        }
                    }
                    if (running || open) {
                        if (!running) item(key = "t/${turn.key}/sp2") { Spacer(Modifier.height(12.dp)) }
                        val segments = processSegments(process)
                        segments.forEachIndexed { i, seg ->
                            item(key = "t/${turn.key}/seg/$i") {
                                ProcessSegment(turn.key, i, seg, running && i == segments.lastIndex, live.sessionId, onInspect)
                            }
                        }
                    }
                }
                turn.reply?.let { reply ->
                    item(key = "t/${turn.key}/sp3") { Spacer(Modifier.height(12.dp)) }
                    item(key = "t/${turn.key}/reply") { SelectionContainer { DshMarkdown(reply.text) } }
                }
                val end = turn.endReason
                if (turn.status == TurnStatus.Stopped && turn.error == null && !running && end != EndReason.Budget) {
                    item(key = "t/${turn.key}/sp4") { Spacer(Modifier.height(8.dp)) }
                    item(key = "t/${turn.key}/stopped") { Tag(stringResource(R.string.stopped), Tone.Neutral) }
                }
                if (end != null && end.continuable) {
                    item(key = "t/${turn.key}/end") { EndCard(turn, end, canContinue = isLast && !live.running, onContinue, onOpenSettings) }
                }
                turn.error?.let { e ->
                    item(key = "t/${turn.key}/error") { ErrorRow(e, onRetry, onOpenSettings, retryable = isLast && !live.running) }
                }
                if (turn.reply != null && !running) {
                    item(key = "t/${turn.key}/tail") { TailActions(turn) }
                }
                item(key = "t/${turn.key}/gap") { Spacer(Modifier.height(12.dp)) }
            }
            // Sent into the running turn, not logged yet: the logged user/message takes its place.
            items(live.steers, key = { "steer/${it.id}" }) { PendingSteer(it) }
            items(live.queue, key = { "queue/${it.id}" }) { PendingQueued(it, `onDropQueued`) }
            item(key = "tail") {
                Box(Modifier.fillMaxWidth().heightIn(min = 8.dp)) {
                    if (live.running) RunningIndicator(live, conv.turns.lastOrNull())
                }
            }
        }
        AnimatedVisibility(!follow && !atBottom, Modifier.align(Alignment.BottomEnd).padding(end = 16.dp, bottom = 12.dp), enter = fadeIn(), exit = fadeOut()) {
            val c = Dsh.colors
            Box(Modifier.size(34.dp).elevated(CircleShape, c.borderL2).clip(CircleShape).background(c.floating)
                .pressable({ follow = true; scope.launch { listState.animateScrollToItem(tailIndex(), Int.MAX_VALUE / 2) } }, CircleShape),
                contentAlignment = Alignment.Center) {
                Chevron(size = 16.dp, tint = c.labelSecondary)
                val label = stringResource(R.string.back_to_bottom)
                Box(Modifier.matchParentSize().semantics { contentDescription = label; role = androidx.compose.ui.semantics.Role.Button })
            }
        }
    }
}

private fun processSegmentCount(blocks: List<Block>): Int {
    var n = 0
    var inRun = false
    for (b in blocks) {
        if (b is Block.Reasoning || b is Block.Tool) {
            if (!inRun) { n++; inRun = true }
        } else { n++; inRun = false }
    }
    return n
}

private fun processSegments(blocks: List<Block>): List<List<Block>> {
    val out = mutableListOf<List<Block>>()
    var run = mutableListOf<Block>()
    for (b in blocks) {
        if (b is Block.Reasoning || b is Block.Tool) run += b
        else { if (run.isNotEmpty()) { out += run; run = mutableListOf() }; out += listOf(b) }
    }
    if (run.isNotEmpty()) out += run
    return out
}

@Composable
private fun ProcessSegment(turnKey: String, index: Int, seg: List<Block>, live: Boolean, sessionId: String, onInspect: (String) -> Unit) {
    Box(Modifier.padding(top = if (index == 0) 0.dp else 4.dp)) {
        when (val b = seg.first()) {
            is Block.Text -> Box(Modifier.padding(vertical = 8.dp)) { DshMarkdown(b.text) }
            is Block.Compaction -> CompactionRow(b)
            is Block.Notice -> NoticeRow(b)
            else -> StepGroup("$turnKey/$index", seg, live, sessionId, onInspect)
        }
    }
}
