package io.github.jackwener.dsh.feature.conversation

import android.content.Context
import android.graphics.BitmapFactory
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
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import io.github.jackwener.dsh.R
import kotlinx.coroutines.delay

/*
 * pet-stage: the little pixel companions of the Obsidian Prism port, but drawn from
 * pre-rendered sheets (4 species x 4 poses x 8 frames, one 100 ms tick per frame).
 * Sheets live in res/drawable-nodpi/pet_<species>.png, cell = 20 x 11 px.
 */

private val PET_SHEETS = intArrayOf(R.drawable.pet_clawd, R.drawable.pet_cat, R.drawable.pet_dragon, R.drawable.pet_whale)
private const val PET_COLS = 8
private const val PET_ROWS = 4
private const val PET_CELL_W = 20
private const val PET_CELL_H = 11
private const val PET_TICK = 100L

private const val POSE_IDLE = 0
private const val POSE_HAPPY = 1
private const val POSE_SLEEP = 2
private const val POSE_PEEK = 3

/** Where the companions stand and which one is out; kept in the same tiny prefs store as the rest of the UI. */
private object PetState {
    private var loaded = false
    var kind by mutableIntStateOf(0)
        private set
    var x by mutableFloatStateOf(-1f)
        private set

    fun load(context: Context) {
        if (loaded) return
        loaded = true
        val sp = context.getSharedPreferences("dsh-ui", Context.MODE_PRIVATE)
        kind = sp.getInt("pet_kind", 0).coerceIn(0, PET_SHEETS.lastIndex)
        x = sp.getFloat("pet_x", -1f)
    }

    fun next(context: Context) {
        kind = (kind + 1) % PET_SHEETS.size
        context.getSharedPreferences("dsh-ui", Context.MODE_PRIVATE).edit().putInt("pet_kind", kind).apply()
    }

    fun move(context: Context, value: Float) {
        x = value
        context.getSharedPreferences("dsh-ui", Context.MODE_PRIVATE).edit().putFloat("pet_x", value).apply()
    }
}

/**
 * pet-stage: one companion standing on the top edge of the composer.
 * Drag it sideways, tap it to bring out the next species.
 */
@Composable
fun PetStage(modifier: Modifier = Modifier, working: Boolean = false) {
    val context = LocalContext.current
    PetState.load(context)
    val density = LocalDensity.current
    val screenWidth = LocalConfiguration.current.screenWidthDp.dp
    val height = 38.dp
    val width = height * (PET_CELL_W.toFloat() / PET_CELL_H.toFloat())
    val sheet: ImageBitmap? = remember(PetState.kind) {
        runCatching {
            BitmapFactory.decodeResource(context.resources, PET_SHEETS[PetState.kind])?.asImageBitmap()
        }.getOrNull()
    }
    var tick by remember(PetState.kind) { mutableIntStateOf(0) }
    LaunchedEffect(PetState.kind) {
        while (true) {
            delay(PET_TICK)
            tick++
        }
    }
    val pose = when {
        working -> POSE_HAPPY
        tick % 1800 in 1200..1500 -> POSE_SLEEP
        tick % 600 in 0..18 -> POSE_HAPPY
        tick % 1200 in 700..718 -> POSE_PEEK
        else -> POSE_IDLE
    }
    val frame = (tick / 4) % PET_COLS
    val maxX = with(density) { (screenWidth - width - 16.dp).toPx() }.coerceAtLeast(0f)
    val startX = if (PetState.x < 0f) maxX * 0.72f else (PetState.x * maxX)
    var offsetX by remember { mutableFloatStateOf(startX) }
    Box(modifier.fillMaxWidth().height(height)) {
        Canvas(
            Modifier
                .offset { IntOffset(offsetX.toInt(), 0) }
                .width(width)
                .height(height)
                .pointerInput(maxX) {
                    detectDragGestures(
                        onDragEnd = { if (maxX > 0f) PetState.move(context, (offsetX / maxX).coerceIn(0f, 1f)) },
                        onDragCancel = { if (maxX > 0f) PetState.move(context, (offsetX / maxX).coerceIn(0f, 1f)) },
                    ) { change, drag ->
                        change.consume()
                        offsetX = (offsetX + drag.x).coerceIn(0f, maxX)
                    }
                }
                .pointerInput(PetState.kind) {
                    detectTapGestures(onTap = {
                        PetState.next(context)
                        offsetX = offsetX.coerceIn(0f, maxX)
                    })
                }
        ) {
            val bitmap = sheet ?: return@Canvas
            val srcW = bitmap.width / PET_COLS
            val srcH = bitmap.height / PET_ROWS
            drawImage(
                image = bitmap,
                srcOffset = IntOffset((frame % PET_COLS) * srcW, (pose % PET_ROWS) * srcH),
                srcSize = IntSize(srcW, srcH),
                dstOffset = IntOffset.Zero,
                dstSize = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
                filterQuality = FilterQuality.None,
            )
        }
    }
}
