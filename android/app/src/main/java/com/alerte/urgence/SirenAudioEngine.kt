package com.alerte.urgence

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.random.Random

class SirenAudioEngine {

    private var job: Job? = null
    private var audioTrack: AudioTrack? = null

    fun start(
        minHz: Int = 800,
        maxHz: Int = 7000,
        sweepDurationMs: Long = 1400L,
        waveform: String = "sawtooth-up",
        volumePercent: Int = 100
    ) {
        stop()

        val safeMin = minHz.coerceIn(50, 6950)
        val safeMax = maxHz.coerceIn(safeMin + 50, 7000)
        val sampleRate = AudioTrack.getNativeOutputSampleRate(AudioManager.STREAM_ALARM)
            .coerceIn(44100, 48000)
        val bufferSamples = 1024
        val minBufBytes = AudioTrack.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(bufferSamples * 2)

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBufBytes)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        audioTrack = track
        track.play()

        val normalizedVol = volumePercent.coerceIn(10, 100) / 100.0
        val gain = normalizedVol.pow(1.5) * 0.90

        job = CoroutineScope(Dispatchers.Default).launch {
            val pcm = ShortArray(bufferSamples)
            var phase = 0.0
            var sampleCounter = 0L
            val sweepSamples = ((sweepDurationMs.coerceIn(400L, 10000L) / 1000.0) * sampleRate).toLong()
            val randomStepSamples = (sweepSamples / 6L).coerceIn(
                (sampleRate * 0.09).toLong(),
                (sampleRate * 0.80).toLong()
            )
            val fadeInSamples = (sampleRate * 0.015).toLong().coerceAtLeast(1L)
            var randomFreq = ((safeMin + safeMax) / 2).toDouble()

            while (isActive) {
                for (i in pcm.indices) {
                    val cyclePos = (sampleCounter % sweepSamples).toDouble() / sweepSamples.toDouble()
                    val freq = when (waveform) {
                        // Signal carré : uniquement 2 tons clairs (fréquence basse et fréquence haute)
                        "square" -> if (cyclePos < 0.5) safeMin.toDouble() else safeMax.toDouble()
                        "random" -> {
                            if (sampleCounter % randomStepSamples == 0L) {
                                randomFreq = safeMin + Random.nextDouble() * (safeMax - safeMin)
                            }
                            randomFreq
                        }
                        "sawtooth-up" -> safeMin + (safeMax - safeMin) * cyclePos
                        "sawtooth-down" -> safeMax - (safeMax - safeMin) * cyclePos
                        "sine" -> {
                            val sineMod = 0.5 - 0.5 * cos(2.0 * PI * cyclePos)
                            safeMin + (safeMax - safeMin) * sineMod
                        }
                        else -> {
                            val tri = if (cyclePos < 0.5) cyclePos * 2.0 else 2.0 - cyclePos * 2.0
                            safeMin + (safeMax - safeMin) * tri
                        }
                    }

                    phase += 2.0 * PI * freq / sampleRate
                    if (phase >= 2.0 * PI) phase -= 2.0 * PI

                    // Porteuse sinusoïdale pure pour une fréquence nette et claire sans distorsion ni aliasing
                    val env = if (sampleCounter < fadeInSamples) {
                        sampleCounter.toDouble() / fadeInSamples.toDouble()
                    } else {
                        1.0
                    }
                    val sampleVal = sin(phase) * gain * env

                    pcm[i] = (sampleVal * Short.MAX_VALUE).toInt()
                        .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()

                    sampleCounter++
                }
                track.write(pcm, 0, pcm.size)
            }
        }
    }

    fun startMorse(
        highHz: Int = 7000,
        message: String = "SOS",
        dotMs: Int = 200,
        volumePercent: Int = 100
    ) {
        stop()

        val safeHighHz = highHz.coerceIn(50, 7000).toDouble()
        val steps = MorseCodec.buildSchedule(message, dotMs)
        if (steps.isEmpty()) return

        val sampleRate = AudioTrack.getNativeOutputSampleRate(AudioManager.STREAM_ALARM)
            .coerceIn(44100, 48000)
        val bufferSamples = 1024
        val minBufBytes = AudioTrack.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(bufferSamples * 2)

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBufBytes)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        audioTrack = track
        track.play()

        val normalizedVol = volumePercent.coerceIn(10, 100) / 100.0
        val gain = normalizedVol.pow(1.5) * 0.90
        val fadeSamples = (sampleRate * 0.006).toLong().coerceAtLeast(1L)

        // Precompute step boundaries in samples so Morse timing stays exact
        val stepSampleCounts = steps.map { step ->
            (step.durationMs.coerceAtLeast(20L) / 1000.0 * sampleRate).toLong().coerceAtLeast(1L)
        }

        job = CoroutineScope(Dispatchers.Default).launch {
            val pcm = ShortArray(bufferSamples)
            var phase = 0.0
            var stepIdx = 0
            var stepOffset = 0L
            var env = 0.0

            while (isActive) {
                for (i in pcm.indices) {
                    val step = steps[stepIdx]
                    val targetEnv = if (step.on) 1.0 else 0.0
                    val rampStep = 1.0 / fadeSamples.toDouble()
                    env = when {
                        env < targetEnv -> (env + rampStep).coerceAtMost(1.0)
                        env > targetEnv -> (env - rampStep).coerceAtLeast(0.0)
                        else -> env
                    }

                    // Fréquence haute uniquement (porteuse sinusoïdale pure)
                    phase += 2.0 * PI * safeHighHz / sampleRate
                    if (phase >= 2.0 * PI) phase -= 2.0 * PI

                    val sampleVal = sin(phase) * gain * env
                    pcm[i] = (sampleVal * Short.MAX_VALUE).toInt()
                        .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()

                    stepOffset++
                    if (stepOffset >= stepSampleCounts[stepIdx]) {
                        stepOffset = 0L
                        stepIdx = (stepIdx + 1) % steps.size
                    }
                }
                track.write(pcm, 0, pcm.size)
            }
        }
    }

    fun stop() {
        job?.cancel()
        job = null
        try {
            audioTrack?.pause()
            audioTrack?.flush()
            audioTrack?.stop()
            audioTrack?.release()
        } catch (_: IllegalStateException) {
        }
        audioTrack = null
    }
}
