package com.alerte.urgence

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager

class VolumeOverrideManager(private val context: Context) {

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    private val prefs = context.getSharedPreferences("alerte_volume_backup", Context.MODE_PRIVATE)

    private val managedStreams = listOf(
        AudioManager.STREAM_ALARM,
        AudioManager.STREAM_RING,
        AudioManager.STREAM_MUSIC,
        AudioManager.STREAM_NOTIFICATION,
        AudioManager.STREAM_SYSTEM
    )

    fun saveAndMaximizeAll(bypassSilentMode: Boolean, forceMax: Boolean) {
        val alreadyBackedUp = prefs.getBoolean("has_backup", false)
        if (!alreadyBackedUp) {
            val editor = prefs.edit()
            editor.putBoolean("has_backup", true)
            editor.putInt("ringer_mode", audioManager.ringerMode)
            editor.putInt("dnd_filter", notificationManager.currentInterruptionFilter)
            managedStreams.forEach { stream ->
                editor.putInt("stream_$stream", audioManager.getStreamVolume(stream))
            }
            editor.apply()
        }

        if (bypassSilentMode && notificationManager.isNotificationPolicyAccessGranted) {
            try {
                notificationManager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
            } catch (_: SecurityException) {
            }
        }

        if (bypassSilentMode) {
            try {
                audioManager.ringerMode = AudioManager.RINGER_MODE_NORMAL
            } catch (_: SecurityException) {
            }
        }

        if (forceMax) {
            managedStreams.forEach { stream ->
                try {
                    val maxVol = audioManager.getStreamMaxVolume(stream)
                    audioManager.setStreamVolume(stream, maxVol, 0)
                } catch (_: SecurityException) {
                }
            }
        }
    }

    fun restoreInitialVolumes() {
        if (!prefs.getBoolean("has_backup", false)) return

        managedStreams.forEach { stream ->
            val savedVol = prefs.getInt("stream_$stream", -1)
            if (savedVol >= 0) {
                try {
                    val maxVol = audioManager.getStreamMaxVolume(stream)
                    audioManager.setStreamVolume(stream, savedVol.coerceIn(0, maxVol), 0)
                } catch (_: SecurityException) {
                }
            }
        }

        val savedRinger = prefs.getInt("ringer_mode", AudioManager.RINGER_MODE_NORMAL)
        try {
            audioManager.ringerMode = savedRinger
        } catch (_: SecurityException) {
        }

        val savedDnd = prefs.getInt("dnd_filter", NotificationManager.INTERRUPTION_FILTER_ALL)
        if (notificationManager.isNotificationPolicyAccessGranted) {
            try {
                notificationManager.setInterruptionFilter(savedDnd)
            } catch (_: SecurityException) {
            }
        }

        prefs.edit().clear().apply()
    }
}
