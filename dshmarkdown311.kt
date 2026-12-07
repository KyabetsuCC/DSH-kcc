@Composable
fun DshMarkdown(text: String, modifier: Modifier = Modifier, compact: Boolean = false, color: Color = if (compact) Dsh.colors.labelTertiary else Dsh.colors.labelPrimary) {
    val c = Dsh.colors
    val body = (if (compact) DshType.xs13 else DshType.body).copy(color = color)
    fun h(size: Int, line: Int, w: Int) = body.copy(fontSize = size.sp, lineHeight = line.sp, fontWeight = FontWeight(w))
    val code = DshType.mono12.copy(fontSize = 11.sp, lineHeight = 19.sp, color = c.labelPrimary)
    // perf311: reuse the style bundles. They used to be rebuilt on every stream tick, which
    // changed the CompositionLocal values and forced the whole parsed markdown tree to relayout.
    val colors = remember(c, color, compact) {
        markdownColor(text = color, codeBackground = c.codeBlock, inlineCodeBackground = c.inlineCode, dividerColor = c.borderL2, tableBackground = c.bgModule)
    }
    val typography = remember(c, color, compact) {
        markdownTypography(
            h1 = if (compact) body.copy(fontWeight = FontWeight(600)) else h(21, 30, 700),
            h2 = if (compact) body.copy(fontWeight = FontWeight(600)) else h(19, 28, 700),
            h3 = if (compact) body.copy(fontWeight = FontWeight(600)) else h(18, 26, 700),
            h4 = body.copy(fontWeight = FontWeight(600)), h5 = body.copy(fontWeight = FontWeight(600)), h6 = body.copy(fontWeight = FontWeight(600)),
            text = body, code = code, inlineCode = body.copy(fontFamily = FontFamily.Monospace, fontSize = body.fontSize * 0.875f),
            quote = body.copy(color = c.labelSecondary), paragraph = body, ordered = body, bullet = body, list = body,
            textLink = androidx.compose.ui.text.TextLinkStyles(androidx.compose.ui.text.SpanStyle(color = c.link, fontWeight = FontWeight(500))),
            table = body.copy(fontSize = 13.sp, lineHeight = 22.sp),
        )
    }
    val padding = remember(compact) {
        markdownPadding(block = if (compact) 2.dp else 6.dp, codeBlock = androidx.compose.foundation.layout.PaddingValues(14.dp, 10.dp))
    }
    // perf311: ASTs survive LazyColumn disposal, so scrolling back over a block does not parse it again.
    var parsed by remember(text) { mutableStateOf(MarkdownAstCache.get(text)) }
    LaunchedEffect(text) {
        if (parsed == null) {
            val result = withContext(Dispatchers.Default) { parseMarkdown(text) }
            MarkdownAstCache.put(text, result)
            parsed = result
        }
    }
    val md = parsed
    if (md != null) {
        Markdown(state = md, colors = colors, typography = typography, padding = padding, modifier = modifier)
    }
}

/** perf311: small LRU of parsed markdown states, shared by every message block. */
private object MarkdownAstCache {
    private val map = object : java.util.LinkedHashMap<String, State>(24, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, State>?): Boolean = size > 24
    }
    fun get(key: String): State? = synchronized(map) { map[key] }
    fun put(key: String, value: State) = synchronized(map) { map[key] = value }
}
