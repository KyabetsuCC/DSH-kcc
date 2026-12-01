// pet-stage: the whole shelf owns one gesture layer; HomeScreen mounts it with the pet-dock marker.
/*
 * pets.kt — pixel companions that live on the input box.
 *
 * The sprites are 160×55 px sheets: 5 pose rows (idle, walk, happy, sleep, peek) × 8 frames of
 * 20×11 px, drawn at native resolution with nearest-neighbour filtering so the pixels stay
 * crisp at any density. Hand-drawn here, no assets from upstream.
 *
 * Companions stand along the top edge of the composer, spread evenly at first, remember where
 * they were dragged, and now and then stroll to a new spot with the walk cycle, facing the way
 * they go. They keep a body's width between them, so a walker stops at its neighbour instead of
 * standing inside it.
 *
 * Dragging is handled by the row itself, not by the moving sprite: one stationary node receives
 * the press, finds whichever companion is under the finger, and from then on owns the gesture.
 * That keeps the finger's coordinates stable (a moving node would feed its own offset back into
 * the delta and make the sprite jitter), and it means a press lands on the companion you see
 * rather than on whatever box it happens to be drawn in. Lifted off its feet, a companion can be
 * carried over the others; when the finger lets go gravity drops it back onto the composer,
 * where it settles beside whoever is already there. Every few seconds the pile is reshuffled.
 */
package io.github.jackwener.dsh.feature.conversation

import android.content.Context
import android.graphics.BitmapFactory
import io.github.jackwener.dsh.R
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.absoluteValue
import kotlin.math.roundToInt
import kotlin.random.Random
import kotlinx.coroutines.delay

private const val PET_COLS = 8
private const val PET_ROWS = 5
private const val PET_CELL_W = 20f
private const val PET_CELL_H = 11f
private const val POSE_IDLE = 0
private const val POSE_WALK = 1
private const val POSE_HAPPY = 2
private const val POSE_SLEEP = 3
private const val POSE_PEEK = 4
private const val PET_TICK = 100L
private const val PROP_CELLS = 4
private val PET_HEIGHT = 26.dp

/** The four species, in bit order: 0 clawd, 1 cat, 2 dragon, 3 whale. */
private val PET_SHEETS = intArrayOf(
    R.drawable.pet_clawd,
    R.drawable.pet_cat,
    R.drawable.pet_dragon,
    R.drawable.pet_whale,
)

/** Where each companion stands, kept in the app's SharedPreferences (-1 = never dragged). */
object PetState {
    private const val FILE = "dsh-ui"
    private const val X = "pet_x_"
    private val fr = floatArrayOf(-1f, -1f, -1f, -1f)
    private var loaded = false

    fun load(context: Context) {
        if (loaded) return
        loaded = true
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        for (i in fr.indices) fr[i] = p.getFloat(X + i, -1f)
    }

    fun saved(i: Int): Float = fr[i.coerceIn(0, fr.size - 1)]

    fun save(context: Context, i: Int, f: Float) {
        fr[i.coerceIn(0, fr.size - 1)] = f
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putFloat(X + i, f).apply()
    }
}

/** Which companion the finger is holding right now, if any (-1 = none). Drawn last, on top. */
private object PetGrip {
    var species by mutableStateOf(-1)
}

