package com.alerte.urgence

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Toast

class RoutineTriggerActivity : Activity() {

    companion object {
        const val ACTION_TRIGGER_ALARM = "com.alerte.urgence.ACTION_TRIGGER_ALARM"
        const val ACTION_CONFIGURE_ALARM = "com.alerte.urgence.ACTION_CONFIGURE_ALARM"
        const val EXTRA_ALARM_ID = "extra_alarm_id"
        const val EXTRA_CONFIG_CODE = "extra_config_code"
        const val EXTRA_ACTIVE = "extra_active"
        const val EXTRA_TRIGGER = "extra_trigger"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val uri = intent?.data
        val isConfigureRequest =
            intent?.action == ACTION_CONFIGURE_ALARM || uri?.host == "configure"

        if (isConfigureRequest) {
            handleConfigureRoutine()
            return
        }

        val alarmId = uri?.getQueryParameter("alarm")
            ?: intent?.getStringExtra(EXTRA_ALARM_ID)
            ?: AlarmSettings.getSelectedAlarmId(this)

        if (intent?.action == Intent.ACTION_CREATE_SHORTCUT) {
            val triggerIntent = Intent(this, RoutineTriggerActivity::class.java).apply {
                action = ACTION_TRIGGER_ALARM
                putExtra(EXTRA_ALARM_ID, AlarmSettings.themeFor(alarmId).id)
            }
            @Suppress("DEPRECATION")
            val result = Intent().apply {
                putExtra(Intent.EXTRA_SHORTCUT_INTENT, triggerIntent)
                putExtra(Intent.EXTRA_SHORTCUT_NAME, "Déclencher ${AlarmSettings.themeFor(alarmId).label}")
                putExtra(
                    Intent.EXTRA_SHORTCUT_ICON_RESOURCE,
                    Intent.ShortcutIconResource.fromContext(this@RoutineTriggerActivity, R.drawable.ic_alarm_exclamation)
                )
            }
            setResult(RESULT_OK, result)
            finish()
            return
        }

        launchAlarm(AlarmSettings.themeFor(alarmId).id)
    }

    private fun handleConfigureRoutine() {
        val uri = intent?.data
        val code = uri?.getQueryParameter("code") ?: intent?.getStringExtra(EXTRA_CONFIG_CODE)
        val shouldTrigger =
            uri?.getQueryParameter("trigger") == "1" ||
                intent?.getBooleanExtra(EXTRA_TRIGGER, false) == true

        if (!code.isNullOrBlank()) {
            when (val res = AlarmCodec.decode(code)) {
                is DecodeAlarmResult.Success -> {
                    val decoded = res.settings
                    AlarmSettings.save(this, decoded)
                    AlarmSettings.setSelectedAlarmId(this, decoded.alarmId)
                    val label = AlarmSettings.themeFor(decoded.alarmId).label
                    Toast.makeText(this, "$label paramétrée via Routine.", Toast.LENGTH_SHORT).show()
                    if (shouldTrigger) {
                        launchAlarm(decoded.alarmId)
                    } else {
                        openMainActivity()
                    }
                    return
                }
                is DecodeAlarmResult.Error -> {
                    Toast.makeText(this, "Routine invalide : ${res.message}", Toast.LENGTH_LONG).show()
                    finish()
                    return
                }
            }
        }

        val alarmParam = uri?.getQueryParameter("alarm") ?: intent?.getStringExtra(EXTRA_ALARM_ID)
        val activeParam = uri?.getQueryParameter("active")
        val hasExtraActive = intent?.hasExtra(EXTRA_ACTIVE) == true

        if (!alarmParam.isNullOrBlank() && (activeParam != null || hasExtraActive)) {
            val theme = AlarmSettings.themeFor(alarmParam)
            val nextActive = if (activeParam != null) {
                activeParam == "1" || activeParam.equals("true", ignoreCase = true)
            } else {
                intent.getBooleanExtra(EXTRA_ACTIVE, true)
            }
            val current = AlarmSettings.load(this, theme.id)
            AlarmSettings.save(this, current.copy(active = nextActive))
            Toast.makeText(
                this,
                "${theme.label} ${if (nextActive) "activée" else "masquée"} via Routine.",
                Toast.LENGTH_SHORT
            ).show()
            if (shouldTrigger) {
                launchAlarm(theme.id)
            } else {
                openMainActivity()
            }
            return
        }

        Toast.makeText(
            this,
            "Aucun code ou paramètre reçu pour la Routine.",
            Toast.LENGTH_SHORT
        ).show()
        finish()
    }

    private fun launchAlarm(alarmId: String) {
        val alarmIntent = Intent(this, AlarmActivity::class.java).apply {
            putExtra(EXTRA_ALARM_ID, alarmId)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            )
        }
        startActivity(alarmIntent)
        finish()
    }

    private fun openMainActivity() {
        startActivity(
            Intent(this, MainActivity::class.java).apply {
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP
                )
            }
        )
        finish()
    }
}
