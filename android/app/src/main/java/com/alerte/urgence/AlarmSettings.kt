package com.alerte.urgence

import android.content.Context
import android.graphics.Color

data class AlarmProfileTheme(
    val id: String,
    val label: String,
    val shortLabel: String,
    val colorHex: String,
    val textOnColorHex: String,
    val defaultMessage: String,
    val defaultActive: Boolean
) {
    val colorInt: Int get() = Color.parseColor(colorHex)
    val textOnColorInt: Int get() = Color.parseColor(textOnColorHex)
}

data class AlarmSettings(
    val alarmId: String = "rouge",
    val active: Boolean = true,
    val sirenEnabled: Boolean = true,
    val sirenMinHz: Int = 800,
    val sirenMaxHz: Int = 7000,
    val sirenSweepMs: Long = 1400L,
    val sirenWaveform: String = "sawtooth-up",
    val sirenVolume: Int = 100,
    val screenFlashEnabled: Boolean = true,
    val screenColorMode: String = "color-white",
    val screenFlashHz: Float = 6f,
    val screenMaxBrightness: Boolean = true,
    val showAlertText: Boolean = true,
    val alertText: String = "Alerte",
    val textOrientation: String = "0",
    val textFitMode: String = "single-line",
    val vibrationEnabled: Boolean = true,
    val vibrationType: String = "pulse-fast",
    val torchEnabled: Boolean = true,
    val syncTorchWithScreen: Boolean = false,
    val torchFlashHz: Float = 5f,
    val forceMaxVolume: Boolean = true,
    val restoreVolumeOnAck: Boolean = true,
    val bypassSilentMode: Boolean = true,
    val screenMorseEnabled: Boolean = false,
    val torchMorseEnabled: Boolean = false,
    val sirenMorseEnabled: Boolean = false,
    val morseDotMs: Int = 200,
    val autoAckSeconds: Int = 0
) {
    companion object {
        private const val PREFS = "alerte_rouge_profiles_v2"

        val PROFILES = listOf(
            AlarmProfileTheme("jaune", "Alarme Jaune", "Jaune", "#EAB308", "#0B0D11", "Alerte Jaune", true),
            AlarmProfileTheme("orange", "Alarme Orange", "Orange", "#EA580C", "#FFFFFF", "Alerte Orange", true),
            AlarmProfileTheme("rouge", "Alarme Rouge", "Rouge", "#DC2626", "#FFFFFF", "Alerte", true),
            AlarmProfileTheme("magenta", "Alarme Magenta", "Magenta", "#C026D3", "#FFFFFF", "Alerte Magenta", true),
            AlarmProfileTheme("bleue", "Alarme Bleue", "Bleue", "#2563EB", "#FFFFFF", "Alerte Bleue", true),
            AlarmProfileTheme("verte", "Alarme Verte", "Verte", "#16A34A", "#FFFFFF", "Alerte Verte", false),
            AlarmProfileTheme("cyan", "Alarme Cyan", "Cyan", "#06B6D4", "#0B0D11", "Alerte Cyan", false),
            AlarmProfileTheme("violette", "Alarme Violette", "Violette", "#7C3AED", "#FFFFFF", "Alerte Violette", false),
            AlarmProfileTheme("rose", "Alarme Rose", "Rose", "#EC4899", "#FFFFFF", "Alerte Rose", false),
            AlarmProfileTheme("blanche", "Alarme Blanche", "Blanche", "#F8FAFC", "#0B0D11", "Alerte Blanche", false)
        )

        fun themeFor(alarmId: String?): AlarmProfileTheme {
            return PROFILES.firstOrNull { it.id == alarmId } ?: PROFILES[2] // rouge par défaut
        }

        fun getActiveProfiles(context: Context): List<AlarmProfileTheme> {
            return PROFILES.filter { load(context, it.id).active }
        }

        fun getSelectedAlarmId(context: Context): String {
            val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            return themeFor(p.getString("selected_alarm_id", "rouge")).id
        }

        fun setSelectedAlarmId(context: Context, alarmId: String) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString("selected_alarm_id", themeFor(alarmId).id)
                .apply()
        }

        fun load(context: Context, alarmId: String): AlarmSettings {
            val theme = themeFor(alarmId)
            val prefix = "${theme.id}_"
            val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            return AlarmSettings(
                alarmId = theme.id,
                active = p.getBoolean("${prefix}active", theme.defaultActive),
                sirenEnabled = p.getBoolean("${prefix}sirenEnabled", true),
                sirenMinHz = p.getInt("${prefix}sirenMinHz", 800),
                sirenMaxHz = p.getInt("${prefix}sirenMaxHz", 7000),
                sirenSweepMs = p.getLong("${prefix}sirenSweepMs", 1400L),
                sirenWaveform = p.getString("${prefix}sirenWaveform", "sawtooth-up") ?: "sawtooth-up",
                sirenVolume = p.getInt("${prefix}sirenVolume", 100),
                screenFlashEnabled = p.getBoolean("${prefix}screenFlashEnabled", true),
                screenColorMode = p.getString("${prefix}screenColorMode", "color-white") ?: "color-white",
                screenFlashHz = p.getFloat("${prefix}screenFlashHz", 6f),
                screenMaxBrightness = p.getBoolean("${prefix}screenMaxBrightness", true),
                showAlertText = p.getBoolean("${prefix}showAlertText", true),
                alertText = p.getString("${prefix}alertText", theme.defaultMessage) ?: theme.defaultMessage,
                textOrientation = p.getString("${prefix}textOrientation", "0") ?: "0",
                textFitMode = p.getString("${prefix}textFitMode", "single-line") ?: "single-line",
                vibrationEnabled = p.getBoolean("${prefix}vibrationEnabled", true),
                vibrationType = p.getString("${prefix}vibrationType", "pulse-fast") ?: "pulse-fast",
                torchEnabled = p.getBoolean("${prefix}torchEnabled", true),
                syncTorchWithScreen = p.getBoolean("${prefix}syncTorchWithScreen", false),
                torchFlashHz = p.getFloat("${prefix}torchFlashHz", 5f),
                forceMaxVolume = p.getBoolean("${prefix}forceMaxVolume", true),
                restoreVolumeOnAck = p.getBoolean("${prefix}restoreVolumeOnAck", true),
                bypassSilentMode = p.getBoolean("${prefix}bypassSilentMode", true),
                screenMorseEnabled = p.getBoolean("${prefix}screenMorseEnabled", false),
                torchMorseEnabled = p.getBoolean("${prefix}torchMorseEnabled", false),
                sirenMorseEnabled = p.getBoolean("${prefix}sirenMorseEnabled", false),
                morseDotMs = p.getInt("${prefix}morseDotMs", 200),
                autoAckSeconds = p.getInt("${prefix}autoAckSeconds", 0)
            )
        }

        fun save(context: Context, s: AlarmSettings) {
            val theme = themeFor(s.alarmId)
            val prefix = "${theme.id}_"
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean("${prefix}active", s.active)
                .putBoolean("${prefix}sirenEnabled", s.sirenEnabled)
                .putInt("${prefix}sirenMinHz", s.sirenMinHz)
                .putInt("${prefix}sirenMaxHz", s.sirenMaxHz)
                .putLong("${prefix}sirenSweepMs", s.sirenSweepMs)
                .putString("${prefix}sirenWaveform", s.sirenWaveform)
                .putInt("${prefix}sirenVolume", s.sirenVolume)
                .putBoolean("${prefix}screenFlashEnabled", s.screenFlashEnabled)
                .putString("${prefix}screenColorMode", s.screenColorMode)
                .putFloat("${prefix}screenFlashHz", s.screenFlashHz)
                .putBoolean("${prefix}screenMaxBrightness", s.screenMaxBrightness)
                .putBoolean("${prefix}showAlertText", s.showAlertText)
                .putString("${prefix}alertText", s.alertText)
                .putString("${prefix}textOrientation", s.textOrientation)
                .putString("${prefix}textFitMode", s.textFitMode)
                .putBoolean("${prefix}vibrationEnabled", s.vibrationEnabled)
                .putString("${prefix}vibrationType", s.vibrationType)
                .putBoolean("${prefix}torchEnabled", s.torchEnabled)
                .putBoolean("${prefix}syncTorchWithScreen", s.syncTorchWithScreen)
                .putFloat("${prefix}torchFlashHz", s.torchFlashHz)
                .putBoolean("${prefix}forceMaxVolume", s.forceMaxVolume)
                .putBoolean("${prefix}restoreVolumeOnAck", s.restoreVolumeOnAck)
                .putBoolean("${prefix}bypassSilentMode", s.bypassSilentMode)
                .putBoolean("${prefix}screenMorseEnabled", s.screenMorseEnabled)
                .putBoolean("${prefix}torchMorseEnabled", s.torchMorseEnabled)
                .putBoolean("${prefix}sirenMorseEnabled", s.sirenMorseEnabled)
                .putInt("${prefix}morseDotMs", s.morseDotMs)
                .putInt("${prefix}autoAckSeconds", s.autoAckSeconds)
                .apply()
        }
    }
}
