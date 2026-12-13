package com.alerte.urgence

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
