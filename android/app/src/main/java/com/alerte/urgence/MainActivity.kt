package com.alerte.urgence

import android.Manifest
import android.app.NotificationManager
import android.content.ClipData
import android.content.ClipboardManager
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
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton
import java.net.URLEncoder

class MainActivity : AppCompatActivity() {

    private enum class ScreenPage { HOME, SETTINGS, GUIDE }
    private enum class SettingsTab { SCREEN, SIREN, VIBRATION, FLASH, MORSE, AUTOACK, TRANSFER }

    private var currentPage: ScreenPage = ScreenPage.HOME
    private var currentTab: SettingsTab = SettingsTab.SCREEN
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
    private val sirenVolumeValues = listOf(10, 20, 30, 40, 50, 60, 70, 80, 90, 100)
    private val morseDotMsValues = listOf(80, 120, 150, 200, 250, 300, 400, 500)
    private val morseDotLabels = listOf(
        "Rapide (80 ms/point)",
        "Soutenu (120 ms/point)",
        "Standard (150 ms/point)",
        "Clair (200 ms/point)",
        "Modéré (250 ms/point)",
        "Lent (300 ms/point)",
        "Très lent (400 ms/point)",
        "Ultra lent (500 ms/point)"
    )
    private val autoAckSecondsValues = listOf(0, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240, 300)
    private val autoAckLabels = listOf(
        "Désactivé (manuel)",
        "10 s",
        "15 s",
        "20 s",
        "30 s",
        "45 s",
        "1 min (60 s)",
        "1 min 30 s",
        "2 min",
        "2 min 30 s",
        "3 min",
        "4 min",
        "5 min (300 s)"
    )

    private val colorModeKeys = listOf("color-white", "color-black", "solid-color")
    private val orientationKeys = listOf("0", "180", "-90", "90")
    private val fitModeKeys = listOf("single-line", "multi-line")
    private val waveformKeys = listOf("sawtooth-up", "sawtooth-down", "triangle", "square", "sine", "random")
    private val vibrationKeys = listOf("continuous", "pulse-fast", "pulse-slow", "sos", "double-beat", "morse")

    // Screens
    private lateinit var screenHome: ScrollView
    private lateinit var screenSettings: LinearLayout
    private lateinit var screenGuide: LinearLayout

    // Home views
    private lateinit var tvAppTitle: TextView
    private lateinit var tvActiveSubtitle: TextView
    private lateinit var tvActiveAlarmsHeader: TextView
    private lateinit var llActiveAlarmButtons: LinearLayout
    private lateinit var btnTrigger: MaterialButton
    private lateinit var btnOpenSettingsScreen: MaterialButton
    private lateinit var btnOpenGuideScreen: MaterialButton
    private lateinit var btnOpenDecoderScreen: MaterialButton

    // Secondary settings header & tabs
    private lateinit var btnBackFromSettings: MaterialButton
    private lateinit var tvSettingsTitle: TextView
    private lateinit var btnImportExport: MaterialButton
    private lateinit var btnTestFromSettings: MaterialButton
    private lateinit var spSettingsAlarm: Spinner
    private lateinit var btnTabScreen: MaterialButton
    private lateinit var btnTabSiren: MaterialButton
    private lateinit var btnTabVibration: MaterialButton
    private lateinit var btnTabFlash: MaterialButton
    private lateinit var btnTabMorse: MaterialButton
    private lateinit var btnTabAutoAck: MaterialButton
    private lateinit var settingsScroll: ScrollView

    private lateinit var panelScreen: LinearLayout
    private lateinit var panelSiren: LinearLayout
    private lateinit var panelVibration: LinearLayout
    private lateinit var panelFlash: LinearLayout
    private lateinit var panelMorse: LinearLayout
    private lateinit var panelAutoAck: LinearLayout
    private lateinit var panelTransfer: LinearLayout

    // Guide views
    private lateinit var btnBackFromGuide: MaterialButton
    private lateinit var btnGrantDndGuide: MaterialButton
    private lateinit var btnGrantDndSettings: MaterialButton
    private lateinit var tvSectionGuide: TextView
    private lateinit var tvMerciPapout: TextView
    private lateinit var tvRoutineConfigUri: TextView
    private lateinit var btnCopyConfigUri: MaterialButton

    // Dropdowns & inputs
    private lateinit var spScreenEnabled: Spinner
    private lateinit var spScreenHz: Spinner
    private lateinit var spScreenColorMode: Spinner
    private lateinit var spMaxBrightness: Spinner
    private lateinit var spShowAlertText: Spinner
    private lateinit var etAlertText: EditText
    private lateinit var spTextOrientation: Spinner
    private lateinit var spTextFitMode: Spinner

