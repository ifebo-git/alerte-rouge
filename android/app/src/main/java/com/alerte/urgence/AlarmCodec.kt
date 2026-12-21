package com.alerte.urgence

import java.math.BigInteger
import kotlin.math.abs

sealed class DecodeAlarmResult {
    data class Success(val settings: AlarmSettings) : DecodeAlarmResult()
    data class Error(val message: String) : DecodeAlarmResult()
}

object AlarmCodec {
    const val CODE_LENGTH = 14
    private const val BASE36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    private val BIG_36 = BigInteger.valueOf(36L)
    private val BIG_FF = BigInteger.valueOf(0xFFL)

    private val ALARM_IDS = AlarmSettings.PROFILES.map { it.id }
    private val AUTO_ACK_VALUES = listOf(0, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240, 300)
    private val COLOR_MODES = listOf("color-white", "color-black", "solid-color")
    private val SCREEN_HZ_VALUES = listOf(0.5f, 1f, 2f, 3f, 4f, 5f, 6f, 8f, 10f, 12f, 15f, 20f)
    private val ORIENTATIONS = listOf("0", "180", "-90", "90")
    private val FIT_MODES = listOf("single-line", "multi-line")
    private val WAVEFORMS = listOf("sawtooth-up", "sawtooth-down", "triangle", "square", "sine", "random")
    private val SIREN_FREQ_VALUES = listOf(
        50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500,
        2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000
    )
    private val MIN_HZ_VALUES = SIREN_FREQ_VALUES.filter { it < 7000 }
    private val SIREN_DUR_MS_VALUES = listOf(
        400L, 600L, 800L, 1000L, 1400L, 2000L, 3000L, 4000L, 5000L, 6000L, 8000L, 10000L
    )
    private val SIREN_VOL_VALUES = listOf(10, 20, 30, 40, 50, 60, 70, 80, 90, 100)
    private val VIBRATIONS = listOf("continuous", "pulse-fast", "pulse-slow", "sos", "double-beat", "morse")
    private val TORCH_HZ_VALUES = listOf(0.5f, 1f, 2f, 3f, 4f, 5f, 6f, 8f, 10f, 12f, 15f)
    private val MORSE_DOT_VALUES = listOf(80, 120, 150, 200, 250, 300, 400, 500)

    private fun closestIntIndex(values: List<Int>, target: Int): Int {
        var bestIdx = 0
        var bestDiff = Int.MAX_VALUE
        values.forEachIndexed { i, v ->
            val diff = abs(v - target)
            if (diff < bestDiff) {
                bestDiff = diff
                bestIdx = i
            }
        }
        return bestIdx
    }

    private fun closestLongIndex(values: List<Long>, target: Long): Int {
        var bestIdx = 0
        var bestDiff = Long.MAX_VALUE
        values.forEachIndexed { i, v ->
            val diff = abs(v - target)
            if (diff < bestDiff) {
                bestDiff = diff
                bestIdx = i
            }
        }
        return bestIdx
    }

    private fun closestFloatIndex(values: List<Float>, target: Float): Int {
        var bestIdx = 0
        var bestDiff = Float.MAX_VALUE
        values.forEachIndexed { i, v ->
            val diff = abs(v - target)
            if (diff < bestDiff) {
                bestDiff = diff
                bestIdx = i
            }
        }
        return bestIdx
    }

    private fun computeChecksum(payload: BigInteger): Int {
        var sum = 0
        for (i in 0 until 8) {
            val byteVal = payload.shiftRight(i * 8).and(BIG_FF).toInt()
            sum = (sum + byteVal * (i + 1) + 0x5A) and 0xFF
        }
        return sum
    }

    private fun toBase36Fixed(value: BigInteger, length: Int): String {
        var v = value
        val chars = CharArray(length)
        for (i in length - 1 downTo 0) {
            val divRem = v.divideAndRemainder(BIG_36)
            chars[i] = BASE36[divRem[1].toInt()]
            v = divRem[0]
        }
        return String(chars)
    }

    private fun fromBase36(text: String): BigInteger? {
        var acc = BigInteger.ZERO
        for (ch in text) {
            val idx = BASE36.indexOf(ch)
            if (idx < 0) return null
            acc = acc.multiply(BIG_36).add(BigInteger.valueOf(idx.toLong()))
        }
        return acc
    }