@Composable
fun PetStage(modifier: Modifier = Modifier, working: Boolean = false) {
    if (!io.github.jackwener.dsh.core.data.UiPrefs.petsOn) return
    PetState.load(LocalContext.current)
    val density = LocalDensity.current
    val context = LocalContext.current
    val mask = io.github.jackwener.dsh.core.data.UiPrefs.petMask
    val shown = remember(mask) { PET_SHEETS.indices.filter { (mask shr it) and 1 == 1 } }
    if (shown.isEmpty()) return
    val n = shown.size
    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)
    val petWidthPx = with(density) { petWidth.toPx() }
    // The cactus ornament stands at the far right, so the companions stop a little short of it.
    val plantOn = io.github.jackwener.dsh.core.data.UiPrefs.petPlant
    val reserve = if (plantOn) petWidth * 1.27f else 8.dp
    val roomPx = with(density) { (LocalConfiguration.current.screenWidthDp.dp - petWidth - reserve).toPx() }
        .coerceAtLeast(1f)
    // One body's width of breathing room: how close two companions may stand.
    val gapPx = petWidthPx * 0.72f
    val liftPx = with(density) { 26.dp.toPx() }
    val gravity = with(density) { 1.7.dp.toPx() }
    // One place per species, kept here so a companion can see its neighbours.
    val xs = remember(mask) { mutableStateListOf(-1f, -1f, -1f, -1f) }
    val airs = remember(mask) { mutableStateListOf(0f, 0f, 0f, 0f) }
    val falls = remember(mask) { mutableStateListOf(0f, 0f, 0f, 0f) }
    val squashes = remember(mask) { mutableStateListOf(0, 0, 0, 0) }
    val cheers = remember(mask) { mutableStateListOf(0, 0, 0, 0) }

    fun settleFor(i: Int, v: Float): Float {
        var out = v
        shown.forEach { o ->
            if (o != i && abs(xs[o] - out) < gapPx) out = xs[o] + if (out >= xs[o]) gapPx else -gapPx
        }
        return out.coerceIn(0f, roomPx)
    }

    LaunchedEffect(mask, roomPx) {
        shown.forEachIndexed { k, i ->
            val saved = PetState.saved(i)
            val f = if (saved < 0f) (if (n == 1) 0.55f else 0.12f + k.toFloat() * (0.76f / (n - 1))) else saved
            xs[i] = (f * roomPx).coerceIn(0f, roomPx)
        }
    }
    // Gravity for the whole row: only the lifted or newly dropped companion moves.
    LaunchedEffect(mask, roomPx) {
        while (true) {
            delay(PET_TICK)
            PET_SHEETS.indices.forEach { i ->
                if (PetGrip.species == i) {
                    if (airs[i] < liftPx) airs[i] = liftPx
                    falls[i] = 0f
                } else if (airs[i] > 0f) {
                    falls[i] += gravity
                    airs[i] -= falls[i]
                    if (airs[i] <= 0f) {
                        airs[i] = 0f
                        if (falls[i] > gravity * 2.2f) squashes[i] = 2
                        falls[i] = 0f
                        xs[i] = settleFor(i, xs[i])
                    }
                }
                if (squashes[i] > 0) squashes[i] -= 1
            }
        }
    }
    // Who stands in front is reshuffled now and then, so overlaps are not always the same way.
    var order by remember(mask) { mutableStateOf(shown.indices.toList()) }
    LaunchedEffect(mask) {
        while (true) {
            delay(2400L + Random.nextLong(1800L))
            order = order.shuffled()
        }
    }
    val grip = PetGrip.species
    val drawOrder = order.filter { shown[it] != grip } + order.filter { shown[it] == grip }

    Box(
        modifier
            .fillMaxWidth()
            .height(PET_HEIGHT)
            // The row owns the gesture: a stationary node keeps the finger's coordinates stable.
            .pointerInput(shown, roomPx, petWidthPx) {
                val claim = 3.dp.toPx()
                awaitPointerEventScope {
                    while (true) {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        var grabbed = -1
                        shown.forEach { i ->
                            if (down.position.x >= xs[i] && down.position.x <= xs[i] + petWidthPx) grabbed = i
                        }
                        // Empty space between companions: leave the gesture to the screen behind.
                        if (grabbed < 0) continue
                        down.consume()
                        val who = grabbed
                        var dragging = false
                        var last = down.position
                        var done = false
                        while (!done) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!dragging && (change.position.x - down.position.x).absoluteValue > claim) {
                                dragging = true
                                PetGrip.species = who
                                falls[who] = 0f
                            }
                            if (dragging) {
                                change.consume()
                                xs[who] = (xs[who] + (change.position.x - last.x)).coerceIn(0f, roomPx)
                            }
                            last = change.position
                            if (!change.pressed) {
                                change.consume()
                                done = true
                            }
                        }
                        if (dragging) {
                            PetGrip.species = -1
                            xs[who] = settleFor(who, xs[who])
                            PetState.save(context, who, (xs[who] / roomPx).coerceIn(0f, 1f))
                        } else {
                            cheers[who] = 9
                        }
                    }
                }
            },
    ) {
        drawOrder.forEach { k ->
            val i = shown[k]
            val here = xs[i]
            if (here >= 0f) {
                // A stable key per species: reshuffling the draw order must not reset a pet's state.
                androidx.compose.runtime.key(i) {
                    PetOne(
                        index = i,
                        xs = xs,
                        airs = airs,
                        squashes = squashes,
                        cheers = cheers,
                        canStand = { v -> shown.all { o -> o == i || abs(xs[o] - v) >= gapPx } },
                        roomPx = roomPx,
                        working = working,
                    )
                }
            }
        }
        if (plantOn) {
            val plant: ImageBitmap? = remember {
                runCatching { BitmapFactory.decodeResource(context.resources, R.drawable.pet_hab)?.asImageBitmap() }
                    .getOrNull()
            }
            Canvas(
                Modifier
                    .align(Alignment.CenterEnd)
                    .offset(x = -(petWidth * 0.55f))
                    .width(petWidth)
                    .height(PET_HEIGHT),
            ) {
                val art = plant ?: return@Canvas
                drawImage(
                    art,
                    IntOffset.Zero,
                    IntSize(art.width, art.height),
                    IntOffset.Zero,
                    IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
                    filterQuality = FilterQuality.None,
                )
            }
        }
    }
}