    private lateinit var spSirenEnabled: Spinner
    private lateinit var spSirenMorse: Spinner
    private lateinit var spSirenWaveform: Spinner
    private lateinit var spSirenMinHz: Spinner
    private lateinit var spSirenMaxHz: Spinner
    private lateinit var spSirenDuration: Spinner
    private lateinit var spSirenVolume: Spinner
    private lateinit var spForceMaxVolume: Spinner
    private lateinit var spBypassSilent: Spinner
    private lateinit var spRestoreVolume: Spinner

    private lateinit var spVibrationEnabled: Spinner
    private lateinit var spVibrationType: Spinner

    private lateinit var spTorchEnabled: Spinner
    private lateinit var spSyncTorch: Spinner
    private lateinit var spTorchHz: Spinner

    private lateinit var spMorseSpeed: Spinner
    private lateinit var tvMorseModulesStatus: TextView
    private lateinit var tvMorsePreview: TextView

    private lateinit var spAutoAckSeconds: Spinner
    private lateinit var spAlarmActive: Spinner
    private lateinit var tvActiveCountInfo: TextView

    private lateinit var etExportCode: EditText
    private lateinit var btnCopyExportCode: MaterialButton
    private lateinit var tvExportMorsePreview: TextView
    private lateinit var etImportCode: EditText
    private lateinit var btnPasteImportCode: MaterialButton
    private lateinit var btnImportCode: MaterialButton
    private lateinit var tvImportFeedback: TextView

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
        showPage(ScreenPage.HOME)
        showSettingsTab(SettingsTab.SCREEN)
        ensureCameraPermission()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (currentPage != ScreenPage.HOME) {
                    showPage(ScreenPage.HOME)
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onResume() {
        super.onResume()
        updateDndButtonLabels()
        // Recharge au cas où une Routine a modifié les paramètres en arrière-plan
        loadProfileIntoUi(AlarmSettings.getSelectedAlarmId(this))
    }

    private fun bindViews() {
        screenHome = findViewById(R.id.screenHome)
        screenSettings = findViewById(R.id.screenSettings)
        screenGuide = findViewById(R.id.screenGuide)

        tvAppTitle = findViewById(R.id.tvAppTitle)
        tvActiveSubtitle = findViewById(R.id.tvActiveSubtitle)
        tvActiveAlarmsHeader = findViewById(R.id.tvActiveAlarmsHeader)
        llActiveAlarmButtons = findViewById(R.id.llActiveAlarmButtons)
        btnTrigger = findViewById(R.id.btnTriggerAlarm)
        btnOpenSettingsScreen = findViewById(R.id.btnOpenSettingsScreen)
        btnOpenGuideScreen = findViewById(R.id.btnOpenGuideScreen)
        btnOpenDecoderScreen = findViewById(R.id.btnOpenDecoderScreen)

        btnBackFromSettings = findViewById(R.id.btnBackFromSettings)
        tvSettingsTitle = findViewById(R.id.tvSettingsTitle)
        btnImportExport = findViewById(R.id.btnImportExport)
        btnTestFromSettings = findViewById(R.id.btnTestFromSettings)
        spSettingsAlarm = findViewById(R.id.spSettingsAlarm)
        btnTabScreen = findViewById(R.id.btnTabScreen)
        btnTabSiren = findViewById(R.id.btnTabSiren)
        btnTabVibration = findViewById(R.id.btnTabVibration)
        btnTabFlash = findViewById(R.id.btnTabFlash)
        btnTabMorse = findViewById(R.id.btnTabMorse)
        btnTabAutoAck = findViewById(R.id.btnTabAutoAck)
        settingsScroll = findViewById(R.id.settingsScroll)

        panelScreen = findViewById(R.id.panelScreen)
        panelSiren = findViewById(R.id.panelSiren)
        panelVibration = findViewById(R.id.panelVibration)
        panelFlash = findViewById(R.id.panelFlash)
        panelMorse = findViewById(R.id.panelMorse)
        panelAutoAck = findViewById(R.id.panelAutoAck)
        panelTransfer = findViewById(R.id.panelTransfer)

        btnBackFromGuide = findViewById(R.id.btnBackFromGuide)
        btnGrantDndGuide = findViewById(R.id.btnGrantDndGuide)
        btnGrantDndSettings = findViewById(R.id.btnGrantDndSettings)
        tvSectionGuide = findViewById(R.id.tvSectionGuide)
        tvMerciPapout = findViewById(R.id.tvMerciPapout)
        tvRoutineConfigUri = findViewById(R.id.tvRoutineConfigUri)
        btnCopyConfigUri = findViewById(R.id.btnCopyConfigUri)

        spScreenEnabled = findViewById(R.id.spScreenEnabled)
        spScreenHz = findViewById(R.id.spScreenHz)
        spScreenColorMode = findViewById(R.id.spScreenColorMode)
        spMaxBrightness = findViewById(R.id.spMaxBrightness)
        spShowAlertText = findViewById(R.id.spShowAlertText)
        etAlertText = findViewById(R.id.etAlertText)
        spTextOrientation = findViewById(R.id.spTextOrientation)
        spTextFitMode = findViewById(R.id.spTextFitMode)

        spSirenEnabled = findViewById(R.id.spSirenEnabled)
        spSirenMorse = findViewById(R.id.spSirenMorse)
        spSirenWaveform = findViewById(R.id.spSirenWaveform)
        spSirenMinHz = findViewById(R.id.spSirenMinHz)
        spSirenMaxHz = findViewById(R.id.spSirenMaxHz)
        spSirenDuration = findViewById(R.id.spSirenDuration)
        spSirenVolume = findViewById(R.id.spSirenVolume)
        spForceMaxVolume = findViewById(R.id.spForceMaxVolume)
        spBypassSilent = findViewById(R.id.spBypassSilent)
        spRestoreVolume = findViewById(R.id.spRestoreVolume)

        spVibrationEnabled = findViewById(R.id.spVibrationEnabled)
        spVibrationType = findViewById(R.id.spVibrationType)

        spTorchEnabled = findViewById(R.id.spTorchEnabled)
        spSyncTorch = findViewById(R.id.spSyncTorch)
        spTorchHz = findViewById(R.id.spTorchHz)

        spMorseSpeed = findViewById(R.id.spMorseSpeed)
        tvMorseModulesStatus = findViewById(R.id.tvMorseModulesStatus)
        tvMorsePreview = findViewById(R.id.tvMorsePreview)

        spAutoAckSeconds = findViewById(R.id.spAutoAckSeconds)
        spAlarmActive = findViewById(R.id.spAlarmActive)
        tvActiveCountInfo = findViewById(R.id.tvActiveCountInfo)

        etExportCode = findViewById(R.id.etExportCode)
        btnCopyExportCode = findViewById(R.id.btnCopyExportCode)
        tvExportMorsePreview = findViewById(R.id.tvExportMorsePreview)
        etImportCode = findViewById(R.id.etImportCode)
        btnPasteImportCode = findViewById(R.id.btnPasteImportCode)
        btnImportCode = findViewById(R.id.btnImportCode)
        tvImportFeedback = findViewById(R.id.tvImportFeedback)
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
        spScreenHz.adapter = makeAdapter(
            screenHzValues.map { "${it.toString().removeSuffix(".0")} Hz" } + "Code Morse (message)"
        )
        spMaxBrightness.adapter = makeAdapter(listOf("Activée (100% + écran allumé)", "Normale"))
        spShowAlertText.adapter = makeAdapter(listOf("Affiché", "Masqué"))
        spTextOrientation.adapter = makeAdapter(
            listOf("Normal (0°)", "Inversé (180°)", "Vertical gauche (-90°)", "Vertical droite (+90°)")
        )
        spTextFitMode.adapter = makeAdapter(
            listOf("Taille adaptée sur 1 ligne", "Plusieurs lignes sans scission de mot")
        )

        spSirenEnabled.adapter = makeAdapter(listOf("Activée", "Désactivée"))
        spSirenMorse.adapter = makeAdapter(
            listOf("Fréquence alternée (normale)", "Code Morse (fréquence haute uniquement)")
        )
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
        spSirenVolume.adapter = makeAdapter(sirenVolumeValues.map { "$it %" })
        spForceMaxVolume.adapter = makeAdapter(listOf("Tout forcer à 100% MAX", "Conserver volumes"))
        spBypassSilent.adapter = makeAdapter(listOf("Forcer même en silencieux", "Respecter silencieux"))
        spRestoreVolume.adapter = makeAdapter(listOf("Restaurer volumes initiaux", "Ne pas restaurer"))

        spVibrationEnabled.adapter = makeAdapter(onOff)
        spVibrationType.adapter = makeAdapter(
            listOf(
                "Continu",
                "Pulsations rapides",
                "Pulsations lentes",
                "SOS",
                "Double battement",
                "Code Morse (message)"
            )
        )

        spTorchEnabled.adapter = makeAdapter(onOff)
        spSyncTorch.adapter = makeAdapter(yesNo)
        spTorchHz.adapter = makeAdapter(
            torchHzValues.map { "${it.toString().removeSuffix(".0")} Hz" } + "Code Morse (message)"
        )

        spMorseSpeed.adapter = makeAdapter(morseDotLabels)
        spAutoAckSeconds.adapter = makeAdapter(autoAckLabels)
        spAlarmActive.adapter = makeAdapter(
            listOf("Active (visible sur l'accueil)", "Masquée (désactivée)")
        )
    }

    private fun refreshAlarmSelectorSpinner() {
        val prevHydrating = isHydrating
        isHydrating = true
        val labels = AlarmSettings.PROFILES.map { theme ->
            val isActive = AlarmSettings.load(this, theme.id).active
            "${theme.label} (${if (isActive) "active" else "masquée"})"
        }
        spSettingsAlarm.adapter = makeAdapter(labels)
        val idx = AlarmSettings.PROFILES.indexOfFirst { it.id == selectedAlarmId }.coerceAtLeast(0)
        spSettingsAlarm.setSelection(idx, false)
        isHydrating = prevHydrating
    }

    private fun renderActiveHomeButtons() {
        val activeProfiles = AlarmSettings.getActiveProfiles(this)
        val count = activeProfiles.size
        tvActiveAlarmsHeader.text =
            "Choix de la couleur de l'alerte ($count active${if (count > 1) "s" else ""})"

        llActiveAlarmButtons.removeAllViews()
        val density = resources.displayMetrics.density
        val gap = (6 * density).toInt()
        val rowGap = (8 * density).toInt()
        val btnHeight = (48 * density).toInt()
        val perRow = if (count <= 2) 2 else 3

        val rows = activeProfiles.chunked(perRow)
        rows.forEachIndexed { rowIdx, rowItems ->
            val rowLayout = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    if (rowIdx > 0) topMargin = rowGap
                }
            }

            rowItems.forEachIndexed { colIdx, itemTheme ->
                val isSelected = itemTheme.id == selectedAlarmId
                val btn = MaterialButton(this).apply {
                    text = itemTheme.shortLabel
                    isAllCaps = false
                    textSize = 13f
                    setTypeface(null, android.graphics.Typeface.BOLD)
                    insetTop = 0
                    insetBottom = 0
                    setPadding(0, 0, 0, 0)
                    cornerRadius = (12 * density).toInt()
                    strokeWidth = (1.5f * density).toInt()
                    strokeColor = ColorStateList.valueOf(itemTheme.colorInt)
                    if (isSelected) {
                        backgroundTintList = ColorStateList.valueOf(itemTheme.colorInt)
                        setTextColor(itemTheme.textOnColorInt)
                    } else {
                        backgroundTintList = ColorStateList.valueOf(Color.parseColor("#181C26"))
                        setTextColor(itemTheme.colorInt)
                    }
                    layoutParams = LinearLayout.LayoutParams(0, btnHeight, 1f).apply {
                        if (colIdx < rowItems.size - 1) marginEnd = gap
                    }
                    setOnClickListener {
                        if (itemTheme.id != selectedAlarmId) {
                            loadProfileIntoUi(itemTheme.id)
                        }
                    }
                }
                rowLayout.addView(btn)
            }
            llActiveAlarmButtons.addView(rowLayout)
        }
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

