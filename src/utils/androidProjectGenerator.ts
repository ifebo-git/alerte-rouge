import JSZip from 'jszip';
import { AlarmConfig } from '../types/alarm';

export interface AndroidSourceFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown';
  description: string;
  content: string;
}

export function generateAndroidProjectFiles(config: AlarmConfig): AndroidSourceFile[] {
  const effectiveTorchHz = config.syncTorchWithScreen ? config.screenFlashHz : config.torchFlashHz;
  const escapedAlertText = config.alertText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '\\"');

  const files: AndroidSourceFile[] = [
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      description:
        'Permissions système (Caméra, Audio, NPD/Silencieux, Écran verrouillé) et point d’entrée Samsung Modes & Routines.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Flash appareil photo -->
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.FLASHLIGHT" />
    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />

    <!-- Contrôle volumes & contournement Mode Silencieux / Ne pas déranger -->
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.ACCESS_NOTIFICATION_POLICY" />

    <!-- Réveil écran, plein écran sur verrouillage & vibration -->
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AlerteRouge">

        <!-- Écran principal de paramétrage (icône unique du lanceur) -->
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="portrait">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <meta-data
                android:name="android.app.shortcuts"
                android:resource="@xml/shortcuts" />
        </activity>

        <!-- Activité plein écran d'alerte (bypass écran verrouillé) -->
        <activity
            android:name=".AlarmActivity"
            android:exported="false"
            android:excludeFromRecents="true"
            android:launchMode="singleTask"
            android:showWhenLocked="true"
            android:turnScreenOn="true"
            android:theme="@style/Theme.AlerteRouge.Fullscreen" />

        <!-- Activité déclenchée par Samsung Modes & Routines, Raccourcis ou Deep Link -->
        <activity
            android:name=".RoutineTriggerActivity"
            android:exported="true"
            android:excludeFromRecents="true"
            android:noHistory="true"
            android:label="@string/shortcut_trigger_short"
            android:theme="@android:style/Theme.Translucent.NoTitleBar">
            <intent-filter>
                <action android:name="com.alerte.urgence.ACTION_TRIGGER_ALARM" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data
                    android:scheme="alerte-urgence"
                    android:host="trigger" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.CREATE_SHORTCUT" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>

    </application>

</manifest>
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/AlarmSettings.kt',
      language: 'kotlin',
      description: 'Stockage persistant des paramètres de l’alarme via SharedPreferences.',
      content: `package com.alerte.urgence

import android.content.Context

data class AlarmSettings(
    val sirenEnabled: Boolean = ${config.sirenEnabled},
    val sirenMinHz: Int = ${config.sirenMinHz},
    val sirenMaxHz: Int = ${config.sirenMaxHz},
    val sirenSweepMs: Long = ${Math.round(config.sirenSweepDurationSec * 1000)}L,
    val screenFlashEnabled: Boolean = ${config.screenFlashEnabled},
    val screenColorMode: String = "${config.screenColorMode}",
    val screenFlashHz: Float = ${config.screenFlashHz}f,
    val screenMaxBrightness: Boolean = ${config.screenMaxBrightness},
    val torchEnabled: Boolean = ${config.torchEnabled},
    val torchFlashHz: Float = ${effectiveTorchHz}f,
    val showAlertText: Boolean = ${config.showAlertText},
    val alertText: String = "${escapedAlertText}",
    val forceMaxVolume: Boolean = ${config.forceMaxVolume},
    val restoreVolumeOnAck: Boolean = ${config.restoreVolumeOnAck},
    val bypassSilentMode: Boolean = ${config.bypassSilentMode}
) {
    companion object {
        private const val PREFS = "alerte_rouge_settings"

        fun load(context: Context): AlarmSettings {
            val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            return AlarmSettings(
                sirenEnabled = p.getBoolean("sirenEnabled", ${config.sirenEnabled}),
                sirenMinHz = p.getInt("sirenMinHz", ${config.sirenMinHz}),
                sirenMaxHz = p.getInt("sirenMaxHz", ${config.sirenMaxHz}),
                sirenSweepMs = p.getLong("sirenSweepMs", ${Math.round(config.sirenSweepDurationSec * 1000)}L),
                screenFlashEnabled = p.getBoolean("screenFlashEnabled", ${config.screenFlashEnabled}),
                screenColorMode = p.getString("screenColorMode", "${config.screenColorMode}") ?: "${config.screenColorMode}",
                screenFlashHz = p.getFloat("screenFlashHz", ${config.screenFlashHz}f),
                screenMaxBrightness = p.getBoolean("screenMaxBrightness", ${config.screenMaxBrightness}),
                torchEnabled = p.getBoolean("torchEnabled", ${config.torchEnabled}),
                torchFlashHz = p.getFloat("torchFlashHz", ${effectiveTorchHz}f),
                showAlertText = p.getBoolean("showAlertText", ${config.showAlertText}),
                alertText = p.getString("alertText", "${escapedAlertText}") ?: "${escapedAlertText}",
                forceMaxVolume = p.getBoolean("forceMaxVolume", ${config.forceMaxVolume}),
                restoreVolumeOnAck = p.getBoolean("restoreVolumeOnAck", ${config.restoreVolumeOnAck}),
                bypassSilentMode = p.getBoolean("bypassSilentMode", ${config.bypassSilentMode})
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
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/VolumeOverrideManager.kt',
      language: 'kotlin',
      description:
        'Sauvegarde les volumes initiaux + mode silencieux, force tous les canaux au maximum, puis restaure à l’acquittement.',
      content: `package com.alerte.urgence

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

        // Contourner le mode Ne Pas Déranger / Silencieux si autorisé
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

        // Mettre tous les canaux de volume au maximum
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
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/SirenAudioEngine.kt',
      language: 'kotlin',
      description:
        'Synthèse PCM continue de 800 Hz à 7000 Hz via AudioAttributes.USAGE_ALARM (fonctionne même en mode silencieux).',
      content: `package com.alerte.urgence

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

                    // Mélange sinusoïde + harmonique légère pour une portée sonore maximale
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
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/TorchStrobeController.kt',
      language: 'kotlin',
      description: 'Contrôle matériel du flash LED arrière via CameraManager.setTorchMode à la fréquence paramétrée.',
      content: `package com.alerte.urgence

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class TorchStrobeController(context: Context) {

    private val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    private var job: Job? = null
    private var activeCameraId: String? = null

    fun start(hz: Float) {
        stop()

        val camId = findRearFlashCameraId() ?: return
        activeCameraId = camId
        val safeHz = hz.coerceIn(0.5f, 20f)
        val halfPeriodMs = (500f / safeHz).toLong().coerceAtLeast(25L)

        job = CoroutineScope(Dispatchers.Default).launch {
            var torchOn = false
            try {
                while (isActive) {
                    torchOn = !torchOn
                    try {
                        cameraManager.setTorchMode(camId, torchOn)
                    } catch (_: Exception) {
                    }
                    delay(halfPeriodMs)
                }
            } finally {
                try {
                    cameraManager.setTorchMode(camId, false)
                } catch (_: Exception) {
                }
            }
        }
    }

    fun stop() {
        job?.cancel()
        job = null
        activeCameraId?.let { id ->
            try {
                cameraManager.setTorchMode(id, false)
            } catch (_: Exception) {
            }
        }
        activeCameraId = null
    }

    private fun findRearFlashCameraId(): String? {
        return try {
            cameraManager.cameraIdList.firstOrNull { id ->
                val chars = cameraManager.getCameraCharacteristics(id)
                val hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                val facing = chars.get(CameraCharacteristics.LENS_FACING)
                hasFlash && facing == CameraCharacteristics.LENS_FACING_BACK
            } ?: cameraManager.cameraIdList.firstOrNull { id ->
                cameraManager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            }
        } catch (_: Exception) {
            null
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/AlarmActivity.kt',
      language: 'kotlin',
      description:
        'Activité plein écran : luminosité maximale, flash écran Rouge/Blanc, grand texte "Alerte", et acquittement avec restauration des volumes.',
      content: `package com.alerte.urgence

import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity

class AlarmActivity : AppCompatActivity() {

    private lateinit var settings: AlarmSettings
    private lateinit var volumeManager: VolumeOverrideManager
    private val sirenEngine = SirenAudioEngine()
    private lateinit var torchController: TorchStrobeController

    private lateinit var rootContainer: View
    private lateinit var alertTextView: TextView
    private lateinit var ackButton: Button

    private val handler = Handler(Looper.getMainLooper())
    private var flashPhase = false
    private var isAcknowledged = false

    private val flashRunnable = object : Runnable {
        override fun run() {
            if (isAcknowledged) return
            flashPhase = !flashPhase
            applyScreenFrame(flashPhase)
            val safeHz = settings.screenFlashHz.coerceIn(0.5f, 20f)
            val halfPeriodMs = (500f / safeHz).toLong().coerceAtLeast(25L)
            handler.postDelayed(this, halfPeriodMs)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Allumer l'écran et passer par-dessus l'écran de verrouillage
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        }
        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        )

        setContentView(R.layout.activity_alarm)

        settings = AlarmSettings.load(this)
        volumeManager = VolumeOverrideManager(this)
        torchController = TorchStrobeController(this)

        rootContainer = findViewById(R.id.alarmRoot)
        alertTextView = findViewById(R.id.tvAlertHeadline)
        ackButton = findViewById(R.id.btnAcknowledge)

        // Bloquer le bouton Retour tant que l'alarme n'est pas acquittée
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // Acquittement explicite requis
            }
        })

        if (settings.screenMaxBrightness) {
            val lp = window.attributes
            lp.screenBrightness = 1.0f
            window.attributes = lp
        }

        alertTextView.visibility = if (settings.showAlertText) View.VISIBLE else View.GONE
        alertTextView.text = settings.alertText.uppercase()

        ackButton.setOnClickListener {
            acknowledgeAndClose()
        }

        startAlarmEngines()
    }

    private fun startAlarmEngines() {
        // 1. Sauvegarder les volumes initiaux et forcer au maximum (contourne mode silencieux)
        volumeManager.saveAndMaximizeAll(
            bypassSilentMode = settings.bypassSilentMode,
            forceMax = settings.forceMaxVolume
        )

        // 2. Lancer la sirène continue 800 Hz -> 7000 Hz
        if (settings.sirenEnabled) {
            sirenEngine.start(
                minHz = settings.sirenMinHz,
                maxHz = settings.sirenMaxHz,
                sweepDurationMs = settings.sirenSweepMs
            )
        }

        // 3. Lancer le stroboscope du flash appareil photo
        if (settings.torchEnabled) {
            torchController.start(settings.torchFlashHz)
        }

        // 4. Lancer le clignotement intense de l'écran
        if (settings.screenFlashEnabled && settings.screenColorMode != "solid-red") {
            handler.post(flashRunnable)
        } else {
            applyScreenFrame(true)
        }
    }

    private fun applyScreenFrame(phase: Boolean) {
        when (settings.screenColorMode) {
            "red-white" -> {
                if (phase) {
                    rootContainer.setBackgroundColor(Color.parseColor("#DC2626"))
                    alertTextView.setTextColor(Color.WHITE)
                } else {
                    rootContainer.setBackgroundColor(Color.WHITE)
                    alertTextView.setTextColor(Color.parseColor("#DC2626"))
                }
            }
            "red-black" -> {
                rootContainer.setBackgroundColor(
                    if (phase) Color.parseColor("#DC2626") else Color.BLACK
                )
                alertTextView.setTextColor(Color.WHITE)
            }
            "white-black" -> {
                if (phase) {
                    rootContainer.setBackgroundColor(Color.WHITE)
                    alertTextView.setTextColor(Color.BLACK)
                } else {
                    rootContainer.setBackgroundColor(Color.BLACK)
                    alertTextView.setTextColor(Color.WHITE)
                }
            }
            else -> {
                rootContainer.setBackgroundColor(Color.parseColor("#DC2626"))
                alertTextView.setTextColor(Color.WHITE)
            }
        }
    }

    private fun acknowledgeAndClose() {
        if (isAcknowledged) return
        isAcknowledged = true
        handler.removeCallbacksAndMessages(null)
        sirenEngine.stop()
        torchController.stop()

        // Restaurer les réglages de volume initiaux
        if (settings.restoreVolumeOnAck) {
            volumeManager.restoreInitialVolumes()
        }

        finish()
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
        sirenEngine.stop()
        torchController.stop()
        if (!isAcknowledged && settings.restoreVolumeOnAck) {
            volumeManager.restoreInitialVolumes()
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/RoutineTriggerActivity.kt',
      language: 'kotlin',
      description:
        'Point d’entrée dédié pour Samsung Modes & Routines : déclenche immédiatement AlarmActivity.',
      content: `package com.alerte.urgence

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class RoutineTriggerActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (intent?.action == Intent.ACTION_CREATE_SHORTCUT) {
            val triggerIntent = Intent(this, RoutineTriggerActivity::class.java).apply {
                action = "com.alerte.urgence.ACTION_TRIGGER_ALARM"
            }
            @Suppress("DEPRECATION")
            val result = Intent().apply {
                putExtra(Intent.EXTRA_SHORTCUT_INTENT, triggerIntent)
                putExtra(Intent.EXTRA_SHORTCUT_NAME, getString(R.string.shortcut_trigger_short))
                putExtra(
                    Intent.EXTRA_SHORTCUT_ICON_RESOURCE,
                    Intent.ShortcutIconResource.fromContext(this@RoutineTriggerActivity, R.drawable.ic_alarm_exclamation)
                )
            }
            setResult(RESULT_OK, result)
            finish()
            return
        }

        val alarmIntent = Intent(this, AlarmActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            )
        }
        startActivity(alarmIntent)
        finish()
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/alerte/urgence/MainActivity.kt',
      language: 'kotlin',
      description:
        'Écran de configuration des fréquences, permissions (Caméra + Ne Pas Déranger) et déclenchement manuel.',
      content: `package com.alerte.urgence

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var settings: AlarmSettings

    private val cameraPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (!granted) {
                Toast.makeText(
                    this,
                    "Permission caméra requise pour faire clignoter le flash.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        settings = AlarmSettings.load(this)

        val btnTrigger = findViewById<Button>(R.id.btnTriggerAlarm)
        val btnDndPermission = findViewById<Button>(R.id.btnGrantDnd)
        val seekScreenHz = findViewById<SeekBar>(R.id.seekScreenHz)
        val tvScreenHz = findViewById<TextView>(R.id.tvScreenHz)
        val seekTorchHz = findViewById<SeekBar>(R.id.seekTorchHz)
        val tvTorchHz = findViewById<TextView>(R.id.tvTorchHz)
        val cbShowAlerte = findViewById<CheckBox>(R.id.cbShowAlertText)
        val etAlertText = findViewById<EditText>(R.id.etAlertText)
        val cbBypassSilent = findViewById<CheckBox>(R.id.cbBypassSilent)

        seekScreenHz.progress = settings.screenFlashHz.toInt().coerceIn(1, 20)
        tvScreenHz.text = "\${seekScreenHz.progress} Hz"
        seekTorchHz.progress = settings.torchFlashHz.toInt().coerceIn(1, 15)
        tvTorchHz.text = "\${seekTorchHz.progress} Hz"
        cbShowAlerte.isChecked = settings.showAlertText
        etAlertText.setText(settings.alertText)
        cbBypassSilent.isChecked = settings.bypassSilentMode

        val saveCurrent = {
            settings = settings.copy(
                screenFlashHz = seekScreenHz.progress.toFloat().coerceAtLeast(1f),
                torchFlashHz = seekTorchHz.progress.toFloat().coerceAtLeast(1f),
                showAlertText = cbShowAlerte.isChecked,
                alertText = etAlertText.text.toString().ifBlank { "Alerte" },
                bypassSilentMode = cbBypassSilent.isChecked
            )
            AlarmSettings.save(this, settings)
        }

        seekScreenHz.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                val hz = p.coerceAtLeast(1)
                tvScreenHz.text = "$hz Hz"
                saveCurrent()
            }
            override fun onStartTrackingTouch(sb: SeekBar?) {}
            override fun onStopTrackingTouch(sb: SeekBar?) {}
        })

        seekTorchHz.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                val hz = p.coerceAtLeast(1)
                tvTorchHz.text = "$hz Hz"
                saveCurrent()
            }
            override fun onStartTrackingTouch(sb: SeekBar?) {}
            override fun onStopTrackingTouch(sb: SeekBar?) {}
        })

        cbShowAlerte.setOnCheckedChangeListener { _, _ -> saveCurrent() }
        cbBypassSilent.setOnCheckedChangeListener { _, _ -> saveCurrent() }

        btnDndPermission.setOnClickListener {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (!nm.isNotificationPolicyAccessGranted) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            } else {
                Toast.makeText(this, "Accès Ne Pas Déranger déjà autorisé.", Toast.LENGTH_SHORT).show()
            }
        }

        btnTrigger.setOnClickListener {
            saveCurrent()
            ensureCameraPermission()
            startActivity(Intent(this, AlarmActivity::class.java))
        }

        ensureCameraPermission()
    }

    private fun ensureCameraPermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
            != PackageManager.PERMISSION_GRANTED
        ) {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }
}
`,
    },
    {
      path: 'app/src/main/res/drawable/ic_alarm_exclamation.xml',
      language: 'xml',
      description: 'Logo vectoriel Android point d’exclamation alarme (!).',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0B0D11"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#DC2626"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="3.2"
        android:strokeLineJoin="round"
        android:pathData="M54,24 L84,78 L24,78 Z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M51,42 h6 v20 h-6 z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M54,67 m-3.5,0 a3.5,3.5 0 1,0 7,0 a3.5,3.5 0 1,0 -7,0" />
</vector>
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      description: 'Icône adaptative Android du lanceur.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_bg" />
    <foreground android:drawable="@drawable/ic_alarm_exclamation" />
</adaptive-icon>
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      language: 'xml',
      description: 'Icône adaptative ronde Android.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_bg" />
    <foreground android:drawable="@drawable/ic_alarm_exclamation" />
</adaptive-icon>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_alarm.xml',
      language: 'xml',
      description: 'Interface plein écran avec grand texte "Alerte" et bouton ACQUITTER.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/alarmRoot"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#DC2626"
    android:gravity="center"
    android:orientation="vertical"
    android:padding="24dp">

    <TextView
        android:id="@+id/tvAlertHeadline"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:autoSizeMaxTextSize="110sp"
        android:autoSizeMinTextSize="42sp"
        android:autoSizeTextType="uniform"
        android:gravity="center"
        android:text="ALERTE"
        android:textAllCaps="true"
        android:textColor="#FFFFFF"
        android:textStyle="bold" />

    <Button
        android:id="@+id/btnAcknowledge"
        android:layout_width="match_parent"
        android:layout_height="76dp"
        android:backgroundTint="#0B0D11"
        android:text="ACQUITTER L'ALARME"
        android:textColor="#FFFFFF"
        android:textSize="20sp"
        android:textStyle="bold" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      description: 'Écran principal de configuration des paramètres de l’application.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#0B0D11">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="20dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="Alerte Rouge"
            android:textColor="#FFFFFF"
            android:textSize="26sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:text="Sirène 800–7000 Hz · Flash écran &amp; caméra · Samsung Routines"
            android:textColor="#94A3B8"
            android:textSize="13sp" />

        <Button
            android:id="@+id/btnTriggerAlarm"
            android:layout_width="match_parent"
            android:layout_height="64dp"
            android:layout_marginTop="20dp"
            android:backgroundTint="#DC2626"
            android:text="DÉCLENCHER L'ALERTE"
            android:textColor="#FFFFFF"
            android:textSize="17sp"
            android:textStyle="bold" />

        <Button
            android:id="@+id/btnGrantDnd"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="12dp"
            android:backgroundTint="#1E293B"
            android:text="Autoriser contournement Mode Silencieux (NPD)"
            android:textColor="#F8FAFC" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="24dp"
            android:text="Fréquence clignotement écran"
            android:textColor="#E2E8F0"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/tvScreenHz"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="6 Hz"
            android:textColor="#EF4444" />

        <SeekBar
            android:id="@+id/seekScreenHz"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:max="20" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:text="Fréquence flash appareil photo"
            android:textColor="#E2E8F0"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/tvTorchHz"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="5 Hz"
            android:textColor="#EF4444" />

        <SeekBar
            android:id="@+id/seekTorchHz"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:max="15" />

        <CheckBox
            android:id="@+id/cbShowAlertText"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:checked="true"
            android:text="Afficher en grand sur l'écran"
            android:textColor="#F8FAFC" />

        <EditText
            android:id="@+id/etAlertText"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:hint="Texte affiché (ex: Alerte)"
            android:text="Alerte"
            android:textColor="#FFFFFF"
            android:textColorHint="#64748B" />

        <CheckBox
            android:id="@+id/cbBypassSilent"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:checked="true"
            android:text="Forcer en mode silencieux &amp; restaurer à l'acquittement"
            android:textColor="#F8FAFC" />

    </LinearLayout>
</ScrollView>
`,
    },
    {
      path: 'app/src/main/res/xml/shortcuts.xml',
      language: 'xml',
      description: 'Raccourci statique reconnu par Samsung Modes et Routines (« Déclencher alerte »).',
      content: `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
    <shortcut
        android:shortcutId="trigger_alarm"
        android:enabled="true"
        android:icon="@drawable/ic_alarm_exclamation"
        android:shortcutShortLabel="@string/shortcut_trigger_short"
        android:shortcutLongLabel="@string/shortcut_trigger_long">
        <intent
            android:action="com.alerte.urgence.ACTION_TRIGGER_ALARM"
            android:targetPackage="com.alerte.urgence"
            android:targetClass="com.alerte.urgence.RoutineTriggerActivity" />
    </shortcut>
</shortcuts>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      description: 'Ressources texte et couleurs.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Alerte Rouge</string>
    <string name="shortcut_trigger_short">Déclencher alerte</string>
    <string name="shortcut_trigger_long">Déclencher l\\'alarme d\\'urgence</string>
    <color name="ic_launcher_bg">#0B0D11</color>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      description: 'Thèmes Material & plein écran immersif.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.AlerteRouge" parent="Theme.MaterialComponents.DayNight.NoActionBar">
        <item name="android:statusBarColor">#0B0D11</item>
        <item name="android:navigationBarColor">#0B0D11</item>
    </style>

    <style name="Theme.AlerteRouge.Fullscreen" parent="Theme.AlerteRouge">
        <item name="android:windowFullscreen">true</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      description: 'Configuration Gradle du module app (minSdk 26, targetSdk 35, Kotlin coroutines).',
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.alerte.urgence"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.alerte.urgence"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      description: 'Fichier Gradle racine.',
      content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      description: 'Configuration des dépôts Gradle.',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "AlerteRouge"
include(":app")
`,
    },
    {
      path: 'gradle.properties',
      language: 'gradle',
      description: 'Options Gradle et activation AndroidX.',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Guide d’installation Android Studio & configuration Samsung Modes et Routines.',
      content: `# Alerte Rouge — Application Android Native

## Compilation APK dans Android Studio
1. Ouvrez ce dossier dans **Android Studio** (Ladybug ou supérieur).
2. Laissez Gradle synchroniser les dépendances.
3. Connectez votre téléphone Samsung/Android en USB (Débogage USB activé) ou cliquez sur **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. Lors du premier lancement sur le téléphone, accordez :
   - La permission **Caméra** (clignotement du flash LED).
   - L'accès **Ne Pas Déranger** (bouton dans l'app) afin de contourner le mode silencieux et restaurer vos volumes après acquittement.

## Lancement via Samsung Modes et Routines
1. Ouvrez **Paramètres > Modes et routines > Routines > (+)**.
2. Définissez votre condition **Si** (ex: SMS reçu avec mot-clé, notification, niveau batterie, bouton latéral).
3. Dans **Alors**, choisissez **Applications > Ouvrir une application ou exécuter un raccourci**.
4. Sélectionnez **Alerte — Déclencher** (raccourci direct vers \`RoutineTriggerActivity\`).
5. Dès que la routine se déclenche :
   - Tous les volumes sont sauvegardés et forcés au maximum (même en mode silencieux).
   - La sirène balaye en continu de ${config.sirenMinHz} Hz à ${config.sirenMaxHz} Hz.
   - L'écran clignote à ${config.screenFlashHz} Hz en luminosité maximale avec le texte "${config.alertText}".
   - Le flash LED arrière clignote à ${effectiveTorchHz} Hz.
   - L'appui sur **ACQUITTER L'ALARME** coupe tout et restaure vos volumes initiaux.
`,
    },
  ];

  return files;
}

export async function downloadAndroidProjectZip(config: AlarmConfig): Promise<void> {
  const zip = new JSZip();
  const files = generateAndroidProjectFiles(config);

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'AlerteRouge-AndroidStudio.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