    fun encode(s: AlarmSettings): String {
        val theme = AlarmSettings.themeFor(s.alarmId)
        val defaultNorm = MorseCodec.normalizeText(theme.defaultMessage)
        val customNorm = MorseCodec.normalizeText(s.alertText)
        val hasCustomMsg = customNorm.isNotEmpty() && customNorm != defaultNorm

        var payload = BigInteger.ZERO
        fun push(value: Int, bits: Int) {
            val mask = (1L shl bits) - 1L
            payload = payload.shiftLeft(bits).or(BigInteger.valueOf(value.toLong() and mask))
        }

        push(ALARM_IDS.indexOf(theme.id).coerceAtLeast(0), 4)
        push(if (s.active) 1 else 0, 1)
        push(closestIntIndex(AUTO_ACK_VALUES, s.autoAckSeconds), 4)
        push(if (s.screenFlashEnabled) 1 else 0, 1)
        push(COLOR_MODES.indexOf(s.screenColorMode).coerceAtLeast(0), 2)
        push(closestFloatIndex(SCREEN_HZ_VALUES, s.screenFlashHz), 4)
        push(if (s.screenMorseEnabled) 1 else 0, 1)
        push(if (s.screenMaxBrightness) 1 else 0, 1)
        push(if (s.showAlertText) 1 else 0, 1)
        push(ORIENTATIONS.indexOf(s.textOrientation).coerceAtLeast(0), 2)
        push(FIT_MODES.indexOf(s.textFitMode).coerceAtLeast(0), 1)
        push(if (s.sirenEnabled) 1 else 0, 1)
        push(if (s.sirenMorseEnabled) 1 else 0, 1)
        push(WAVEFORMS.indexOf(s.sirenWaveform).coerceAtLeast(0), 3)
        push(closestIntIndex(MIN_HZ_VALUES, s.sirenMinHz), 5)
        push(closestIntIndex(SIREN_FREQ_VALUES, s.sirenMaxHz), 5)
        push(closestLongIndex(SIREN_DUR_MS_VALUES, s.sirenSweepMs), 4)
        push(closestIntIndex(SIREN_VOL_VALUES, s.sirenVolume), 4)
        push(if (s.forceMaxVolume) 1 else 0, 1)
        push(if (s.bypassSilentMode) 1 else 0, 1)
        push(if (s.restoreVolumeOnAck) 1 else 0, 1)
        push(if (s.vibrationEnabled) 1 else 0, 1)
        push(VIBRATIONS.indexOf(s.vibrationType).coerceAtLeast(0), 3)
        push(if (s.torchEnabled) 1 else 0, 1)
        push(if (s.syncTorchWithScreen) 1 else 0, 1)
        push(closestFloatIndex(TORCH_HZ_VALUES, s.torchFlashHz), 4)
        push(if (s.torchMorseEnabled) 1 else 0, 1)
        push(closestIntIndex(MORSE_DOT_VALUES, s.morseDotMs), 3)
        push(if (hasCustomMsg) 1 else 0, 1)

        val checksum = computeChecksum(payload)
        val full = payload.shiftLeft(8).or(BigInteger.valueOf(checksum.toLong()))
        val baseCode = toBase36Fixed(full, CODE_LENGTH)
        return if (hasCustomMsg) "$baseCode $customNorm" else baseCode
    }