    private fun showPage(page: ScreenPage) {
        currentPage = page
        if (page == ScreenPage.HOME) {
            val activeList = AlarmSettings.getActiveProfiles(this)
            if (activeList.isNotEmpty() && activeList.none { it.id == selectedAlarmId }) {
                loadProfileIntoUi(activeList.first().id)
            } else {
                renderActiveHomeButtons()
            }
        }
        screenHome.visibility = if (page == ScreenPage.HOME) View.VISIBLE else View.GONE
        screenSettings.visibility = if (page == ScreenPage.SETTINGS) View.VISIBLE else View.GONE
        screenGuide.visibility = if (page == ScreenPage.GUIDE) View.VISIBLE else View.GONE
    }

    private fun showSettingsTab(tab: SettingsTab) {
        currentTab = tab
        panelScreen.visibility = if (tab == SettingsTab.SCREEN) View.VISIBLE else View.GONE
        panelSiren.visibility = if (tab == SettingsTab.SIREN) View.VISIBLE else View.GONE
        panelVibration.visibility = if (tab == SettingsTab.VIBRATION) View.VISIBLE else View.GONE
        panelFlash.visibility = if (tab == SettingsTab.FLASH) View.VISIBLE else View.GONE
        panelMorse.visibility = if (tab == SettingsTab.MORSE) View.VISIBLE else View.GONE
        panelAutoAck.visibility = if (tab == SettingsTab.AUTOACK) View.VISIBLE else View.GONE
        panelTransfer.visibility = if (tab == SettingsTab.TRANSFER) View.VISIBLE else View.GONE
        settingsScroll.scrollTo(0, 0)
        applyTabStyles()
        refreshDerivedPreviews()
    }

