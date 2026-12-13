package com.alerte.urgence

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class RoutineTriggerActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_ALARM_ID = "extra_alarm_id"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val alarmId = intent?.data?.getQueryParameter("alarm")
            ?: intent?.getStringExtra(EXTRA_ALARM_ID)
            ?: AlarmSettings.getSelectedAlarmId(this)

        if (intent?.action == Intent.ACTION_CREATE_SHORTCUT) {
            val triggerIntent = Intent(this, RoutineTriggerActivity::class.java).apply {
                action = "com.alerte.urgence.ACTION_TRIGGER_ALARM"
                putExtra(EXTRA_ALARM_ID, alarmId)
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

        val alarmIntent = Intent(this, AlarmActivity::class.java).apply {
            putExtra(EXTRA_ALARM_ID, AlarmSettings.themeFor(alarmId).id)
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
