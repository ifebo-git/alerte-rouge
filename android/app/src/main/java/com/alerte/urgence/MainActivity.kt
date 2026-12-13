package com.alerte.urgence

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.os.Bundle
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.RadioButton
import android.widget.RadioGroup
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
        publishRoutineShortcut()

        val btnTrigger = findViewById<Button>(R.id.btnTriggerAlarm)
        val btnDndPermission = findViewById<Button>(R.id.btnGrantDnd)

        val cbScreenFlashEnabled = findViewById<CheckBox>(R.id.cbScreenFlashEnabled)
        val seekScreenHz = findViewById<SeekBar>(R.id.seekScreenHz)
        val tvScreenHz = findViewById<TextView>(R.id.tvScreenHz)
        val rgColorMode = findViewById<RadioGroup>(R.id.rgColorMode)
        val rbRedWhite = findViewById<RadioButton>(R.id.rbRedWhite)
        val rbRedBlack = findViewById<RadioButton>(R.id.rbRedBlack)
        val rbWhiteBlack = findViewById<RadioButton>(R.id.rbWhiteBlack)
        val rbSolidRed = findViewById<RadioButton>(R.id.rbSolidRed)
        val cbMaxBrightness = findViewById<CheckBox>(R.id.cbMaxBrightness)
        val cbShowAlerte = findViewById<CheckBox>(R.id.cbShowAlertText)
        val etAlertText = findViewById<EditText>(R.id.etAlertText)

        val cbSirenEnabled = findViewById<CheckBox>(R.id.cbSirenEnabled)
        val seekSirenMinHz = findViewById<SeekBar>(R.id.seekSirenMinHz)
        val tvSirenMinHz = findViewById<TextView>(R.id.tvSirenMinHz)
        val seekSirenMaxHz = findViewById<SeekBar>(R.id.seekSirenMaxHz)
        val tvSirenMaxHz = findViewById<TextView>(R.id.tvSirenMaxHz)
        val seekSirenSweep = findViewById<SeekBar>(R.id.seekSirenSweep)
        val tvSirenSweep = findViewById<TextView>(R.id.tvSirenSweep)

        val cbTorchEnabled = findViewById<CheckBox>(R.id.cbTorchEnabled)
        val cbSyncTorch = findViewById<CheckBox>(R.id.cbSyncTorch)
        val seekTorchHz = findViewById<SeekBar>(R.id.seekTorchHz)
        val tvTorchHz = findViewById<TextView>(R.id.tvTorchHz)

        val cbForceMaxVolume = findViewById<CheckBox>(R.id.cbForceMaxVolume)
        val cbBypassSilent = findViewById<CheckBox>(R.id.cbBypassSilent)
        val cbRestoreVolume = findViewById<CheckBox>(R.id.cbRestoreVolume)

        // Hydrate UI from saved preferences
        cbScreenFlashEnabled.isChecked = settings.screenFlashEnabled
        seekScreenHz.progress = settings.screenFlashHz.toInt().coerceIn(1, 20)
        tvScreenHz.text = "Fréquence écran : ${seekScreenHz.progress} Hz"

        when (settings.screenColorMode) {
            "red-black" -> rbRedBlack.isChecked = true
            "white-black" -> rbWhiteBlack.isChecked = true
            "solid-red" -> rbSolidRed.isChecked = true
            else -> rbRedWhite.isChecked = true
        }

        cbMaxBrightness.isChecked = settings.screenMaxBrightness
        cbShowAlerte.isChecked = settings.showAlertText
        etAlertText.setText(settings.alertText)

        cbSirenEnabled.isChecked = settings.sirenEnabled
        seekSirenMinHz.progress = settings.sirenMinHz.coerceIn(200, 2500)
        tvSirenMinHz.text = "Fréquence basse : ${seekSirenMinHz.progress} Hz"
        seekSirenMaxHz.progress = settings.sirenMaxHz.coerceIn(3000, 10000)
        tvSirenMaxHz.text = "Fréquence haute : ${seekSirenMaxHz.progress} Hz"
        val sweepTenths = (settings.sirenSweepMs / 100L).toInt().coerceIn(4, 35)
        seekSirenSweep.progress = sweepTenths
        tvSirenSweep.text = "Durée du balayage : ${sweepTenths / 10.0} s"

        cbTorchEnabled.isChecked = settings.torchEnabled
        cbSyncTorch.isChecked = settings.syncTorchWithScreen
        seekTorchHz.progress = settings.torchFlashHz.toInt().coerceIn(1, 15)
        tvTorchHz.text = "Fréquence flash caméra : ${seekTorchHz.progress} Hz"
        seekTorchHz.isEnabled = !settings.syncTorchWithScreen

        cbForceMaxVolume.isChecked = settings.forceMaxVolume
        cbBypassSilent.isChecked = settings.bypassSilentMode
        cbRestoreVolume.isChecked = settings.restoreVolumeOnAck

        val saveCurrent = {
            val minHz = seekSirenMinHz.progress.coerceAtLeast(200)
            val maxHz = seekSirenMaxHz.progress.coerceAtLeast(minHz + 200)
            val sweepTenthsVal = seekSirenSweep.progress.coerceAtLeast(4)
            val colorMode = when (rgColorMode.checkedRadioButtonId) {
                R.id.rbRedBlack -> "red-black"
                R.id.rbWhiteBlack -> "white-black"
                R.id.rbSolidRed -> "solid-red"
                else -> "red-white"
            }

            settings = settings.copy(
                sirenEnabled = cbSirenEnabled.isChecked,
                sirenMinHz = minHz,
                sirenMaxHz = maxHz,
                sirenSweepMs = sweepTenthsVal * 100L,
                screenFlashEnabled = cbScreenFlashEnabled.isChecked,
                screenColorMode = colorMode,
                screenFlashHz = seekScreenHz.progress.toFloat().coerceAtLeast(1f),
                screenMaxBrightness = cbMaxBrightness.isChecked,
                torchEnabled = cbTorchEnabled.isChecked,
                syncTorchWithScreen = cbSyncTorch.isChecked,
                torchFlashHz = seekTorchHz.progress.toFloat().coerceAtLeast(1f),
                showAlertText = cbShowAlerte.isChecked,
                alertText = etAlertText.text.toString().ifBlank { "Alerte" },
                forceMaxVolume = cbForceMaxVolume.isChecked,
                bypassSilentMode = cbBypassSilent.isChecked,
                restoreVolumeOnAck = cbRestoreVolume.isChecked
            )
            AlarmSettings.save(this, settings)
        }

        val simpleSeekListener = { onChanged: () -> Unit ->
            object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    onChanged()
                    saveCurrent()
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            }
        }

        seekScreenHz.setOnSeekBarChangeListener(simpleSeekListener {
            val hz = seekScreenHz.progress.coerceAtLeast(1)
            tvScreenHz.text = "Fréquence écran : $hz Hz"
        })

        seekSirenMinHz.setOnSeekBarChangeListener(simpleSeekListener {
            val hz = seekSirenMinHz.progress.coerceAtLeast(200)
            tvSirenMinHz.text = "Fréquence basse : $hz Hz"
        })

        seekSirenMaxHz.setOnSeekBarChangeListener(simpleSeekListener {
            val hz = seekSirenMaxHz.progress.coerceAtLeast(3000)
            tvSirenMaxHz.text = "Fréquence haute : $hz Hz"
        })

        seekSirenSweep.setOnSeekBarChangeListener(simpleSeekListener {
            val t = seekSirenSweep.progress.coerceAtLeast(4)
            tvSirenSweep.text = "Durée du balayage : ${t / 10.0} s"
        })

        seekTorchHz.setOnSeekBarChangeListener(simpleSeekListener {
            val hz = seekTorchHz.progress.coerceAtLeast(1)
            tvTorchHz.text = "Fréquence flash caméra : $hz Hz"
        })

        listOf(
            cbScreenFlashEnabled,
            cbMaxBrightness,
            cbShowAlerte,
            cbSirenEnabled,
            cbTorchEnabled,
            cbForceMaxVolume,
            cbBypassSilent,
            cbRestoreVolume
        ).forEach { cb ->
            cb.setOnCheckedChangeListener { _, _ -> saveCurrent() }
        }

        cbSyncTorch.setOnCheckedChangeListener { _, checked ->
            seekTorchHz.isEnabled = !checked
            saveCurrent()
        }

        rgColorMode.setOnCheckedChangeListener { _, _ -> saveCurrent() }

        etAlertText.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                saveCurrent()
            }
        })

        updateDndButtonLabel(btnDndPermission)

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

    override fun onResume() {
        super.onResume()
        val btnDndPermission = findViewById<Button>(R.id.btnGrantDnd)
        updateDndButtonLabel(btnDndPermission)
    }

    private fun updateDndButtonLabel(btn: Button) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        btn.text = if (nm.isNotificationPolicyAccessGranted) {
            "Mode Silencieux / NPD : Autorisé ✓"
        } else {
            "Autoriser Mode Silencieux / Ne Pas Déranger"
        }
    }

    private fun publishRoutineShortcut() {
        try {
            val shortcutManager = getSystemService(ShortcutManager::class.java) ?: return
            val triggerIntent = Intent(this, RoutineTriggerActivity::class.java).apply {
                action = "com.alerte.urgence.ACTION_TRIGGER_ALARM"
            }
            val shortcut = ShortcutInfo.Builder(this, "trigger_alarm_dynamic")
                .setShortLabel(getString(R.string.shortcut_trigger_short))
                .setLongLabel(getString(R.string.shortcut_trigger_long))
                .setIcon(Icon.createWithResource(this, R.drawable.ic_alarm_exclamation))
                .setIntent(triggerIntent)
                .build()
            shortcutManager.dynamicShortcuts = listOf(shortcut)
        } catch (_: Exception) {
        }
    }

    private fun ensureCameraPermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
            != PackageManager.PERMISSION_GRANTED
        ) {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }
}