    private fun applyTabStyles() {
        val profileTheme = AlarmSettings.themeFor(selectedAlarmId)
        val tabMap = mapOf(
            SettingsTab.SCREEN to btnTabScreen,
            SettingsTab.SIREN to btnTabSiren,
            SettingsTab.VIBRATION to btnTabVibration,
            SettingsTab.FLASH to btnTabFlash,
            SettingsTab.MORSE to btnTabMorse,
            SettingsTab.AUTOACK to btnTabAutoAck
        )
        tabMap.forEach { (tab, btn) ->
            if (tab == currentTab) {
                btn.backgroundTintList = ColorStateList.valueOf(profileTheme.colorInt)
                btn.setTextColor(profileTheme.textOnColorInt)
                btn.strokeColor = ColorStateList.valueOf(profileTheme.colorInt)
            } else {
                btn.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#141821"))
                btn.setTextColor(profileTheme.colorInt)
                btn.strokeColor = ColorStateList.valueOf(profileTheme.colorInt)
            }
        }

        if (currentTab == SettingsTab.TRANSFER) {
            btnImportExport.backgroundTintList = ColorStateList.valueOf(profileTheme.colorInt)
            btnImportExport.setTextColor(profileTheme.textOnColorInt)
            btnImportExport.strokeColor = ColorStateList.valueOf(profileTheme.colorInt)
        } else {
            btnImportExport.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#141821"))
            btnImportExport.setTextColor(profileTheme.colorInt)
            btnImportExport.strokeColor = ColorStateList.valueOf(profileTheme.colorInt)
        }
    }

