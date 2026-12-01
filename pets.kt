/*
 * pets.kt — pixel companions that live on the input box.
 *
 * The sprites are 160×55 px sheets: 5 pose rows (idle, walk, happy, sleep, peek) × 8 frames of
 * 20×11 px, drawn at native resolution with nearest-neighbour filtering so the pixels stay
 * crisp at any density. Hand-drawn here, no assets from upstream.
 *
 * Companions stand along the top edge of the composer, spread evenly at first, remember where
 * they were dragged, and now and then stroll to a new spot with the walk cycle, facing the way
 * they go. Tap one to make it hop. Drag one and it is lifted off its feet; let go and gravity
 * drops it back onto the composer with a small squash on landing. Every few seconds the pile is
 * reshuffled so whoever stands on top changes.
 */
package io.github.jackwener.dsh.feature.conversation

import android.content.Context
import android.graphics.BitmapFactory
import io.github.jackwener.dsh.R
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
    val mask = io.github.jackwener.dsh.core.data.UiPrefs.petMask
    val shown = remember(mask) { PET_SHEETS.indices.filter { (mask shr it) and 1 == 1 } }
    if (shown.isEmpty()) return
    val n = shown.size
    // Even spacing per count; walking and dragging both overwrite only their own slot.
    val spread = FloatArray(n) { k -> if (n == 1) 0.55f else 0.12f + k.toFloat() * (0.76f / (n - 1)) }
    val places = FloatArray(n) { k -> val s = PetState.saved(shown[k]); if (s < 0f) spread[k] else s }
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
    Box(modifier.fillMaxWidth().height(PET_HEIGHT)) {
        drawOrder.forEach { k ->
            val i = shown[k]
            // A stable key per species: reshuffling the draw order must not reset a pet's state.
            androidx.compose.runtime.key(i) { PetOne(i, places[k], working) }
        }
    }
}

@Composable
private fun PetOne(index: Int, startFraction: Float, working: Boolean) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val rowWidth = LocalConfiguration.current.screenWidthDp.dp
    val petWidth = PET_HEIGHT * (PET_CELL_W / PET_CELL_H)
    val sheet: ImageBitmap? = remember(index) {
        runCatching { BitmapFactory.decodeResource(context.resources, PET_SHEETS[index])?.asImageBitmap() }.getOrNull()
    }
    val propSheet: ImageBitmap? = remember {
        runCatching { BitmapFactory.decodeResource(context.resources, R.drawable.pet_props)?.asImageBitmap() }.getOrNull()
    }
    var tick by remember(index) { mutableIntStateOf(index * 9) }
    var cheer by remember(index) { mutableIntStateOf(0) }
    var held by remember(index) { mutableStateOf(false) }
    var facing by remember(index) { mutableIntStateOf(1) }
    var goal by remember(index) { mutableFloatStateOf(Float.NaN) }
    var air by remember(index) { mutableFloatStateOf(0f) }
    var fall by remember(index) { mutableFloatStateOf(0f) }
    var squash by remember(index) { mutableIntStateOf(0) }
    var propIdx by remember(index) { mutableIntStateOf(-1) }
    var propTicks by remember(index) { mutableIntStateOf(0) }

    val roomPx = with(density) { (rowWidth - petWidth - 8.dp).toPx() }.coerceAtLeast(1f)
    val stepPx = with(density) { 1.4.dp.toPx() }
    val liftPx = with(density) { 7.dp.toPx() }
    val gravity = with(density) { 1.7.dp.toPx() }
    var x by remember(index) { mutableFloatStateOf((startFraction * roomPx).coerceIn(0f, roomPx)) }

    LaunchedEffect(index, roomPx) {
        x = (startFraction * roomPx).coerceIn(0f, roomPx)
        while (true) {
            delay(PET_TICK)
            tick++
            // Gravity: while not held, anything in the air falls back to the row.
            if (!held && (air > 0f || fall > 0f)) {
                fall += gravity
                air -= fall
                if (air <= 0f) {
                    air = 0f
                    if (fall > gravity * 2.2f) squash = 2
                    fall = 0f
                }
            }
            if (squash > 0) squash--
            if (propTicks > 0) {
                propTicks--
                if (propTicks == 0) propIdx = -1
            }
            if (held) continue
            if (cheer > 0) {
                cheer--
                continue
            }
            val target = goal
            if (!target.isNaN()) {
                val d = target - x
                if (abs(d) <= stepPx) {
                    x = target.coerceIn(0f, roomPx)
                    goal = Float.NaN
                } else {
                    // The sheets are drawn facing left, so walking right needs the mirror.
                    facing = if (d > 0f) -1 else 1
                    x = (x + if (d > 0f) stepPx else -stepPx).coerceIn(0f, roomPx)
                }
            } else if (!working && Random.nextFloat() < 0.008f) {
                goal = Random.nextFloat() * roomPx
            }
            if (propIdx < 0 && propTicks <= 0 && Random.nextFloat() < 0.005f) {
                propIdx = Random.nextInt(PROP_CELLS)
                propTicks = 30 + Random.nextInt(30)
            }
        }
    }

    val walking = !held && !goal.isNaN()
    val pose = when {
        held -> POSE_PEEK
        cheer > 0 -> POSE_HAPPY
        walking -> POSE_WALK
        working -> POSE_HAPPY
        tick % 2400 in 1500..1750 -> POSE_SLEEP
        tick % 700 in 0..20 -> POSE_PEEK
        else -> POSE_IDLE
    }
    val frame = (tick / 3) % PET_COLS

    Canvas(
        Modifier
            .offset { IntOffset(x.roundToInt(), -air.roundToInt()) }
            .width(petWidth)
            .height(PET_HEIGHT)
            .pointerInput(index) {
                detectTapGestures(onTap = {
                    cheer = 9
                    goal = Float.NaN
                })
            }
            .pointerInput(index, roomPx) {
                detectDragGestures(
                    onDragStart = {
                        held = true
                        goal = Float.NaN
                        PetGrip.species = index
                        fall = 0f
                        if (air < liftPx) air = liftPx
                    },
                    onDragEnd = {
                        held = false
                        PetGrip.species = -1
                        fall = 0f
                        PetState.save(context, index, (x / roomPx).coerceIn(0f, 1f))
                    },
                    onDragCancel = {
                        held = false
                        PetGrip.species = -1
                        fall = 0f
                        PetState.save(context, index, (x / roomPx).coerceIn(0f, 1f))
                    },
                    onDrag = { change, drag ->
                        change.consume()
                        x = (x + drag.x).coerceIn(0f, roomPx)
                    },
                )
            },
    ) {
        val sheetNow = sheet ?: return@Canvas
        val cellW = sheetNow.width / PET_COLS.toFloat()
        val cellH = sheetNow.height / PET_ROWS.toFloat()
        val src = IntOffset((frame * cellW).toInt(), (pose.coerceIn(0, PET_ROWS - 1) * cellH).toInt())
        val srcSize = IntSize(cellW.toInt(), cellH.toInt())
        val dst = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1))
        val flipped = facing < 0
        val centerPivot = Offset(size.width / 2f, size.height / 2f)
        // Landing squash: the body dips and widens for a couple of ticks.
        val squashY = if (squash > 0) 0.82f else 1f
        if (squash > 0) {
            scale(scaleX = 1f, scaleY = squashY, pivot = Offset(size.width / 2f, size.height)) {
                body(sheetNow, src, srcSize, dst, flipped, centerPivot, propSheet, propIdx)
            }
        } else {
            body(sheetNow, src, srcSize, dst, flipped, centerPivot, propSheet, propIdx)
        }
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.body(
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
