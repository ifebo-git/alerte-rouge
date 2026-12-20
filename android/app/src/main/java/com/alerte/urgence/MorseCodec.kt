package com.alerte.urgence

import java.text.Normalizer

data class MorseStep(
    val on: Boolean,
    val durationMs: Long
)

data class DecodedMorseToken(
    val symbols: String,
    val displaySymbols: String,
    val letter: String,
    val isSpace: Boolean = false
)

data class OpticalDecoderSnapshot(
    val brightness: Int,
    val thresholdOn: Int,
    val isLightOn: Boolean,
    val hasContrast: Boolean,
    val estimatedDotMs: Int,
    val currentDisplaySymbols: String,
    val currentCandidateLetter: String,
    val tokens: List<DecodedMorseToken>,
    val decodedText: String
)

object MorseCodec {
    val CHAR_TO_MORSE: Map<Char, String> = mapOf(
        'A' to ".-", 'B' to "-...", 'C' to "-.-.", 'D' to "-..", 'E' to ".",
        'F' to "..-.", 'G' to "--.", 'H' to "....", 'I' to "..", 'J' to ".---",
        'K' to "-.-", 'L' to ".-..", 'M' to "--", 'N' to "-.", 'O' to "---",
        'P' to ".--.", 'Q' to "--.-", 'R' to ".-.", 'S' to "...", 'T' to "-",
        'U' to "..-", 'V' to "...-", 'W' to ".--", 'X' to "-..-", 'Y' to "-.--",
        'Z' to "--..",
        '0' to "-----", '1' to ".----", '2' to "..---", '3' to "...--", '4' to "....-",
        '5' to ".....", '6' to "-....", '7' to "--...", '8' to "---..", '9' to "----."
    )

    val MORSE_TO_CHAR: Map<String, Char> = CHAR_TO_MORSE.entries.associate { it.value to it.key }

    fun formatSymbols(symbols: String): String {
        return symbols.replace('.', '·').replace('-', '—')
    }