    private fun loadProfileIntoUi(alarmId: String) {
        isHydrating = true
        selectedAlarmId = alarmId
        AlarmSettings.setSelectedAlarmId(this, alarmId)
        settings = AlarmSettings.load(this, alarmId)
        val profileTheme = AlarmSettings.themeFor(alarmId)

        spScreenColorMode.adapter = makeAdapter(
            listOf(
                "${profileTheme.shortLabel} / Blanc",
                "${profileTheme.shortLabel} / Noir",
                "${profileTheme.shortLabel} fixe"
            )
        )

        tvAppTitle.text = profileTheme.label
        tvAppTitle.setTextColor(profileTheme.colorInt)
        tvActiveSubtitle.text = "Profil actif : ${profileTheme.label}"
        tvSettingsTitle.text = profileTheme.shortLabel
        tvSettingsTitle.setTextColor(profileTheme.colorInt)

        btnTrigger.text = "DÉCLENCHER ${profileTheme.label.uppercase()}"
        val accentTint = ColorStateList.valueOf(profileTheme.colorInt)
        btnTrigger.backgroundTintList = accentTint
        btnTrigger.setTextColor(profileTheme.textOnColorInt)

        listOf(btnOpenSettingsScreen, btnOpenGuideScreen, btnOpenDecoderScreen).forEach { btn ->
            btn.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#141821"))
            btn.setTextColor(profileTheme.colorInt)
            btn.strokeColor = accentTint
        }

        listOf(btnTestFromSettings, btnGrantDndSettings, btnGrantDndGuide, btnCopyExportCode, btnImportCode, btnCopyConfigUri).forEach { btn ->
            btn.backgroundTintList = accentTint
            btn.setTextColor(profileTheme.textOnColorInt)
        }

        tvMorsePreview.setTextColor(profileTheme.colorInt)
        tvExportMorsePreview.setTextColor(profileTheme.colorInt)
        tvSectionGuide.setTextColor(profileTheme.colorInt)
        tvMerciPapout.setTextColor(profileTheme.colorInt)

        refreshAlarmSelectorSpinner()
        renderActiveHomeButtons()
        applyTabStyles()

        // Hydrate dropdowns
        spScreenEnabled.setSelection(if (settings.screenFlashEnabled) 0 else 1, false)
        val screenHzPos = if (settings.screenMorseEnabled) screenHzValues.size else closestIndex(screenHzValues, settings.screenFlashHz)
        spScreenHz.setSelection(screenHzPos, false)
        spScreenColorMode.setSelection(colorModeKeys.indexOf(settings.screenColorMode).coerceAtLeast(0), false)
        spMaxBrightness.setSelection(if (settings.screenMaxBrightness) 0 else 1, false)
        spShowAlertText.setSelection(if (settings.showAlertText) 0 else 1, false)
        etAlertText.setText(settings.alertText)
        spTextOrientation.setSelection(orientationKeys.indexOf(settings.textOrientation).coerceAtLeast(0), false)
        spTextFitMode.setSelection(fitModeKeys.indexOf(settings.textFitMode).coerceAtLeast(0), false)

        spSirenEnabled.setSelection(if (settings.sirenEnabled) 0 else 1, false)
        spSirenMorse.setSelection(if (settings.sirenMorseEnabled) 1 else 0, false)
        spSirenWaveform.setSelection(waveformKeys.indexOf(settings.sirenWaveform).coerceAtLeast(0), false)
        val minList = sirenFreqValues.filter { it < 7000 }
        val minIdx = minList.indexOfFirst { it >= settings.sirenMinHz }.coerceAtLeast(0)
        spSirenMinHz.setSelection(minIdx, false)
        refreshMaxHzSpinner(minList[minIdx], settings.sirenMaxHz)

        val durIdx = sirenDurationMsValues.indexOfFirst { it >= settings.sirenSweepMs }.coerceAtLeast(0)
        spSirenDuration.setSelection(durIdx, false)
        val volIdx = sirenVolumeValues.indexOfFirst { it >= settings.sirenVolume }.let {
            if (it >= 0) it else sirenVolumeValues.lastIndex
        }
        spSirenVolume.setSelection(volIdx, false)
        spForceMaxVolume.setSelection(if (settings.forceMaxVolume) 0 else 1, false)
        spBypassSilent.setSelection(if (settings.bypassSilentMode) 0 else 1, false)
        spRestoreVolume.setSelection(if (settings.restoreVolumeOnAck) 0 else 1, false)

        spVibrationEnabled.setSelection(if (settings.vibrationEnabled) 0 else 1, false)
        spVibrationType.setSelection(vibrationKeys.indexOf(settings.vibrationType).coerceAtLeast(0), false)

        spTorchEnabled.setSelection(if (settings.torchEnabled) 0 else 1, false)
        spSyncTorch.setSelection(if (settings.syncTorchWithScreen) 0 else 1, false)
        val torchHzPos = if (settings.torchMorseEnabled) torchHzValues.size else closestIndex(torchHzValues, settings.torchFlashHz)
        spTorchHz.setSelection(torchHzPos, false)

        val morseIdx = morseDotMsValues.indexOf(settings.morseDotMs).let { if (it >= 0) it else 3 }
        spMorseSpeed.setSelection(morseIdx, false)

        val autoAckIdx = autoAckSecondsValues.indexOf(settings.autoAckSeconds).coerceAtLeast(0)
        spAutoAckSeconds.setSelection(autoAckIdx, false)
        spAlarmActive.setSelection(if (settings.active) 0 else 1, false)

        updateMorseDependentControls()
        refreshDerivedPreviews()
        updateDndButtonLabels()
        isHydrating = false
    }

