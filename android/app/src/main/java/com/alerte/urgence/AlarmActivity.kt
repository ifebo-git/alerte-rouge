package com.alerte.urgence

import android.content.Intent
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

        settings = AlarmSettings.load(this)
        volumeManager = VolumeOverrideManager(this)
        torchController = TorchStrobeController(this)

        rootContainer = findViewById(R.id.alarmRoot)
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

        alertTextView.visibility = if (settings.showAlertText) View.VISIBLE else View.GONE
        alertTextView.text = settings.alertText.uppercase()

        ackButton.setOnClickListener {
            acknowledgeAndClose(openSettingsAfter = false)
        }

        settingsButton.setOnClickListener {
            acknowledgeAndClose(openSettingsAfter = true)
        }

        startAlarmEngines()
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
                sweepDurationMs = settings.sirenSweepMs
            )
        }

        if (settings.torchEnabled) {
            val torchHz = if (settings.syncTorchWithScreen) settings.screenFlashHz else settings.torchFlashHz
            torchController.start(torchHz)
        }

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

    private fun acknowledgeAndClose(openSettingsAfter: Boolean) {
        if (isAcknowledged) return
        isAcknowledged = true
        handler.removeCallbacksAndMessages(null)
        sirenEngine.stop()
        torchController.stop()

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
        if (!isAcknowledged && settings.restoreVolumeOnAck) {
            volumeManager.restoreInitialVolumes()
        }
    }
}
