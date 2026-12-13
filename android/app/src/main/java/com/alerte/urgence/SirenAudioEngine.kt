package com.alerte.urgence

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin
import kotlin.random.Random

class SirenAudioEngine {

    private var job: Job? = null
    private var audioTrack: AudioTrack? = null

    fun start(
        minHz: Int = 800,
        maxHz: Int = 7000,
        sweepDurationMs: Long = 1400L,
        waveform: String = "sawtooth-up"
    ) {
        stop()

        val safeMin = minHz.coerceIn(50, 6950)
        val safeMax = maxHz.coerceIn(safeMin + 50, 7000)
        val sampleRate = 44100
        val bufferSamples = 2048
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
                    .setEncoding(AudioAttributes.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBufBytes)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        audioTrack = track
        track.play()

        job = CoroutineScope(Dispatchers.Default).launch {
            val pcm = ShortArray(bufferSamples)
            var phase = 0.0
            var sampleCounter = 0L
            val sweepSamples = ((sweepDurationMs.coerceIn(400L, 10000L) / 1000.0) * sampleRate).toLong()
            val randomStepSamples = (sweepSamples / 8L).coerceIn(2600L, 18000L)
            var randomFreq = ((safeMin + safeMax) / 2).toDouble()

            while (isActive) {
                for (i in pcm.indices) {
                    val cyclePos = (sampleCounter % sweepSamples).toDouble() / sweepSamples.toDouble()
                    val freq = when (waveform) {
                        "random" -> {
                            if (sampleCounter % randomStepSamples == 0L) {
                                randomFreq = safeMin + Random.nextDouble() * (safeMax - safeMin)
                            }
                            randomFreq
                        }
                        "sawtooth-up" -> safeMin + (safeMax - safeMin) * cyclePos
                        "sawtooth-down" -> safeMax - (safeMax - safeMin) * cyclePos
                        else -> {
                            val tri = if (cyclePos < 0.5) cyclePos * 2.0 else 2.0 - cyclePos * 2.0
                            safeMin + (safeMax - safeMin) * tri
                        }
                    }

                    phase += 2.0 * PI * freq / sampleRate
                    if (phase >= 2.0 * PI) phase -= 2.0 * PI

                    val signal = when (waveform) {
                        "sawtooth-up" -> (phase / PI) - 1.0
                        "sawtooth-down" -> 1.0 - (phase / PI)
                        "triangle" -> 1.0 - 2.0 * abs(phase / PI - 1.0)
                        "square" -> if (phase < PI) 0.85 else -0.85
                        "random" -> (phase / PI) - 1.0
                        else -> sin(phase) // sine
                    }

                    pcm[i] = (signal * Short.MAX_VALUE * 0.92).toInt()
                        .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()

                    sampleCounter++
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