    private fun refreshDerivedPreviews() {
        val profileTheme = AlarmSettings.themeFor(selectedAlarmId)
        val msg = settings.alertText.ifBlank { profileTheme.defaultMessage }
        tvMorsePreview.text = MorseCodec.textToMorseDisplay(msg).ifEmpty { "··· ——— ···" }

        val torchIsMorse =
            settings.torchMorseEnabled || (settings.syncTorchWithScreen && settings.screenMorseEnabled)
        tvMorseModulesStatus.text = listOf(
            "Écran : ${if (settings.screenFlashEnabled && settings.screenMorseEnabled) "Actif" else "Inactif"}",
            "Sirène : ${if (settings.sirenEnabled && settings.sirenMorseEnabled) "Actif" else "Inactif"}",
            "Vibreur : ${if (settings.vibrationEnabled && settings.vibrationType == "morse") "Actif" else "Inactif"}",
            "Flash : ${if (settings.torchEnabled && torchIsMorse) "Actif" else "Inactif"}"
        ).joinToString("  ·  ")

        val activeCount = AlarmSettings.getActiveProfiles(this).size
        tvActiveCountInfo.text =
            "$activeCount / ${AlarmSettings.PROFILES.size} alarmes actives sur la page principale."

        val exportCode = AlarmCodec.encode(settings)
        etExportCode.setText(exportCode)
        tvExportMorsePreview.text = MorseCodec.textToMorseDisplay(exportCode)

        val encoded = URLEncoder.encode(exportCode, "UTF-8")
        tvRoutineConfigUri.text = "alerte-urgence://configure?code=$encoded"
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

        var nextActive = spAlarmActive.selectedItemPosition == 0
        if (!nextActive && settings.active) {
            val otherActive = AlarmSettings.PROFILES.count {
                it.id != selectedAlarmId && AlarmSettings.load(this, it.id).active
            }
            if (otherActive == 0) {
                nextActive = true
                isHydrating = true
                spAlarmActive.setSelection(0, false)
                isHydrating = false
                Toast.makeText(
                    this,
                    "Au moins 1 alarme doit rester active sur la page principale.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }

        val screenMorseSelected = spScreenHz.selectedItemPosition == screenHzValues.size
        val nextScreenHz = if (screenMorseSelected) {
            settings.screenFlashHz
        } else {
            screenHzValues.getOrElse(spScreenHz.selectedItemPosition) { 6f }
        }
        val torchMorseSelected = spTorchHz.selectedItemPosition == torchHzValues.size
        val nextTorchHz = if (torchMorseSelected) {
            settings.torchFlashHz
        } else {
            torchHzValues.getOrElse(spTorchHz.selectedItemPosition) { 5f }
        }

        val activeChanged = nextActive != settings.active

        settings = AlarmSettings(
            alarmId = selectedAlarmId,
            active = nextActive,
            screenFlashEnabled = spScreenEnabled.selectedItemPosition == 0,
            screenFlashHz = nextScreenHz,
            screenColorMode = colorModeKeys.getOrElse(spScreenColorMode.selectedItemPosition) { "color-white" },
            screenMaxBrightness = spMaxBrightness.selectedItemPosition == 0,
            showAlertText = spShowAlertText.selectedItemPosition == 0,
            alertText = etAlertText.text.toString().ifBlank { profileTheme.defaultMessage },
            textOrientation = orientationKeys.getOrElse(spTextOrientation.selectedItemPosition) { "0" },
            textFitMode = fitModeKeys.getOrElse(spTextFitMode.selectedItemPosition) { "single-line" },

            sirenEnabled = spSirenEnabled.selectedItemPosition == 0,
            sirenMorseEnabled = spSirenMorse.selectedItemPosition == 1,
            sirenWaveform = waveformKeys.getOrElse(spSirenWaveform.selectedItemPosition) { "sawtooth-up" },
            sirenMinHz = minHz,
            sirenMaxHz = maxHz,
            sirenSweepMs = sirenDurationMsValues.getOrElse(spSirenDuration.selectedItemPosition) { 1400L },
            sirenVolume = sirenVolumeValues.getOrElse(spSirenVolume.selectedItemPosition) { 100 },
            forceMaxVolume = spForceMaxVolume.selectedItemPosition == 0,
            bypassSilentMode = spBypassSilent.selectedItemPosition == 0,
            restoreVolumeOnAck = spRestoreVolume.selectedItemPosition == 0,

            vibrationEnabled = spVibrationEnabled.selectedItemPosition == 0,
            vibrationType = vibrationKeys.getOrElse(spVibrationType.selectedItemPosition) { "pulse-fast" },

            torchEnabled = spTorchEnabled.selectedItemPosition == 0,
            syncTorchWithScreen = spSyncTorch.selectedItemPosition == 0,
            torchFlashHz = nextTorchHz,
            screenMorseEnabled = screenMorseSelected,
            torchMorseEnabled = torchMorseSelected,
            morseDotMs = morseDotMsValues.getOrElse(spMorseSpeed.selectedItemPosition) { 200 },
            autoAckSeconds = autoAckSecondsValues.getOrElse(spAutoAckSeconds.selectedItemPosition) { 0 }
        )
        AlarmSettings.save(this, settings)
        if (activeChanged) {
            refreshAlarmSelectorSpinner()
            renderActiveHomeButtons()
        }
        refreshDerivedPreviews()
    }

    private fun updateMorseDependentControls() {
        val screenEnabled = spScreenEnabled.selectedItemPosition == 0
        val torchEnabled = spTorchEnabled.selectedItemPosition == 0
        val torchSync = spSyncTorch.selectedItemPosition == 0
        val sirenEnabled = spSirenEnabled.selectedItemPosition == 0
        val sirenMorse = spSirenMorse.selectedItemPosition == 1
        val vibEnabled = spVibrationEnabled.selectedItemPosition == 0

        spScreenHz.isEnabled = screenEnabled
        spSyncTorch.isEnabled = torchEnabled
        spTorchHz.isEnabled = torchEnabled && !torchSync

        spSirenMorse.isEnabled = sirenEnabled
        spSirenWaveform.isEnabled = sirenEnabled && !sirenMorse
        spSirenMinHz.isEnabled = sirenEnabled && !sirenMorse
        spSirenMaxHz.isEnabled = sirenEnabled
        spSirenDuration.isEnabled = sirenEnabled && !sirenMorse

        spVibrationType.isEnabled = vibEnabled
    }

    private fun attachListeners() {
        btnOpenSettingsScreen.setOnClickListener {
            showPage(ScreenPage.SETTINGS)
        }
        btnOpenGuideScreen.setOnClickListener {
            refreshDerivedPreviews()
            showPage(ScreenPage.GUIDE)
        }
        btnOpenDecoderScreen.setOnClickListener {
            saveFromUi()
            startActivity(
                Intent(this, MorseDecoderActivity::class.java).apply {
                    putExtra(RoutineTriggerActivity.EXTRA_ALARM_ID, selectedAlarmId)
                }
            )
        }
        btnBackFromSettings.setOnClickListener { showPage(ScreenPage.HOME) }
        btnBackFromGuide.setOnClickListener { showPage(ScreenPage.HOME) }

        btnTabScreen.setOnClickListener { showSettingsTab(SettingsTab.SCREEN) }
        btnTabSiren.setOnClickListener { showSettingsTab(SettingsTab.SIREN) }
        btnTabVibration.setOnClickListener { showSettingsTab(SettingsTab.VIBRATION) }
        btnTabFlash.setOnClickListener { showSettingsTab(SettingsTab.FLASH) }
        btnTabMorse.setOnClickListener { showSettingsTab(SettingsTab.MORSE) }
        btnTabAutoAck.setOnClickListener { showSettingsTab(SettingsTab.AUTOACK) }
        btnImportExport.setOnClickListener {
            showSettingsTab(
                if (currentTab == SettingsTab.TRANSFER) SettingsTab.SCREEN else SettingsTab.TRANSFER
            )
        }

        spSettingsAlarm.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, pos: Int, id: Long) {
                if (isHydrating) return
                val target = AlarmSettings.PROFILES.getOrNull(pos) ?: return
                if (target.id != selectedAlarmId) {
                    loadProfileIntoUi(target.id)
                }
            }
            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }

        val saveListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, pos: Int, id: Long) {
                if (!isHydrating) {
                    updateMorseDependentControls()
                    saveFromUi()
                }
            }
            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }

