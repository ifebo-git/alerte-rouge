package com.alerte.urgence

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager

class VolumeOverrideManager(private val context: Context) {

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    private val prefs = context.getSharedPreferences("alerte_volume_backup", Context.MODE_PRIVATE)

    private val allManagedStreams = listOf(
        AudioManager.STREAM_ALARM,
        AudioManager.STREAM_MUSIC,
        AudioManager.STREAM_RING,
        AudioManager.STREAM_NOTIFICATION,
        AudioManager.STREAM_SYSTEM,
        AudioManager.STREAM_DTMF
    )

    private val nonRingerStreams = listOf(
        AudioManager.STREAM_ALARM,
        AudioManager.STREAM_MUSIC,
        AudioManager.STREAM_DTMF
    )

    private val ringerLinkedStreams = listOf(
        AudioManager.STREAM_SYSTEM,
        AudioManager.STREAM_NOTIFICATION,
        AudioManager.STREAM_RING
    )

    fun saveAndMaximizeAll(bypassSilentMode: Boolean, forceMax: Boolean) {
        if (!bypassSilentMode && !forceMax) return

        val alreadyBackedUp = prefs.getBoolean("has_backup", false)
        if (!alreadyBackedUp) {
            val editor = prefs.edit()
            editor.putBoolean("has_backup", true)
            editor.putInt("ringer_mode", audioManager.ringerMode)
            editor.putInt("dnd_filter", notificationManager.currentInterruptionFilter)
            allManagedStreams.forEach { stream ->
                editor.putInt("stream_$stream", audioManager.getStreamVolume(stream))
                editor.putBoolean("mute_$stream", audioManager.isStreamMute(stream))
            }
            editor.commit()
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
            allManagedStreams.forEach { stream ->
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

        val savedRinger = prefs.getInt("ringer_mode", AudioManager.RINGER_MODE_NORMAL)
        val savedDnd = prefs.getInt("dnd_filter", NotificationManager.INTERRUPTION_FILTER_ALL)

        // 1. Toujours restaurer les flux indépendants de la sonnerie (Alarme, Média, DTMF)
        nonRingerStreams.forEach { stream ->
            val savedVol = prefs.getInt("stream_$stream", -1)
            if (savedVol >= 0) {
                try {
                    val maxVol = audioManager.getStreamMaxVolume(stream)
                    audioManager.setStreamVolume(stream, savedVol.coerceIn(0, maxVol), 0)
                } catch (_: SecurityException) {
                }
            }
        }

        if (savedRinger == AudioManager.RINGER_MODE_NORMAL) {
            // 2a. Mode Normal : s'assurer que NPD est ouvert le temps de restaurer les niveaux exacts
            if (notificationManager.isNotificationPolicyAccessGranted &&
                notificationManager.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL
            ) {
                try {
                    notificationManager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
                } catch (_: SecurityException) {
                }
            }

            try {
                audioManager.ringerMode = AudioManager.RINGER_MODE_NORMAL
            } catch (_: SecurityException) {
            }

            ringerLinkedStreams.forEach { stream ->
                val savedVol = prefs.getInt("stream_$stream", -1)
                val wasMutedByDnd = savedDnd != NotificationManager.INTERRUPTION_FILTER_ALL && savedVol == 0
                if (savedVol >= 0 && !wasMutedByDnd) {
                    // Ne pas écrire 0 sur STREAM_RING si le téléphone était en mode Normal (cela basculerait en vibreur)
                    if (stream == AudioManager.STREAM_RING && savedVol == 0) return@forEach
                    try {
                        val maxVol = audioManager.getStreamMaxVolume(stream)
                        audioManager.setStreamVolume(stream, savedVol.coerceIn(0, maxVol), 0)
                    } catch (_: SecurityException) {
                    }
                }
            }
        } else {
            // 2b. Mode Vibreur ou Silencieux : restaurer le mode directement sans rehausser Ring/Notif
            try {
                audioManager.ringerMode = savedRinger
            } catch (_: SecurityException) {
            }
        }

        // 3. Restaurer le filtre Ne Pas Déranger en dernier pour qu'il s'applique par-dessus
        if (notificationManager.isNotificationPolicyAccessGranted) {
            try {
                notificationManager.setInterruptionFilter(savedDnd)
            } catch (_: SecurityException) {
            }
        }

        prefs.edit().clear().commit()
    }

    fun clearBackup() {
        prefs.edit().clear().commit()
    }
}
