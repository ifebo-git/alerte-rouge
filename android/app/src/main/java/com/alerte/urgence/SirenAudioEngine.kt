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
import kotlin.math.sin

class SirenAudioEngine {

    private var job: Job? = null
    private var audioTrack: AudioTrack? = null

    fun start(minHz: Int = 800, maxHz: Int = 7000, sweepDurationMs: Long = 1400L) {
        stop()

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

        job = CoroutineScope(Dispatchers.Default).launch {
            val pcm = ShortArray(bufferSamples)
            var phase = 0.0
            var sampleCounter = 0L
            val sweepSamples = ((sweepDurationMs.coerceAtLeast(250L) / 1000.0) * sampleRate).toLong()

            while (isActive) {
                for (i in pcm.indices) {
                    val cyclePos = (sampleCounter % sweepSamples).toDouble() / sweepSamples.toDouble()
                    val triangle = if (cyclePos < 0.5) cyclePos * 2.0 else 2.0 - cyclePos * 2.0
                    val freq = minHz + (maxHz - minHz) * triangle

                    phase += 2.0 * PI * freq / sampleRate
                    if (phase >= 2.0 * PI) phase -= 2.0 * PI

                    val signal = (0.78 * sin(phase) + 0.22 * sin(phase * 2.0))
                    pcm[i] = (signal * Short.MAX_VALUE).toInt()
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