        listOf(
            spScreenEnabled, spScreenHz, spScreenColorMode, spMaxBrightness,
            spShowAlertText, spTextOrientation, spTextFitMode,
            spSirenEnabled, spSirenMorse, spSirenWaveform, spSirenMaxHz, spSirenDuration, spSirenVolume,
            spForceMaxVolume, spBypassSilent, spRestoreVolume,
            spVibrationEnabled, spVibrationType,
            spTorchEnabled, spSyncTorch, spTorchHz,
            spMorseSpeed, spAutoAckSeconds, spAlarmActive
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

        btnCopyExportCode.setOnClickListener {
            val code = AlarmCodec.encode(settings)
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Code Alarme", code))
            Toast.makeText(this, "Code copié : $code", Toast.LENGTH_SHORT).show()
        }

        btnPasteImportCode.setOnClickListener {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clipText = cm.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString()?.trim()
            if (!clipText.isNullOrEmpty()) {
                etImportCode.setText(clipText.uppercase())
                tvImportFeedback.visibility = View.GONE
            } else {
                Toast.makeText(this, "Presse-papiers vide.", Toast.LENGTH_SHORT).show()
            }
        }

        btnImportCode.setOnClickListener {
            val raw = etImportCode.text.toString()
            when (val res = AlarmCodec.decode(raw)) {
                is DecodeAlarmResult.Success -> {
                    var decoded = res.settings
                    val otherActive = AlarmSettings.PROFILES.count {
                        it.id != decoded.alarmId && AlarmSettings.load(this, it.id).active
                    }
                    if (!decoded.active && otherActive == 0) {
                        decoded = decoded.copy(active = true)
                    }
                    AlarmSettings.save(this, decoded)
                    loadProfileIntoUi(decoded.alarmId)
                    val label = AlarmSettings.themeFor(decoded.alarmId).label
                    tvImportFeedback.text = "$label importée avec succès."
                    tvImportFeedback.setTextColor(Color.parseColor("#34D399"))
                    tvImportFeedback.visibility = View.VISIBLE
                }
                is DecodeAlarmResult.Error -> {
                    tvImportFeedback.text = res.message
                    tvImportFeedback.setTextColor(Color.parseColor("#F87171"))
                    tvImportFeedback.visibility = View.VISIBLE
                }
            }
        }

        btnCopyConfigUri.setOnClickListener {
            val uriText = tvRoutineConfigUri.text.toString()
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("URI Routine", uriText))
            Toast.makeText(this, "Lien Routine copié.", Toast.LENGTH_SHORT).show()
        }

