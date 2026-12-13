package com.alerte.urgence

import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Layout
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.TextViewCompat

class AlarmActivity : AppCompatActivity() {

    private lateinit var settings: AlarmSettings
    private lateinit var profileTheme: AlarmProfileTheme
    private lateinit var volumeManager: VolumeOverrideManager
    private val sirenEngine = SirenAudioEngine()
    private lateinit var torchController: TorchStrobeController
    private lateinit var vibrationController: VibrationController

    private lateinit var rootContainer: View
    private lateinit var textFrame: FrameLayout
    private lateinit var alertTextView: TextView
    private lateinit var ackButton: Button
    private lateinit var settingsButton: Button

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

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        }
        @Suppress("DEPRECATION")
        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        )

        setContentView(R.layout.activity_alarm)

        val alarmId = intent?.getStringExtra(RoutineTriggerActivity.EXTRA_ALARM_ID)
            ?: AlarmSettings.getSelectedAlarmId(this)
        settings = AlarmSettings.load(this, alarmId)
        profileTheme = AlarmSettings.themeFor(alarmId)
        volumeManager = VolumeOverrideManager(this)
        torchController = TorchStrobeController(this)
        vibrationController = VibrationController(this)

        rootContainer = findViewById(R.id.alarmRoot)
        textFrame = findViewById(R.id.alertTextFrame)
        alertTextView = findViewById(R.id.tvAlertHeadline)
        ackButton = findViewById(R.id.btnAcknowledge)
        settingsButton = findViewById(R.id.btnOpenSettings)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // Acquittement requis
            }
        })

        if (settings.screenMaxBrightness) {
            val lp = window.attributes
            lp.screenBrightness = 1.0f
            window.attributes = lp
        }

        configureAlertTextView()

        ackButton.setOnClickListener {
            acknowledgeAndClose(openSettingsAfter = false)
        }

        settingsButton.setOnClickListener {
            acknowledgeAndClose(openSettingsAfter = true)
        }

        startAlarmEngines()
    }

    private fun configureAlertTextView() {
        if (!settings.showAlertText) {
            alertTextView.visibility = View.GONE
            return
        }

        alertTextView.visibility = View.VISIBLE
        alertTextView.text = settings.alertText.ifBlank { profileTheme.defaultMessage }.uppercase()

        if (settings.textFitMode == "single-line") {
            alertTextView.isSingleLine = true
            alertTextView.maxLines = 1
            TextViewCompat.setAutoSizeTextTypeUniformWithConfiguration(
                alertTextView,
                14,
                150,
                2,
                TypedValue.COMPLEX_UNIT_SP
            )
        } else {
            alertTextView.isSingleLine = false
            alertTextView.maxLines = 6
            alertTextView.breakStrategy = Layout.BREAK_STRATEGY_SIMPLE
            alertTextView.hyphenationFrequency = Layout.HYPHENATION_FREQUENCY_NONE
            TextViewCompat.setAutoSizeTextTypeUniformWithConfiguration(
                alertTextView,
                14,
                120,
                2,
                TypedValue.COMPLEX_UNIT_SP
            )
        }

        val rotDeg = settings.textOrientation.toFloatOrNull() ?: 0f
        alertTextView.rotation = rotDeg

        if (rotDeg == 90f || rotDeg == -90f) {
            textFrame.post {
                val w = textFrame.width
                val h = textFrame.height
                if (w > 0 && h > 0) {
                    val lp = FrameLayout.LayoutParams(h, w, Gravity.CENTER)
                    alertTextView.layoutParams = lp
                }
            }
        }
    }

    private fun startAlarmEngines() {
        volumeManager.saveAndMaximizeAll(
            bypassSilentMode = settings.bypassSilentMode,
            forceMax = settings.forceMaxVolume
        )

        if (settings.sirenEnabled) {
            sirenEngine.start(
                minHz = settings.sirenMinHz,
                maxHz = settings.sirenMaxHz,
                sweepDurationMs = settings.sirenSweepMs,
                waveform = settings.sirenWaveform
            )
        }

        if (settings.vibrationEnabled) {
            vibrationController.start(settings.vibrationType)
        }

        if (settings.torchEnabled) {
            val torchHz = if (settings.syncTorchWithScreen) settings.screenFlashHz else settings.torchFlashHz
            torchController.start(torchHz)
        }

        if (settings.screenFlashEnabled && settings.screenColorMode != "solid-color") {
            handler.post(flashRunnable)
        } else {
            applyScreenFrame(true)
        }
    }

    private fun applyScreenFrame(phase: Boolean) {
        val alarmColor = profileTheme.colorInt
        val onAlarmText = profileTheme.textOnColorInt
        val contrastColorOnWhite = if (profileTheme.id == "jaune") Color.parseColor("#0B0D11") else alarmColor

        when (settings.screenColorMode) {
            "color-white" -> {
                if (phase) {
                    rootContainer.setBackgroundColor(alarmColor)
                    alertTextView.setTextColor(onAlarmText)
                } else {
                    rootContainer.setBackgroundColor(Color.WHITE)
                    alertTextView.setTextColor(contrastColorOnWhite)
                }
            }
            "color-black" -> {
                if (phase) {
                    rootContainer.setBackgroundColor(alarmColor)
                    alertTextView.setTextColor(onAlarmText)
                } else {
                    rootContainer.setBackgroundColor(Color.BLACK)
                    alertTextView.setTextColor(Color.WHITE)
                }
            }
            else -> {
                rootContainer.setBackgroundColor(alarmColor)
                alertTextView.setTextColor(onAlarmText)
            }
        }
    }

    private fun acknowledgeAndClose(openSettingsAfter: Boolean) {
        if (isAcknowledged) return
        isAcknowledged = true
        handler.removeCallbacksAndMessages(null)
        sirenEngine.stop()
        torchController.stop()
        vibrationController.stop()

        if (settings.restoreVolumeOnAck) {
            volumeManager.restoreInitialVolumes()
        }

        if (openSettingsAfter) {
            startActivity(
                Intent(this, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
            )
        }

        finish()
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
        sirenEngine.stop()
        torchController.stop()
        vibrationController.stop()
        if (!isAcknowledged && settings.restoreVolumeOnAck) {
            volumeManager.restoreInitialVolumes()
        }
    }
}
