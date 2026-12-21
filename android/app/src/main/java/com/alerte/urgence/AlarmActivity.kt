package com.alerte.urgence

import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewTreeObserver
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
    private var remainingAutoAckSec = 0
    private var morseSteps: List<MorseStep> = emptyList()
    private var morseStepIndex = 0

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

    private val screenMorseRunnable = object : Runnable {
        override fun run() {
            if (isAcknowledged || morseSteps.isEmpty()) return
            val step = morseSteps[morseStepIndex % morseSteps.size]
            morseStepIndex++
            applyScreenFrame(step.on)
            handler.postDelayed(this, step.durationMs)
        }
    }

    private val autoAckRunnable = object : Runnable {
        override fun run() {
            if (isAcknowledged) return
            remainingAutoAckSec -= 1
            if (remainingAutoAckSec <= 0) {
                acknowledgeAndClose(openSettingsAfter = false)
            } else {
                updateAckButtonLabel()
                handler.postDelayed(this, 1000L)
            }
        }
    }

    private fun updateAckButtonLabel() {
        if (settings.autoAckSeconds > 0 && remainingAutoAckSec > 0) {
            val mins = remainingAutoAckSec / 60
            val secs = remainingAutoAckSec % 60
            val formatted = String.format(java.util.Locale.US, "%02d:%02d", mins, secs)
            ackButton.text = "ACQUITTER L'ALARME (auto $formatted)"
        } else {
            ackButton.text = "ACQUITTER L'ALARME"
        }
    }

    private var lastFittedW = -1
    private var lastFittedH = -1

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT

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
        TextViewCompat.setAutoSizeTextTypeWithDefaults(
            alertTextView,
            TextViewCompat.AUTO_SIZE_TEXT_TYPE_NONE
        )
        alertTextView.ellipsize = null

        val rawText = settings.alertText.ifBlank { profileTheme.defaultMessage }.uppercase()
        val isSingleLine = settings.textFitMode == "single-line"
        val displayText = if (isSingleLine) {
            rawText.replace(Regex("\\s+"), " ").trim()
        } else {
            rawText.trim()
        }.ifEmpty { "ALERTE" }

        alertTextView.text = displayText
        if (isSingleLine) {
            alertTextView.isSingleLine = true
            alertTextView.maxLines = 1
        } else {
            alertTextView.isSingleLine = false
            alertTextView.maxLines = 20
            alertTextView.breakStrategy = Layout.BREAK_STRATEGY_SIMPLE
            alertTextView.hyphenationFrequency = Layout.HYPHENATION_FREQUENCY_NONE
        }

        val rotDeg = settings.textOrientation.toFloatOrNull() ?: 0f
        alertTextView.rotation = rotDeg

        val fitAction = {
            val frameW = textFrame.width
            val frameH = textFrame.height
            if (frameW > 0 && frameH > 0 && (frameW != lastFittedW || frameH != lastFittedH)) {
                lastFittedW = frameW
                lastFittedH = frameH
                fitTextToFrame(displayText, isSingleLine, rotDeg, frameW, frameH)
            }
        }

        textFrame.viewTreeObserver.addOnGlobalLayoutListener(
            object : ViewTreeObserver.OnGlobalLayoutListener {
                override fun onGlobalLayout() {
                    if (textFrame.width > 0 && textFrame.height > 0) {
                        textFrame.viewTreeObserver.removeOnGlobalLayoutListener(this)
                        fitAction()
                    }
                }
            }
        )
        textFrame.post(fitAction)
    }

    private fun fitTextToFrame(
        displayText: String,
        isSingleLine: Boolean,
        rotDeg: Float,
        frameW: Int,
        frameH: Int
    ) {
        val isSideways = rotDeg == 90f || rotDeg == -90f
        val marginPx = (16f * resources.displayMetrics.density).toInt()
        val availW = ((if (isSideways) frameH else frameW) - marginPx).coerceAtLeast(100)
        val availH = ((if (isSideways) frameW else frameH) - marginPx).coerceAtLeast(80)

        alertTextView.setPadding(0, 0, 0, 0)
        alertTextView.layoutParams = FrameLayout.LayoutParams(availW, availH, Gravity.CENTER)

        val words = displayText.split(Regex("\\s+")).filter { it.isNotEmpty() }
        val testPaint = TextPaint(alertTextView.paint)

        var low = 12f
        var high = availH.toFloat().coerceIn(40f, 650f)
        var best = low

        repeat(18) {
            val mid = (low + high) / 2f
            testPaint.textSize = mid

            val fits = if (isSingleLine) {
                val textWidth = testPaint.measureText(displayText)
                val fm = testPaint.fontMetrics
                val textHeight = fm.descent - fm.ascent
                textWidth <= availW * 0.96f && textHeight <= availH * 0.92f
            } else {
                val longestWordFits = words.all { testPaint.measureText(it) <= availW * 0.95f }
                if (!longestWordFits) {
                    false
                } else {
                    val layout = StaticLayout.Builder
                        .obtain(displayText, 0, displayText.length, testPaint, availW)
                        .setAlignment(Layout.Alignment.ALIGN_CENTER)
                        .setIncludePad(false)
                        .setBreakStrategy(Layout.BREAK_STRATEGY_SIMPLE)
                        .setHyphenationFrequency(Layout.HYPHENATION_FREQUENCY_NONE)
                        .build()
                    var maxLineWidth = 0f
                    for (line in 0 until layout.lineCount) {
                        val lw = layout.getLineWidth(line)
                        if (lw > maxLineWidth) maxLineWidth = lw
                    }
                    layout.height <= availH * 0.94f && maxLineWidth <= availW * 0.98f
                }
            }

            if (fits) {
                best = mid
                low = mid
            } else {
                high = mid
            }
        }

        alertTextView.setTextSize(TypedValue.COMPLEX_UNIT_PX, best)
    }

    private fun startAlarmEngines() {
        volumeManager.saveAndMaximizeAll(
            bypassSilentMode = settings.bypassSilentMode,
            forceMax = settings.forceMaxVolume
        )

        val morseMessage = settings.alertText.ifBlank { profileTheme.defaultMessage }

        if (settings.sirenEnabled) {
            if (settings.sirenMorseEnabled) {
                sirenEngine.startMorse(
                    highHz = settings.sirenMaxHz,
                    message = morseMessage,
                    dotMs = settings.morseDotMs,
                    volumePercent = settings.sirenVolume
                )
            } else {
                sirenEngine.start(
                    minHz = settings.sirenMinHz,
                    maxHz = settings.sirenMaxHz,
                    sweepDurationMs = settings.sirenSweepMs,
                    waveform = settings.sirenWaveform,
                    volumePercent = settings.sirenVolume
                )
            }
        }

        if (settings.vibrationEnabled) {
            if (settings.vibrationType == "morse") {
                vibrationController.startMorse(morseMessage, settings.morseDotMs)
            } else {
                vibrationController.start(settings.vibrationType)
            }
        }

        if (settings.screenMorseEnabled || settings.torchMorseEnabled || settings.sirenMorseEnabled || settings.vibrationType == "morse") {
            morseSteps = MorseCodec.buildSchedule(morseMessage, settings.morseDotMs)
            morseStepIndex = 0
        }

        if (settings.torchEnabled) {
            val useTorchMorse =
                settings.torchMorseEnabled || (settings.syncTorchWithScreen && settings.screenMorseEnabled)
            if (useTorchMorse) {
                torchController.startMorse(morseMessage, settings.morseDotMs)
            } else {
                val torchHz = if (settings.syncTorchWithScreen) settings.screenFlashHz else settings.torchFlashHz
                torchController.start(torchHz)
            }
        }

        if (settings.screenFlashEnabled) {
            if (settings.screenMorseEnabled && morseSteps.isNotEmpty()) {
                handler.post(screenMorseRunnable)
            } else if (settings.screenColorMode != "solid-color") {
                handler.post(flashRunnable)
            } else {
                applyScreenFrame(true)
            }
        } else {
            applyScreenFrame(true)
        }

        if (settings.autoAckSeconds > 0) {
            remainingAutoAckSec = settings.autoAckSeconds
            updateAckButtonLabel()
            handler.postDelayed(autoAckRunnable, 1000L)
        } else {
            updateAckButtonLabel()
        }
    }

    private fun applyScreenFrame(phase: Boolean) {
        val alarmColor = profileTheme.colorInt
        val onAlarmText = profileTheme.textOnColorInt
        val contrastColorOnWhite =
            if (profileTheme.id == "jaune" || profileTheme.id == "blanche" || profileTheme.id == "cyan") {
                Color.parseColor("#0B0D11")
            } else {
                alarmColor
            }

        if (!settings.screenFlashEnabled) {
            rootContainer.setBackgroundColor(Color.parseColor("#12151C"))
            alertTextView.setTextColor(alarmColor)
            return
        }

        if (settings.screenMorseEnabled) {
            if (settings.screenColorMode == "color-white") {
                if (phase) {
                    // Flash lumineux ON
                    rootContainer.setBackgroundColor(Color.WHITE)
                    alertTextView.setTextColor(contrastColorOnWhite)
                } else {
                    rootContainer.setBackgroundColor(alarmColor)
                    alertTextView.setTextColor(onAlarmText)
                }
            } else {
                // color-black ou solid-color : ON = couleur alarme, OFF = noir
                if (phase) {
                    rootContainer.setBackgroundColor(alarmColor)
                    alertTextView.setTextColor(onAlarmText)
                } else {
                    rootContainer.setBackgroundColor(Color.BLACK)
                    alertTextView.setTextColor(Color.WHITE)
                }
            }
            return
        }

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
        } else {
            volumeManager.clearBackup()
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
