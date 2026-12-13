package com.alerte.urgence

import android.content.Context

data class AlarmSettings(
    val sirenEnabled: Boolean = true,
    val sirenMinHz: Int = 800,
    val sirenMaxHz: Int = 7000,
    val sirenSweepMs: Long = 1400L,
    val screenFlashEnabled: Boolean = true,
    val screenColorMode: String = "red-white",
    val screenFlashHz: Float = 6f,
    val screenMaxBrightness: Boolean = true,
    val torchEnabled: Boolean = true,
    val syncTorchWithScreen: Boolean = false,
    val torchFlashHz: Float = 5f,
    val showAlertText: Boolean = true,
    val alertText: String = "Alerte",
    val forceMaxVolume: Boolean = true,
    val restoreVolumeOnAck: Boolean = true,
    val bypassSilentMode: Boolean = true
) {
    companion object {
        private const val PREFS = "alerte_rouge_settings"

        fun load(context: Context): AlarmSettings {
            val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            return AlarmSettings(
                sirenEnabled = p.getBoolean("sirenEnabled", true),
                sirenMinHz = p.getInt("sirenMinHz", 800),
                sirenMaxHz = p.getInt("sirenMaxHz", 7000),
                sirenSweepMs = p.getLong("sirenSweepMs", 1400L),
                screenFlashEnabled = p.getBoolean("screenFlashEnabled", true),
                screenColorMode = p.getString("screenColorMode", "red-white") ?: "red-white",
                screenFlashHz = p.getFloat("screenFlashHz", 6f),
                screenMaxBrightness = p.getBoolean("screenMaxBrightness", true),
                torchEnabled = p.getBoolean("torchEnabled", true),
                syncTorchWithScreen = p.getBoolean("syncTorchWithScreen", false),
                torchFlashHz = p.getFloat("torchFlashHz", 5f),
                showAlertText = p.getBoolean("showAlertText", true),
                alertText = p.getString("alertText", "Alerte") ?: "Alerte",
                forceMaxVolume = p.getBoolean("forceMaxVolume", true),
                restoreVolumeOnAck = p.getBoolean("restoreVolumeOnAck", true),
                bypassSilentMode = p.getBoolean("bypassSilentMode", true)
            )
        }

        fun save(context: Context, s: AlarmSettings) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean("sirenEnabled", s.sirenEnabled)
                .putInt("sirenMinHz", s.sirenMinHz)
                .putInt("sirenMaxHz", s.sirenMaxHz)
                .putLong("sirenSweepMs", s.sirenSweepMs)
                .putBoolean("screenFlashEnabled", s.screenFlashEnabled)
                .putString("screenColorMode", s.screenColorMode)
                .putFloat("screenFlashHz", s.screenFlashHz)
                .putBoolean("screenMaxBrightness", s.screenMaxBrightness)
                .putBoolean("torchEnabled", s.torchEnabled)
                .putBoolean("syncTorchWithScreen", s.syncTorchWithScreen)
                .putFloat("torchFlashHz", s.torchFlashHz)
                .putBoolean("showAlertText", s.showAlertText)
                .putString("alertText", s.alertText)
                .putBoolean("forceMaxVolume", s.forceMaxVolume)
                .putBoolean("restoreVolumeOnAck", s.restoreVolumeOnAck)
                .putBoolean("bypassSilentMode", s.bypassSilentMode)
                .apply()
        }
    }
}