@Composable
private fun PetOne(
    index: Int,
    xs: SnapshotStateList<Float>,
    airs: SnapshotStateList<Float>,
    squashes: SnapshotStateList<Int>,
    cheers: SnapshotStateList<Int>,
    canStand: (Float) -> Boolean,
    roomPx: Float,
    working: Boolean,
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)
    val sheet: ImageBitmap? = remember(index) {
        runCatching { BitmapFactory.decodeResource(context.resources, PET_SHEETS[index])?.asImageBitmap() }.getOrNull()
    }
    val propSheet: ImageBitmap? = remember {
        runCatching { BitmapFactory.decodeResource(context.resources, R.drawable.pet_props)?.asImageBitmap() }.getOrNull()
    }
    var tick by remember(index) { mutableIntStateOf(index * 9) }
    var facing by remember(index) { mutableIntStateOf(1) }
    var goal by remember(index) { mutableFloatStateOf(Float.NaN) }
    var propIdx by remember(index) { mutableIntStateOf(-1) }
    var propTicks by remember(index) { mutableIntStateOf(0) }
    val stepPx = with(density) { 1.4.dp.toPx() }

    LaunchedEffect(index, roomPx) {
        while (true) {
            delay(PET_TICK)
            tick++
            if (cheers[index] > 0) {
                cheers[index] -= 1
                continue
            }
            if (PetGrip.species == index) continue
            val here = xs[index]
            val target = goal
            if (!target.isNaN()) {
                val d = target - here
                if (abs(d) <= stepPx) {
                    goal = Float.NaN
                } else {
                    // The sheets are drawn facing left, so walking right needs the mirror.
                    facing = if (d > 0f) -1 else 1
                    val next = (here + if (d > 0f) stepPx else -stepPx).coerceIn(0f, roomPx)
                    if (canStand(next)) xs[index] = next else goal = Float.NaN
                }
            } else if (!working && Random.nextFloat() < 0.012f) {
                goal = Random.nextFloat() * roomPx
            }
            if (propIdx < 0 && propTicks <= 0 && Random.nextFloat() < 0.0006f) {
                propIdx = Random.nextInt(PROP_CELLS)
                propTicks = 30 + Random.nextInt(30)
            }
            if (propTicks > 0) {
                propTicks--
                if (propTicks == 0) propIdx = -1
            }
        }
    }

    val held = PetGrip.species == index
    val cheer = cheers[index]
    val x = xs[index]
    val air = airs[index]
    val squash = squashes[index]
    val walking = !held && !goal.isNaN()
    val pose = when {
        held -> POSE_PEEK
        cheer > 0 -> POSE_HAPPY
        walking -> POSE_WALK
        working -> POSE_HAPPY
        tick % 2400 in 1500..1750 -> POSE_SLEEP
        tick % 420 in 0..24 -> POSE_PEEK
        else -> POSE_IDLE
    }
    val frame = (tick / 3) % PET_COLS

    Canvas(
        Modifier
            .offset { IntOffset(x.roundToInt(), -air.roundToInt()) }
            .width(petWidth)
            .height(PET_HEIGHT),
    ) {
        val sheetNow = sheet ?: return@Canvas
        val cellW = sheetNow.width / PET_COLS.toFloat()
        val cellH = sheetNow.height / PET_ROWS.toFloat()
        val src = IntOffset((frame * cellW).toInt(), (pose.coerceIn(0, PET_ROWS - 1) * cellH).toInt())
        val srcSize = IntSize(cellW.toInt(), cellH.toInt())
        val dst = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1))
        val flipped = facing < 0
        val centerPivot = Offset(size.width / 2f, size.height / 2f)
        // Landing squash: the body dips for a couple of ticks.
        if (squash > 0) {
            scale(scaleX = 1f, scaleY = 0.82f, pivot = Offset(size.width / 2f, size.height)) {
                petBody(sheetNow, src, srcSize, dst, flipped, centerPivot, propSheet, propIdx)
            }
        } else {
            petBody(sheetNow, src, srcSize, dst, flipped, centerPivot, propSheet, propIdx)
        }
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.petBody(
    sheet: ImageBitmap,
    src: IntOffset,
    srcSize: IntSize,
    dst: IntSize,
    flipped: Boolean,
    pivot: Offset,
    propSheet: ImageBitmap?,
    propIdx: Int,
) {
    if (flipped) {
        scale(scaleX = -1f, scaleY = 1f, pivot = pivot) {
            drawImage(sheet, src, srcSize, IntOffset.Zero, dst, filterQuality = FilterQuality.None)
            drawProp(propSheet, propIdx, dst)
        }
    } else {
        drawImage(sheet, src, srcSize, IntOffset.Zero, dst, filterQuality = FilterQuality.None)
        drawProp(propSheet, propIdx, dst)
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawProp(
    propSheet: ImageBitmap?,
    propIdx: Int,
    dst: IntSize,
) {
    if (propIdx < 0 || propSheet == null) return
    val pw = propSheet.width / PROP_CELLS.toFloat()
    val ph = propSheet.height.toFloat()
    if (pw <= 0f || ph <= 0f) return
    val psrc = IntOffset((propIdx * pw).toInt(), 0)
    val psize = IntSize(pw.toInt(), ph.toInt())
    drawImage(propSheet, psrc, psize, IntOffset.Zero, dst, filterQuality = FilterQuality.None)
}