    fun normalizeText(raw: String): String {
        val expanded = raw
            .replace("œ", "OE", ignoreCase = true)
            .replace("æ", "AE", ignoreCase = true)
        val decomposed = Normalizer.normalize(expanded, Normalizer.Form.NFD)
        val noAccents = decomposed.replace(Regex("\\p{InCombiningDiacriticalMarks}+"), "")
        return noAccents
            .uppercase()
            .replace(Regex("[^A-Z0-9\\s]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    fun textToMorseDisplay(raw: String): String {
        val clean = normalizeText(raw)
        if (clean.isEmpty()) return ""
        return clean.split(" ")
            .filter { it.isNotEmpty() }
            .joinToString("   /   ") { word ->
                word.mapNotNull { ch -> CHAR_TO_MORSE[ch]?.let(::formatSymbols) }
                    .joinToString(" ")
            }
    }

    fun buildSchedule(raw: String, dotMs: Int): List<MorseStep> {
        val unit = dotMs.coerceIn(60, 800).toLong()
        val clean = normalizeText(raw).ifEmpty { "SOS" }
        val words = clean.split(" ").filter { it.isNotEmpty() }
        val steps = mutableListOf<MorseStep>()

        words.forEachIndexed { wIdx, word ->
            val letters = word.filter { CHAR_TO_MORSE.containsKey(it) }
            letters.forEachIndexed { lIdx, ch ->
                val code = CHAR_TO_MORSE[ch] ?: return@forEachIndexed
                code.forEachIndexed { sIdx, sym ->
                    steps.add(MorseStep(on = true, durationMs = if (sym == '-') unit * 3 else unit))
                    if (sIdx < code.length - 1) {
                        steps.add(MorseStep(on = false, durationMs = unit))
                    }
                }
                if (lIdx < letters.length - 1) {
                    steps.add(MorseStep(on = false, durationMs = unit * 3))
                }
            }
            if (wIdx < words.size - 1) {
                steps.add(MorseStep(on = false, durationMs = unit * 7))
            }
        }

        if (steps.isEmpty()) {
            return buildSchedule("SOS", dotMs)
        }

        steps.add(MorseStep(on = false, durationMs = unit * 7))
        return steps
    }

    fun decodeSymbols(symbols: String): String {
        if (symbols.isEmpty()) return ""
        return MORSE_TO_CHAR[symbols]?.toString() ?: "?"
    }
}

class OpticalMorseDecoder {

    enum class Sensitivity { AUTO, HIGH, MEDIUM, LOW }

    private data class Sample(val timeMs: Long, val value: Float)

    private val samples = ArrayDeque<Sample>()
    private val pulseDurations = ArrayDeque<Long>()
    private val tokens = mutableListOf<DecodedMorseToken>()

    private var isLightOn = false
    private var lastTransitionMs = 0L
    private var spaceInsertedForGap = false
    private var sensitivity = Sensitivity.AUTO
    private var fixedDotMs: Int? = null
    private var estimatedDotMs = 200f
    private var currentSymbols = ""

    fun configure(sensitivity: Sensitivity, fixedDotMs: Int?) {
        this.sensitivity = sensitivity
        this.fixedDotMs = fixedDotMs
        if (fixedDotMs != null) {
            this.estimatedDotMs = fixedDotMs.toFloat()
        }
    }

    fun reset() {
        samples.clear()
        pulseDurations.clear()
        tokens.clear()
        isLightOn = false
        lastTransitionMs = 0L
        spaceInsertedForGap = false
        currentSymbols = ""
        estimatedDotMs = fixedDotMs?.toFloat() ?: 200f
    }

    fun feedSample(brightness: Float, nowMs: Long): OpticalDecoderSnapshot {
        val safeVal = brightness.coerceIn(0f, 255f)
        if (lastTransitionMs == 0L) lastTransitionMs = nowMs

        samples.addLast(Sample(nowMs, safeVal))
        val cutoff = nowMs - 4500L
        while (samples.isNotEmpty() && samples.first().timeMs < cutoff) {
            samples.removeFirst()
        }

        var minB = 255f
        var maxB = 0f
        for (s in samples) {
            if (s.value < minB) minB = s.value
            if (s.value > maxB) maxB = s.value
        }

        val range = maxB - minB
        val minRequiredRange = when (sensitivity) {
            Sensitivity.HIGH -> 14f
            Sensitivity.MEDIUM -> 26f
            Sensitivity.LOW -> 45f
            Sensitivity.AUTO -> 22f
        }
        val onRatio = when (sensitivity) {
            Sensitivity.HIGH -> 0.50f
            Sensitivity.MEDIUM -> 0.60f
            Sensitivity.LOW -> 0.68f
            Sensitivity.AUTO -> 0.58f
        }
        val offRatio = when (sensitivity) {
            Sensitivity.HIGH -> 0.32f
            Sensitivity.MEDIUM -> 0.40f
            Sensitivity.LOW -> 0.46f
            Sensitivity.AUTO -> 0.38f
        }

        val hasContrast = range >= minRequiredRange
        val thresholdOn = minB + range * onRatio
        val thresholdOff = minB + range * offRatio
        val unit = fixedDotMs?.toFloat() ?: estimatedDotMs

        if (hasContrast) {
            if (!isLightOn && safeVal >= thresholdOn) {
                val offDur = nowMs - lastTransitionMs
                if (currentSymbols.isNotEmpty() && offDur >= unit * 2.1f) {
                    flushCurrentLetter()
                }
                if (tokens.isNotEmpty() &&
                    !spaceInsertedForGap &&
                    offDur >= unit * 5.2f &&
                    !tokens.last().isSpace
                ) {
                    tokens.add(DecodedMorseToken(" ", "␣", " ", isSpace = true))
                    spaceInsertedForGap = true
                }
                isLightOn = true
                lastTransitionMs = nowMs
            } else if (isLightOn && safeVal <= thresholdOff) {
                val onDur = nowMs - lastTransitionMs
                isLightOn = false
                lastTransitionMs = nowMs
                spaceInsertedForGap = false
                if (onDur in 35L..3500L) {
                    registerPulse(onDur)
                }
            }
        }

        if (!isLightOn) {
            val darkDur = nowMs - lastTransitionMs
            if (currentSymbols.isNotEmpty() && darkDur >= unit * 2.4f) {
                flushCurrentLetter()
            }
            if (currentSymbols.isEmpty() &&
                tokens.isNotEmpty() &&
                !spaceInsertedForGap &&
                darkDur >= unit * 6.0f &&
                !tokens.last().isSpace
            ) {
                tokens.add(DecodedMorseToken(" ", "␣", " ", isSpace = true))
                spaceInsertedForGap = true
            }
        }

        val decodedText = tokens.joinToString("") { it.letter }

        return OpticalDecoderSnapshot(
            brightness = safeVal.toInt(),
            thresholdOn = thresholdOn.toInt(),
            isLightOn = isLightOn,
            hasContrast = hasContrast,
            estimatedDotMs = (fixedDotMs ?: estimatedDotMs.toInt()),
            currentDisplaySymbols = MorseCodec.formatSymbols(currentSymbols),
            currentCandidateLetter = MorseCodec.decodeSymbols(currentSymbols),
            tokens = tokens.toList(),
            decodedText = decodedText
        )
    }

    private fun registerPulse(onDur: Long) {
        if (fixedDotMs == null) {
            pulseDurations.addLast(onDur)
            if (pulseDurations.size > 18) pulseDurations.removeFirst()

            if (pulseDurations.size >= 2) {
                val sorted = pulseDurations.sorted()
                val shortest = sorted.first()
                val longest = sorted.last()
                if (longest > shortest * 1.9f) {
                    val split = (shortest + longest) * 0.45f
                    val dots = sorted.filter { it <= split }
                    if (dots.isNotEmpty()) {
                        val avgDot = dots.average().toFloat()
                        estimatedDotMs = (estimatedDotMs * 0.4f + avgDot * 0.6f).coerceIn(70f, 550f)
                    }
                }
            }
        }

        val unit = fixedDotMs?.toFloat() ?: estimatedDotMs
        val isDash = onDur >= unit * 2.0f
        if (currentSymbols.length < 8) {
            currentSymbols += if (isDash) '-' else '.'
        }
    }

    private fun flushCurrentLetter() {
        if (currentSymbols.isEmpty()) return
        val symbols = currentSymbols
        val letter = MorseCodec.decodeSymbols(symbols)
        tokens.add(
            DecodedMorseToken(
                symbols = symbols,
                displaySymbols = MorseCodec.formatSymbols(symbols),
                letter = letter
            )
        )
        if (tokens.size > 120) {
            tokens.removeAt(0)
        }
        currentSymbols = ""
    }
}
