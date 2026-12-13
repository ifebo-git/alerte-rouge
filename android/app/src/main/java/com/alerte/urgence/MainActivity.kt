package com.alerte.urgence

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.os.Bundle
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private var selectedAlarmId: String = "rouge"
    private lateinit var settings: AlarmSettings
    private var isHydrating = false

    private val screenHzValues = listOf(0.5f, 1f, 2f, 3f, 4f, 5f, 6f, 8f, 10f, 12f, 15f, 20f)
    private val torchHzValues = listOf(0.5f, 1f, 2f, 3f, 4f, 5f, 6f, 8f, 10f, 12f, 15f)
    private val sirenFreqValues = listOf(
        50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500,
        2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000
    )
    private val sirenDurationMsValues = listOf(
        400L, 600L, 800L, 1000L, 1400L, 2000L, 3000L, 4000L, 5000L, 6000L, 8000L, 10000L
    )

    private val colorModeKeys = listOf("color-white", "color-black", "solid-color")
    private val orientationKeys = listOf("0", "180", "-90", "90")
    private val fitModeKeys = listOf("single-line", "multi-line")
    private val waveformKeys = listOf("sawtooth-up", "sawtooth-down", "triangle", "square", "sine", "random")
    private val vibrationKeys = listOf("continuous", "pulse-fast", "pulse-slow", "sos", "double-beat")

    private lateinit var mainScroll: ScrollView
    private lateinit var tvAppTitle: TextView
    private lateinit var btnTrigger: Button
    private lateinit var btnGrantDnd: Button
    private lateinit var btnToggleGuide: Button
    private lateinit var layoutGuide: LinearLayout
    private lateinit var profileButtons: Map<String, Button>

    private lateinit var tvSectionScreen: TextView
    private lateinit var tvSectionSiren: TextView
    private lateinit var tvSectionVibration: TextView
    private lateinit var tvSectionFlash: TextView
    private lateinit var tvSectionGuide: TextView
    private lateinit var tvMerciPapout: TextView

    private lateinit var spScreenEnabled: Spinner
    private lateinit var spScreenHz: Spinner
    private lateinit var spScreenColorMode: Spinner
    private lateinit var spMaxBrightness: Spinner
    private lateinit var spShowAlertText: Spinner
    private lateinit var etAlertText: EditText
    private lateinit var spTextOrientation: Spinner
    private lateinit var spTextFitMode: Spinner

    private lateinit var spSirenEnabled: Spinner
    private lateinit var spSirenWaveform: Spinner
    private lateinit var spSirenMinHz: Spinner
    private lateinit var spSirenMaxHz: Spinner
    private lateinit var spSirenDuration: Spinner
    private lateinit var spForceMaxVolume: Spinner
    private lateinit var spBypassSilent: Spinner
    private lateinit var spRestoreVolume: Spinner

    private lateinit var spVibrationEnabled: Spinner
    private lateinit var spVibrationType: Spinner

    private lateinit var spTorchEnabled: Spinner
    private lateinit var spSyncTorch: Spinner
    private lateinit var spTorchHz: Spinner

    private var currentValidMaxValues: List<Int> = sirenFreqValues.filter { it > 800 }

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

        selectedAlarmId = AlarmSettings.getSelectedAlarmId(this)

        bindViews()
        setupStaticAdapters()
        loadProfileIntoUi(selectedAlarmId)
        attachListeners()
        ensureCameraPermission()
    }

    override fun onResume() {
        super.onResume()
        updateDndButtonLabel()
    }

    private fun bindViews() {
        mainScroll = findViewById(R.id.mainScroll)
        tvAppTitle = findViewById(R.id.tvAppTitle)
        btnTrigger = findViewById(R.id.btnTriggerAlarm)
        btnGrantDnd = findViewById(R.id.btnGrantDnd)
        btnToggleGuide = findViewById(R.id.btnToggleGuide)
        layoutGuide = findViewById(R.id.layoutGuide)

        profileButtons = mapOf(
            "jaune" to findViewById(R.id.btnProfileJaune),
            "orange" to findViewById(R.id.btnProfileOrange),
            "rouge" to findViewById(R.id.btnProfileRouge),
            "magenta" to findViewById(R.id.btnProfileMagenta),
            "bleue" to findViewById(R.id.btnProfileBleue)
        )

        tvSectionScreen = findViewById(R.id.tvSectionScreen)
        tvSectionSiren = findViewById(R.id.tvSectionSiren)
        tvSectionVibration = findViewById(R.id.tvSectionVibration)
        tvSectionFlash = findViewById(R.id.tvSectionFlash)
        tvSectionGuide = findViewById(R.id.tvSectionGuide)
        tvMerciPapout = findViewById(R.id.tvMerciPapout)

        spScreenEnabled = findViewById(R.id.spScreenEnabled)
        spScreenHz = findViewById(R.id.spScreenHz)
        spScreenColorMode = findViewById(R.id.spScreenColorMode)
        spMaxBrightness = findViewById(R.id.spMaxBrightness)
        spShowAlertText = findViewById(R.id.spShowAlertText)
        etAlertText = findViewById(R.id.etAlertText)
        spTextOrientation = findViewById(R.id.spTextOrientation)
        spTextFitMode = findViewById(R.id.spTextFitMode)

        spSirenEnabled = findViewById(R.id.spSirenEnabled)
        spSirenWaveform = findViewById(R.id.spSirenWaveform)
        spSirenMinHz = findViewById(R.id.spSirenMinHz)
        spSirenMaxHz = findViewById(R.id.spSirenMaxHz)
        spSirenDuration = findViewById(R.id.spSirenDuration)
        spForceMaxVolume = findViewById(R.id.spForceMaxVolume)
        spBypassSilent = findViewById(R.id.spBypassSilent)
        spRestoreVolume = findViewById(R.id.spRestoreVolume)

        spVibrationEnabled = findViewById(R.id.spVibrationEnabled)
        spVibrationType = findViewById(R.id.spVibrationType)

        spTorchEnabled = findViewById(R.id.spTorchEnabled)
        spSyncTorch = findViewById(R.id.spSyncTorch)
        spTorchHz = findViewById(R.id.spTorchHz)
    }

    private fun makeAdapter(items: List<String>): ArrayAdapter<String> {
        return ArrayAdapter(this, R.layout.spinner_item, items).apply {
            setDropDownViewResource(R.layout.spinner_dropdown_item)
        }
    }

    private fun setupStaticAdapters() {
        val onOff = listOf("Activé", "Désactivé")
        val yesNo = listOf("Oui", "Non")

        spScreenEnabled.adapter = makeAdapter(onOff)
        spScreenHz.adapter = makeAdapter(screenHzValues.map { "${it.toString().removeSuffix(".0")} Hz" })
        spMaxBrightness.adapter = makeAdapter(listOf("Activée (100% + écran allumé)", "Normale"))
        spShowAlertText.adapter = makeAdapter(listOf("Affiché", "Masqué"))
        spTextOrientation.adapter = makeAdapter(
            listOf("Normal (0°)", "Inversé (180°)", "Vertical gauche (-90°)", "Vertical droite (+90°)")
        )
        spTextFitMode.adapter = makeAdapter(
            listOf("Taille adaptée sur 1 ligne", "Plusieurs lignes sans scission de mot")
        )

        spSirenEnabled.adapter = makeAdapter(listOf("Activée", "Désactivée"))
        spSirenWaveform.adapter = makeAdapter(
            listOf(
                "Dent de scie croissante",
                "Dent de scie décroissante",
                "Triangle",
                "Carré",
                "Sinusoïdale",
                "Aléatoire"
            )
        )
        spSirenMinHz.adapter = makeAdapter(sirenFreqValues.filter { it < 7000 }.map { "$it Hz" })
        spSirenDuration.adapter = makeAdapter(sirenDurationMsValues.map { "${it / 1000.0} s" })
        spForceMaxVolume.adapter = makeAdapter(listOf("Tout forcer à 100% MAX", "Conserver volumes"))
        spBypassSilent.adapter = makeAdapter(listOf("Forcer même en silencieux", "Respecter silencieux"))
        spRestoreVolume.adapter = makeAdapter(listOf("Restaurer volumes initiaux", "Ne pas restaurer"))

        spVibrationEnabled.adapter = makeAdapter(onOff)
        spVibrationType.adapter = makeAdapter(
            listOf("Continu", "Pulsations rapides", "Pulsations lentes", "SOS", "Double battement")
        )

        spTorchEnabled.adapter = makeAdapter(onOff)
        spSyncTorch.adapter = makeAdapter(yesNo)
        spTorchHz.adapter = makeAdapter(torchHzValues.map { "${it.toString().removeSuffix(".0")} Hz" })
    }

    private fun refreshMaxHzSpinner(minHz: Int, desiredMaxHz: Int) {
        currentValidMaxValues = sirenFreqValues.filter { it > minHz }
        if (currentValidMaxValues.isEmpty()) currentValidMaxValues = listOf(7000)
        spSirenMaxHz.adapter = makeAdapter(currentValidMaxValues.map { "$it Hz" })
        val idx = currentValidMaxValues.indexOfFirst { it >= desiredMaxHz }.let {
            if (it >= 0) it else 0
        }
        spSirenMaxHz.setSelection(idx, false)
    }

    private fun loadProfileIntoUi(alarmId: String) {
        isHydrating = true
        selectedAlarmId = alarmId
        AlarmSettings.setSelectedAlarmId(this, alarmId)
        settings = AlarmSettings.load(this, alarmId)
        val profileTheme = AlarmSettings.themeFor(alarmId)

        // Update dynamic color-mode labels for this alarm color
        spScreenColorMode.adapter = makeAdapter(
            listOf("${profileTheme.shortLabel} / Blanc", "${profileTheme.shortLabel} / Noir", "${profileTheme.shortLabel} fixe")
        )

        // Apply active theme color to title, section headers, and all buttons
        tvAppTitle.text = profileTheme.label
        btnTrigger.text = "DÉCLENCHER ${profileTheme.label.uppercase()}"

        val accentTint = ColorStateList.valueOf(profileTheme.colorInt)
        btnTrigger.backgroundTintList = accentTint
        btnTrigger.setTextColor(profileTheme.textOnColorInt)
        btnGrantDnd.backgroundTintList = accentTint
        btnGrantDnd.setTextColor(profileTheme.textOnColorInt)
        btnToggleGuide.backgroundTintList = accentTint
        btnToggleGuide.setTextColor(profileTheme.textOnColorInt)

        listOf(tvSectionScreen, tvSectionSiren, tvSectionVibration, tvSectionFlash, tvSectionGuide, tvMerciPapout).forEach {
            it.setTextColor(profileTheme.colorInt)
        }

        profileButtons.forEach { (id, btn) ->
            val itemTheme = AlarmSettings.themeFor(id)
            if (id == alarmId) {
                btn.backgroundTintList = ColorStateList.valueOf(itemTheme.colorInt)
                btn.setTextColor(itemTheme.textOnColorInt)
            } else {
                btn.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#181C26"))
                btn.setTextColor(itemTheme.colorInt)
            }
        }

        // Hydrate dropdowns
        spScreenEnabled.setSelection(if (settings.screenFlashEnabled) 0 else 1, false)
        spScreenHz.setSelection(closestIndex(screenHzValues, settings.screenFlashHz), false)
        spScreenColorMode.setSelection(colorModeKeys.indexOf(settings.screenColorMode).coerceAtLeast(0), false)
        spMaxBrightness.setSelection(if (settings.screenMaxBrightness) 0 else 1, false)
        spShowAlertText.setSelection(if (settings.showAlertText) 0 else 1, false)
        etAlertText.setText(settings.alertText)
        spTextOrientation.setSelection(orientationKeys.indexOf(settings.textOrientation).coerceAtLeast(0), false)
        spTextFitMode.setSelection(fitModeKeys.indexOf(settings.textFitMode).coerceAtLeast(0), false)

        spSirenEnabled.setSelection(if (settings.sirenEnabled) 0 else 1, false)
        spSirenWaveform.setSelection(waveformKeys.indexOf(settings.sirenWaveform).coerceAtLeast(0), false)
        val minList = sirenFreqValues.filter { it < 7000 }
        val minIdx = minList.indexOfFirst { it >= settings.sirenMinHz }.coerceAtLeast(0)
        spSirenMinHz.setSelection(minIdx, false)
        refreshMaxHzSpinner(minList[minIdx], settings.sirenMaxHz)

        val durIdx = sirenDurationMsValues.indexOfFirst { it >= settings.sirenSweepMs }.coerceAtLeast(0)
        spSirenDuration.setSelection(durIdx, false)
        spForceMaxVolume.setSelection(if (settings.forceMaxVolume) 0 else 1, false)
        spBypassSilent.setSelection(if (settings.bypassSilentMode) 0 else 1, false)
        spRestoreVolume.setSelection(if (settings.restoreVolumeOnAck) 0 else 1, false)

        spVibrationEnabled.setSelection(if (settings.vibrationEnabled) 0 else 1, false)
        spVibrationType.setSelection(vibrationKeys.indexOf(settings.vibrationType).coerceAtLeast(0), false)

        spTorchEnabled.setSelection(if (settings.torchEnabled) 0 else 1, false)
        spSyncTorch.setSelection(if (settings.syncTorchWithScreen) 0 else 1, false)
        spTorchHz.setSelection(closestIndex(torchHzValues, settings.torchFlashHz), false)
        spTorchHz.isEnabled = !settings.syncTorchWithScreen

        updateDndButtonLabel()
        isHydrating = false
    }

    private fun closestIndex(values: List<Float>, target: Float): Int {
        var bestIdx = 0
        var bestDiff = Float.MAX_VALUE
        values.forEachIndexed { i, v ->
            val d = kotlin.math.abs(v - target)
            if (d < bestDiff) {
                bestDiff = d
                bestIdx = i
            }
        }
        return bestIdx
    }

    private fun saveFromUi() {
        if (isHydrating) return
        val minList = sirenFreqValues.filter { it < 7000 }
        val minHz = minList.getOrElse(spSirenMinHz.selectedItemPosition) { 800 }
        val maxHz = currentValidMaxValues.getOrElse(spSirenMaxHz.selectedItemPosition) { 7000 }
            .coerceAtLeast(minHz + 50)
        val profileTheme = AlarmSettings.themeFor(selectedAlarmId)

        settings = AlarmSettings(
            alarmId = selectedAlarmId,
            screenFlashEnabled = spScreenEnabled.selectedItemPosition == 0,
            screenFlashHz = screenHzValues.getOrElse(spScreenHz.selectedItemPosition) { 6f },
            screenColorMode = colorModeKeys.getOrElse(spScreenColorMode.selectedItemPosition) { "color-white" },
            screenMaxBrightness = spMaxBrightness.selectedItemPosition == 0,
            showAlertText = spShowAlertText.selectedItemPosition == 0,
            alertText = etAlertText.text.toString().ifBlank { profileTheme.defaultMessage },
            textOrientation = orientationKeys.getOrElse(spTextOrientation.selectedItemPosition) { "0" },
            textFitMode = fitModeKeys.getOrElse(spTextFitMode.selectedItemPosition) { "single-line" },

            sirenEnabled = spSirenEnabled.selectedItemPosition == 0,
            sirenWaveform = waveformKeys.getOrElse(spSirenWaveform.selectedItemPosition) { "sawtooth-up" },
            sirenMinHz = minHz,
            sirenMaxHz = maxHz,
            sirenSweepMs = sirenDurationMsValues.getOrElse(spSirenDuration.selectedItemPosition) { 1400L },
            forceMaxVolume = spForceMaxVolume.selectedItemPosition == 0,
            bypassSilentMode = spBypassSilent.selectedItemPosition == 0,
            restoreVolumeOnAck = spRestoreVolume.selectedItemPosition == 0,

            vibrationEnabled = spVibrationEnabled.selectedItemPosition == 0,
            vibrationType = vibrationKeys.getOrElse(spVibrationType.selectedItemPosition) { "pulse-fast" },

            torchEnabled = spTorchEnabled.selectedItemPosition == 0,
            syncTorchWithScreen = spSyncTorch.selectedItemPosition == 0,
            torchFlashHz = torchHzValues.getOrElse(spTorchHz.selectedItemPosition) { 5f }
        )
        AlarmSettings.save(this, settings)
    }

    private fun attachListeners() {
        profileButtons.forEach { (id, btn) ->
            btn.setOnClickListener {
                if (id != selectedAlarmId) {
                    loadProfileIntoUi(id)
                }
            }
        }

        val saveListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, pos: Int, id: Long) {
                if (!isHydrating) {
                    spTorchHz.isEnabled = spSyncTorch.selectedItemPosition != 0
                    saveFromUi()
                }
            }
            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }

        listOf(
            spScreenEnabled, spScreenHz, spScreenColorMode, spMaxBrightness,
            spShowAlertText, spTextOrientation, spTextFitMode,
            spSirenEnabled, spSirenWaveform, spSirenMaxHz, spSirenDuration,
            spForceMaxVolume, spBypassSilent, spRestoreVolume,
            spVibrationEnabled, spVibrationType,
            spTorchEnabled, spSyncTorch, spTorchHz
        ).forEach { it.onItemSelectedListener = saveListener }

        spSirenMinHz.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, pos: Int, id: Long) {
                if (isHydrating) return
                val minList = sirenFreqValues.filter { it < 7000 }
                val newMin = minList.getOrElse(pos) { 800 }
                val oldMax = currentValidMaxValues.getOrElse(spSirenMaxHz.selectedItemPosition) { 7000 }
                isHydrating = true
                refreshMaxHzSpinner(newMin, oldMax)
                isHydrating = false
                saveFromUi()
            }
            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }

        etAlertText.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                saveFromUi()
            }
        })

        btnGrantDnd.setOnClickListener {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (!nm.isNotificationPolicyAccessGranted) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            } else {
                Toast.makeText(this, "Accès Ne Pas Déranger déjà autorisé.", Toast.LENGTH_SHORT).show()
            }
        }

        btnToggleGuide.setOnClickListener {
            mainScroll.post {
                mainScroll.smoothScrollTo(0, layoutGuide.top)
            }
        }

        btnTrigger.setOnClickListener {
            saveFromUi()
            ensureCameraPermission()
            startActivity(
                Intent(this, AlarmActivity::class.java).apply {
                    putExtra(RoutineTriggerActivity.EXTRA_ALARM_ID, selectedAlarmId)
                }
            )
        }
    }

    private fun updateDndButtonLabel() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        btnGrantDnd.text = if (nm.isNotificationPolicyAccessGranted) {
            "Mode Silencieux / NPD : Autorisé ✓"
        } else {
            "Autoriser Mode Silencieux / NPD"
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
