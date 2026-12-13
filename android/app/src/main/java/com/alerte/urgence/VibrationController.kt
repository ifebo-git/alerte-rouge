package com.alerte.urgence

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

class VibrationController(private val context: Context) {

    private fun getVibrator(): Vibrator? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }
        } catch (_: Exception) {
            null
        }
    }

    fun start(type: String) {
        stop()
        val vibrator = getVibrator() ?: return
        if (!vibrator.hasVibrator()) return

        val timings = when (type) {
            "continuous" -> longArrayOf(0, 1000, 50)
            "pulse-slow" -> longArrayOf(0, 600, 400)
            "sos" -> longArrayOf(0, 150, 100, 150, 100, 150, 250, 400, 100, 400, 100, 400, 250, 150, 100, 150, 100, 150, 500)
            "double-beat" -> longArrayOf(0, 160, 100, 160, 520)
            else -> longArrayOf(0, 180, 120) // pulse-fast
        }

        try {
            vibrator.vibrate(VibrationEffect.createWaveform(timings, 0))
        } catch (_: Exception) {
        }
    }

    fun stop() {
        try {
            getVibrator()?.cancel()
        } catch (_: Exception) {
        }
    }
}
