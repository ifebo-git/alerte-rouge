package com.alerte.urgence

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
        tvScreenHz.text = "${seekScreenHz.progress} Hz"
        seekTorchHz.progress = settings.torchFlashHz.toInt().coerceIn(1, 15)
        tvTorchHz.text = "${seekTorchHz.progress} Hz"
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
