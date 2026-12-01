/*
 * pets.kt — pixel companions that live on the input box.
 *
 * The sprites are 160×55 px sheets: 5 pose rows (idle, walk, happy, sleep, peek) × 8 frames of
 * 20×11 px, drawn at native resolution with nearest-neighbour filtering so the pixels stay
 * crisp at any density. Hand-drawn here, no assets from upstream.
 *
 * Companions stand along the top edge of the composer, spread evenly at first, remember where
 * they were dragged, and now and then stroll to a new spot with the walk cycle, facing the way
 * they go. Tap one to make it hop.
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
    Box(modifier.fillMaxWidth().height(PET_HEIGHT)) {
        shown.forEachIndexed { k, i -> PetOne(i, places[k], working) }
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
    var tick by remember(index) { mutableIntStateOf(index * 9) }
    var cheer by remember(index) { mutableIntStateOf(0) }
    var held by remember(index) { mutableStateOf(false) }
    var facing by remember(index) { mutableIntStateOf(1) }
    var goal by remember(index) { mutableFloatStateOf(Float.NaN) }

    val roomPx = with(density) { (rowWidth - petWidth - 8.dp).toPx() }.coerceAtLeast(1f)
    val stepPx = with(density) { 1.4.dp.toPx() }
    var x by remember(index) { mutableFloatStateOf((startFraction * roomPx).coerceIn(0f, roomPx)) }

    LaunchedEffect(index, roomPx) {
        x = (startFraction * roomPx).coerceIn(0f, roomPx)
        while (true) {
            delay(PET_TICK)
            tick++
            if (cheer > 0) {
                cheer--
                continue
            }
            val target = goal
            if (!held && !target.isNaN()) {
                val d = target - x
                if (abs(d) <= stepPx) {
                    x = target.coerceIn(0f, roomPx)
                    goal = Float.NaN
                } else {
                    facing = if (d > 0f) 1 else -1
                    x = (x + if (d > 0f) stepPx else -stepPx).coerceIn(0f, roomPx)
                }
            } else if (!held && !working && Random.nextFloat() < 0.008f) {
                goal = Random.nextFloat() * roomPx
            }
        }
    }

    val walking = !held && !goal.isNaN()
    val pose = when {
        cheer > 0 -> POSE_HAPPY
        walking -> POSE_WALK
        working -> POSE_HAPPY
        tick % 2400 in 1500..1750 -> POSE_SLEEP
        tick % 700 in 0..20 -> POSE_PEEK
        else -> POSE_IDLE
    }
    val frame = (tick / 3) % PET_COLS
    val hopPx = with(density) { if (cheer > 0) 4.dp.toPx() else 0f }

    Canvas(
        Modifier
            .offset { IntOffset(x.toInt(), -hopPx.toInt()) }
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
                    onDragStart = { held = true; goal = Float.NaN },
                    onDragEnd = {
                        held = false
                        PetState.save(context, index, (x / roomPx).coerceIn(0f, 1f))
                    },
                    onDragCancel = {
                        held = false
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
        if (facing < 0) {
            scale(scaleX = -1f, scaleY = 1f, pivot = Offset(size.width / 2f, size.height / 2f)) {
                drawImage(sheetNow, src, srcSize, IntOffset.Zero, dst, filterQuality = FilterQuality.None)
            }
        } else {
            drawImage(sheetNow, src, srcSize, IntOffset.Zero, dst, filterQuality = FilterQuality.None)
        }
    }
}
