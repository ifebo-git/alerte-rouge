package com.alerte.urgence

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class TorchStrobeController(context: Context) {

    private val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    private var job: Job? = null
    private var activeCameraId: String? = null

    fun start(hz: Float) {
        stop()

        val camId = findRearFlashCameraId() ?: return
        activeCameraId = camId
        val safeHz = hz.coerceIn(0.5f, 20f)
        val halfPeriodMs = (500f / safeHz).toLong().coerceAtLeast(25L)

        job = CoroutineScope(Dispatchers.Default).launch {
            var torchOn = false
            try {
                while (isActive) {
                    torchOn = !torchOn
                    try {
                        cameraManager.setTorchMode(camId, torchOn)
                    } catch (_: Exception) {
                    }
                    delay(halfPeriodMs)
                }
            } finally {
                try {
                    cameraManager.setTorchMode(camId, false)
                } catch (_: Exception) {
                }
            }
        }
    }

    fun startMorse(message: String, dotMs: Int) {
        stop()

        val camId = findRearFlashCameraId() ?: return
        val steps = MorseCodec.buildSchedule(message, dotMs)
        if (steps.isEmpty()) return
        activeCameraId = camId

        job = CoroutineScope(Dispatchers.Default).launch {
            var idx = 0
            try {
                while (isActive) {
                    val step = steps[idx % steps.size]
                    idx++
                    try {
                        cameraManager.setTorchMode(camId, step.on)
                    } catch (_: Exception) {
                    }
                    delay(step.durationMs)
                }
            } finally {
                try {
                    cameraManager.setTorchMode(camId, false)
                } catch (_: Exception) {
                }
            }
        }
    }

    fun stop() {
        job?.cancel()
        job = null
        activeCameraId?.let { id ->
            try {
                cameraManager.setTorchMode(id, false)
            } catch (_: Exception) {
            }
        }
        activeCameraId = null
    }

    private fun findRearFlashCameraId(): String? {
        return try {
            cameraManager.cameraIdList.firstOrNull { id ->
                val chars = cameraManager.getCameraCharacteristics(id)
                val hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                val facing = chars.get(CameraCharacteristics.LENS_FACING)
                hasFlash && facing == CameraCharacteristics.LENS_FACING_BACK
            } ?: cameraManager.cameraIdList.firstOrNull { id ->
                cameraManager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            }
        } catch (_: Exception) {
            null
        }
    }
}