    fun decode(rawInput: String): DecodeAlarmResult {
        val cleaned = rawInput.trim().uppercase().replace(Regex("\\s+"), " ")
        if (cleaned.isEmpty()) {
            return DecodeAlarmResult.Error("Code vide. Collez un code d'alarme à $CODE_LENGTH caractères.")
        }

        val spaceIdx = cleaned.indexOf(' ')
        val codePart = if (spaceIdx >= 0) cleaned.substring(0, spaceIdx) else cleaned
        val msgPart = if (spaceIdx >= 0) MorseCodec.normalizeText(cleaned.substring(spaceIdx + 1)) else ""

        if (codePart.length != CODE_LENGTH) {
            return DecodeAlarmResult.Error(
                "Longueur invalide (${codePart.length} car. au lieu de $CODE_LENGTH)."
            )
        }

        val full = fromBase36(codePart)
            ?: return DecodeAlarmResult.Error("Caractères invalides. Utilisez uniquement A–Z et 0–9.")

        val checksum = full.and(BIG_FF).toInt()
        var payload = full.shiftRight(8)

        if (computeChecksum(payload) != checksum) {
            return DecodeAlarmResult.Error("Code invalide ou corrompu (somme de contrôle incorrecte).")
        }

        fun pop(bits: Int): Int {
            val mask = BigInteger.valueOf((1L shl bits) - 1L)
            val value = payload.and(mask).toInt()
            payload = payload.shiftRight(bits)
            return value
        }

        val hasCustomMsg = pop(1) == 1
        val morseDotIdx = pop(3)
        val torchMorseEnabled = pop(1) == 1
        val torchHzIdx = pop(4)
        val syncTorchWithScreen = pop(1) == 1
        val torchEnabled = pop(1) == 1
        val vibIdx = pop(3)
        val vibrationEnabled = pop(1) == 1
        val restoreVolumeOnAck = pop(1) == 1
        val bypassSilentMode = pop(1) == 1
        val forceMaxVolume = pop(1) == 1
        val sirenVolIdx = pop(4)
        val sirenDurIdx = pop(4)
        val maxHzIdx = pop(5)
        val minHzIdx = pop(5)
        val waveIdx = pop(3)
        val sirenMorseEnabled = pop(1) == 1
        val sirenEnabled = pop(1) == 1
        val fitIdx = pop(1)
        val orientIdx = pop(2)
        val showAlertText = pop(1) == 1
        val screenMaxBrightness = pop(1) == 1
        val screenMorseEnabled = pop(1) == 1
        val screenHzIdx = pop(4)
        val colorIdx = pop(2)
        val screenFlashEnabled = pop(1) == 1
        val autoAckIdx = pop(4)
        val active = pop(1) == 1
        val alarmIdx = pop(4)

        if (alarmIdx >= ALARM_IDS.size ||
            autoAckIdx >= AUTO_ACK_VALUES.size ||
            colorIdx >= COLOR_MODES.size ||
            screenHzIdx >= SCREEN_HZ_VALUES.size ||
            orientIdx >= ORIENTATIONS.size ||
            fitIdx >= FIT_MODES.size ||
            waveIdx >= WAVEFORMS.size ||
            minHzIdx >= MIN_HZ_VALUES.size ||
            maxHzIdx >= SIREN_FREQ_VALUES.size ||
            sirenDurIdx >= SIREN_DUR_MS_VALUES.size ||
            sirenVolIdx >= SIREN_VOL_VALUES.size ||
            vibIdx >= VIBRATIONS.size ||
            torchHzIdx >= TORCH_HZ_VALUES.size ||
            morseDotIdx >= MORSE_DOT_VALUES.size
        ) {
            return DecodeAlarmResult.Error("Code hors limites pour cette version.")
        }

        val alarmId = ALARM_IDS[alarmIdx]
        val theme = AlarmSettings.themeFor(alarmId)
        val minHz = MIN_HZ_VALUES[minHzIdx]
        val rawMaxHz = SIREN_FREQ_VALUES[maxHzIdx]
        val maxHz = if (rawMaxHz > minHz) rawMaxHz else (minHz + 100).coerceAtMost(7000)
        val alertText = if (hasCustomMsg && msgPart.isNotEmpty()) msgPart else theme.defaultMessage

        return DecodeAlarmResult.Success(
            AlarmSettings(
                alarmId = alarmId,
                active = active,
                screenFlashEnabled = screenFlashEnabled,
                screenFlashHz = SCREEN_HZ_VALUES[screenHzIdx],
                screenColorMode = COLOR_MODES[colorIdx],
                screenMaxBrightness = screenMaxBrightness,
                showAlertText = showAlertText,
                alertText = alertText,
                textOrientation = ORIENTATIONS[orientIdx],
                textFitMode = FIT_MODES[fitIdx],
                sirenEnabled = sirenEnabled,
                sirenMorseEnabled = sirenMorseEnabled,
                sirenMinHz = minHz,
                sirenMaxHz = maxHz,
                sirenSweepMs = SIREN_DUR_MS_VALUES[sirenDurIdx],
                sirenWaveform = WAVEFORMS[waveIdx],
                sirenVolume = SIREN_VOL_VALUES[sirenVolIdx],
                forceMaxVolume = forceMaxVolume,
                bypassSilentMode = bypassSilentMode,
                restoreVolumeOnAck = restoreVolumeOnAck,
                vibrationEnabled = vibrationEnabled,
                vibrationType = VIBRATIONS[vibIdx],
                torchEnabled = torchEnabled,
                syncTorchWithScreen = syncTorchWithScreen,
                torchFlashHz = TORCH_HZ_VALUES[torchHzIdx],
                torchMorseEnabled = torchMorseEnabled,
                morseDotMs = MORSE_DOT_VALUES[morseDotIdx],
                autoAckSeconds = AUTO_ACK_VALUES[autoAckIdx]
            )
        )
    }
}