        val openDndSettings = View.OnClickListener {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (!nm.isNotificationPolicyAccessGranted) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            } else {
                Toast.makeText(this, "Accès Ne Pas Déranger déjà autorisé.", Toast.LENGTH_SHORT).show()
            }
        }
        btnGrantDndSettings.setOnClickListener(openDndSettings)
        btnGrantDndGuide.setOnClickListener(openDndSettings)

        val triggerCurrentAlarm = View.OnClickListener {
            saveFromUi()
            ensureCameraPermission()
            startActivity(
                Intent(this, AlarmActivity::class.java).apply {
                    putExtra(RoutineTriggerActivity.EXTRA_ALARM_ID, selectedAlarmId)
                }
            )
        }
        btnTrigger.setOnClickListener(triggerCurrentAlarm)
        btnTestFromSettings.setOnClickListener(triggerCurrentAlarm)
    }

    private fun updateDndButtonLabels() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val text = if (nm.isNotificationPolicyAccessGranted) {
            "Mode Silencieux / NPD : Autorisé ✓"
        } else {
            "Autoriser Mode Silencieux / NPD"
        }
        btnGrantDndSettings.text = text
        btnGrantDndGuide.text = text
    }

    private fun ensureCameraPermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
            != PackageManager.PERMISSION_GRANTED
        ) {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }
}
