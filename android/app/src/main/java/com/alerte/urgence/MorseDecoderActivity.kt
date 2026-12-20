package com.alerte.urgence

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.ImageFormat
import android.graphics.SurfaceTexture
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.ImageReader
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton

class MorseDecoderActivity : AppCompatActivity() {

    private lateinit var profileTheme: AlarmProfileTheme
    private val decoder = OpticalMorseDecoder()

    private lateinit var btnBack: MaterialButton
    private lateinit var btnClear: MaterialButton
    private lateinit var btnToggleCamera: MaterialButton
    private lateinit var tvTitle: TextView
    private lateinit var textureView: TextureView
    private lateinit var reticleView: View
    private lateinit var tvFlashBadge: TextView
    private lateinit var tvLuminanceInfo: TextView
    private lateinit var pbLuminance: ProgressBar
    private lateinit var spSensitivity: Spinner
    private lateinit var spSpeed: Spinner
    private lateinit var tvCurrentSymbols: TextView
    private lateinit var tvCandidateLetter: TextView
    private lateinit var tvDecodedMessage: TextView
    private lateinit var llTokenStrip: LinearLayout

    private val sensitivityValues = listOf(
        OpticalMorseDecoder.Sensitivity.AUTO,
        OpticalMorseDecoder.Sensitivity.HIGH,
        OpticalMorseDecoder.Sensitivity.MEDIUM,
        OpticalMorseDecoder.Sensitivity.LOW
    )
    private val speedValues = listOf(0, 80, 120, 150, 200, 250, 300, 400, 500)

    private var cameraManager: CameraManager? = null
    private var cameraDevice: CameraDevice? = null
    private var captureSession: CameraCaptureSession? = null
    private var imageReader: ImageReader? = null
    private var bgThread: HandlerThread? = null
    private var bgHandler: Handler? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private var isCameraRunning = false
    private var wantCameraOpen = true
    private var lastUiUpdateMs = 0L
    private var lastTokenCount = -1

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                startCameraIfReady()
            } else {
                wantCameraOpen = false
                updateToggleButton()
                Toast.makeText(
                    this,
                    "Permission caméra requise pour décoder les flashs lumineux.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_morse_decoder)

        val alarmId = intent?.getStringExtra(RoutineTriggerActivity.EXTRA_ALARM_ID)
            ?: AlarmSettings.getSelectedAlarmId(this)
        profileTheme = AlarmSettings.themeFor(alarmId)
        cameraManager = getSystemService(Context.CAMERA_SERVICE) as CameraManager

        bindViews()
        setupAdapters()
        applyThemeColors()
        attachListeners()

        textureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(surface: SurfaceTexture, w: Int, h: Int) {
                if (wantCameraOpen) startCameraIfReady()
            }

            override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, w: Int, h: Int) {}
            override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
                closeCamera()
                return true
            }

            override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
        }
    }

    private fun bindViews() {
        btnBack = findViewById(R.id.btnDecoderBack)
        btnClear = findViewById(R.id.btnDecoderClear)
        btnToggleCamera = findViewById(R.id.btnToggleCamera)
        tvTitle = findViewById(R.id.tvDecoderTitle)
        textureView = findViewById(R.id.tvCameraPreview)
        reticleView = findViewById(R.id.viewTargetReticle)
        tvFlashBadge = findViewById(R.id.tvFlashStatusBadge)
        tvLuminanceInfo = findViewById(R.id.tvLuminanceInfo)
        pbLuminance = findViewById(R.id.pbLuminance)
        spSensitivity = findViewById(R.id.spDecoderSensitivity)
        spSpeed = findViewById(R.id.spDecoderSpeed)
        tvCurrentSymbols = findViewById(R.id.tvCurrentSymbols)
        tvCandidateLetter = findViewById(R.id.tvCandidateLetter)
        tvDecodedMessage = findViewById(R.id.tvDecodedMessage)
        llTokenStrip = findViewById(R.id.llTokenStrip)
    }

    private fun makeAdapter(items: List<String>): ArrayAdapter<String> {
        return ArrayAdapter(this, R.layout.spinner_item, items).apply {
            setDropDownViewResource(R.layout.spinner_dropdown_item)
        }
    }

    private fun setupAdapters() {
        spSensitivity.adapter = makeAdapter(
            listOf("Automatique", "Élevée", "Moyenne", "Basse")
        )
        spSpeed.adapter = makeAdapter(
            listOf(
                "Automatique",
                "80 ms / point",
                "120 ms / point",
                "150 ms / point",
                "200 ms / point",
                "250 ms / point",
                "300 ms / point",
                "400 ms / point",
                "500 ms / point"
            )
        )
    }

    private fun applyThemeColors() {
        tvTitle.setTextColor(profileTheme.colorInt)
        btnClear.setTextColor(profileTheme.colorInt)
        pbLuminance.progressTintList = ColorStateList.valueOf(profileTheme.colorInt)
        updateToggleButton()
    }

    private fun updateToggleButton() {
        if (wantCameraOpen) {
            btnToggleCamera.text = "Arrêter la caméra"
            btnToggleCamera.backgroundTintList = ColorStateList.valueOf(profileTheme.colorInt)
            btnToggleCamera.setTextColor(profileTheme.textOnColorInt)
        } else {
            btnToggleCamera.text = "Démarrer la caméra"
            btnToggleCamera.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#1E2430"))
            btnToggleCamera.setTextColor(Color.WHITE)
        }
    }

    private fun attachListeners() {
        btnBack.setOnClickListener {
            closeCamera()
            finish()
        }

        btnClear.setOnClickListener {
            decoder.reset()
            lastTokenCount = 0
            llTokenStrip.removeAllViews()
            tvCurrentSymbols.text = "—"
            tvCandidateLetter.text = "·"
            tvCandidateLetter.setBackgroundColor(Color.parseColor("#1E2430"))
            tvCandidateLetter.setTextColor(Color.WHITE)
            tvDecodedMessage.text = "En attente de flashs lumineux..."
        }

        btnToggleCamera.setOnClickListener {
            wantCameraOpen = !wantCameraOpen
            updateToggleButton()
            if (wantCameraOpen) {
                startCameraIfReady()
            } else {
                closeCamera()
                tvFlashBadge.text = "PAUSE"
                tvFlashBadge.setBackgroundColor(Color.parseColor("#CC0B0D11"))
                tvFlashBadge.setTextColor(Color.parseColor("#E2E8F0"))
            }
        }

        val configListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, pos: Int, id: Long) {
                val sens = sensitivityValues.getOrElse(spSensitivity.selectedItemPosition) {
                    OpticalMorseDecoder.Sensitivity.AUTO
                }
                val spVal = speedValues.getOrElse(spSpeed.selectedItemPosition) { 0 }
                decoder.configure(sens, if (spVal > 0) spVal else null)
            }

            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }
        spSensitivity.onItemSelectedListener = configListener
        spSpeed.onItemSelectedListener = configListener
    }

    override fun onResume() {
        super.onResume()
        startBackgroundThread()
        if (wantCameraOpen && textureView.isAvailable) {
            startCameraIfReady()
        }
    }

    override fun onPause() {
        closeCamera()
        stopBackgroundThread()
        super.onPause()
    }

    private fun startBackgroundThread() {
        if (bgThread != null) return
        bgThread = HandlerThread("MorseCameraThread").also {
            it.start()
            bgHandler = Handler(it.looper)
        }
    }

    private fun stopBackgroundThread() {
        bgThread?.quitSafely()
        try {
            bgThread?.join(500)
        } catch (_: InterruptedException) {
        }
        bgThread = null
        bgHandler = null
    }

    private fun startCameraIfReady() {
        if (isCameraRunning || !wantCameraOpen || !textureView.isAvailable) return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
            != PackageManager.PERMISSION_GRANTED
        ) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
            return
        }
        openBackCamera()
    }

    @SuppressLint("MissingPermission")
    private fun openBackCamera() {
        val manager = cameraManager ?: return
        val cameraId = try {
            manager.cameraIdList.firstOrNull { id ->
                manager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
            } ?: manager.cameraIdList.firstOrNull()
        } catch (_: Exception) {
            null
        } ?: return

        startBackgroundThread()
        val handler = bgHandler ?: return

        val reader = ImageReader.newInstance(320, 240, ImageFormat.YUV_420_888, 2)
        reader.setOnImageAvailableListener({ r ->
            val image = r.acquireLatestImage() ?: return@setOnImageAvailableListener
            try {
                val avgLum = computeCenterLuminance(image)
                val now = SystemClock.elapsedRealtime()
                val snap = decoder.feedSample(avgLum, now)
                if (now - lastUiUpdateMs >= 45L) {
                    lastUiUpdateMs = now
                    mainHandler.post {
                        if (!isFinishing && !isDestroyed) {
                            renderSnapshot(snap)
                        }
                    }
                }
            } finally {
                image.close()
            }
        }, handler)
        imageReader = reader

        try {
            isCameraRunning = true
            manager.openCamera(cameraId, object : CameraDevice.StateCallback() {
                override fun onOpened(camera: CameraDevice) {
                    cameraDevice = camera
                    createPreviewSession(camera, reader.surface)
                }

                override fun onDisconnected(camera: CameraDevice) {
                    camera.close()
                    cameraDevice = null
                    isCameraRunning = false
                }

                override fun onError(camera: CameraDevice, error: Int) {
                    camera.close()
                    cameraDevice = null
                    isCameraRunning = false
                }
            }, handler)
        } catch (_: Exception) {
            isCameraRunning = false
        }
    }

    @Suppress("DEPRECATION")
    private fun createPreviewSession(camera: CameraDevice, analysisSurface: Surface) {
        val st = textureView.surfaceTexture ?: return
        st.setDefaultBufferSize(640, 480)
        val previewSurface = Surface(st)
        val handler = bgHandler ?: return

        try {
            val requestBuilder = camera.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                addTarget(previewSurface)
                addTarget(analysisSurface)
                set(CaptureRequest.CONTROL_MODE, CaptureRequest.CONTROL_MODE_AUTO)
            }

            camera.createCaptureSession(
                listOf(previewSurface, analysisSurface),
                object : CameraCaptureSession.StateCallback() {
                    override fun onConfigured(session: CameraCaptureSession) {
                        if (cameraDevice == null) return
                        captureSession = session
                        try {
                            session.setRepeatingRequest(requestBuilder.build(), null, handler)
                        } catch (_: Exception) {
                        }
                    }

                    override fun onConfigureFailed(session: CameraCaptureSession) {}
                },
                handler
            )
        } catch (_: Exception) {
        }
    }

    private fun computeCenterLuminance(image: android.media.Image): Float {
        val yPlane = image.planes[0]
        val buffer = yPlane.buffer
        val rowStride = yPlane.rowStride
        val pixelStride = yPlane.pixelStride
        val w = image.width
        val h = image.height

        val x0 = (w * 0.38f).toInt()
        val x1 = (w * 0.62f).toInt()
        val y0 = (h * 0.38f).toInt()
        val y1 = (h * 0.62f).toInt()

        var sum = 0L
        var count = 0L
        var y = y0
        while (y < y1) {
            val rowOffset = y * rowStride
            var x = x0
            while (x < x1) {
                val idx = rowOffset + x * pixelStride
                if (idx >= 0 && idx < buffer.limit()) {
                    sum += buffer.get(idx).toInt() and 0xFF
                    count++
                }
                x += 2
            }
            y += 2
        }
        return if (count > 0) sum.toFloat() / count.toFloat() else 0f
    }

    private fun renderSnapshot(snap: OpticalDecoderSnapshot) {
        pbLuminance.progress = snap.brightness
        tvLuminanceInfo.text =
            "Luminosité : ${snap.brightness} / 255 · Vitesse ~${snap.estimatedDotMs} ms/point"

        if (snap.isLightOn) {
            tvFlashBadge.text = "FLASH DÉTECTÉ"
            tvFlashBadge.setBackgroundColor(profileTheme.colorInt)
            tvFlashBadge.setTextColor(profileTheme.textOnColorInt)
            reticleView.alpha = 1f
        } else {
            tvFlashBadge.text = "EN ATTENTE"
            tvFlashBadge.setBackgroundColor(Color.parseColor("#CC0B0D11"))
            tvFlashBadge.setTextColor(Color.parseColor("#E2E8F0"))
            reticleView.alpha = 0.55f
        }

        tvCurrentSymbols.text = snap.currentDisplaySymbols.ifEmpty { "—" }
        if (snap.currentCandidateLetter.isNotEmpty()) {
            tvCandidateLetter.text = snap.currentCandidateLetter
            tvCandidateLetter.setBackgroundColor(profileTheme.colorInt)
            tvCandidateLetter.setTextColor(profileTheme.textOnColorInt)
        } else {
            tvCandidateLetter.text = "·"
            tvCandidateLetter.setBackgroundColor(Color.parseColor("#1E2430"))
            tvCandidateLetter.setTextColor(Color.WHITE)
        }

        tvDecodedMessage.text = snap.decodedText.trim().ifEmpty { "En attente de flashs lumineux..." }

        if (snap.tokens.size != lastTokenCount) {
            lastTokenCount = snap.tokens.size
            rebuildTokenStrip(snap.tokens)
        }
    }

    private fun rebuildTokenStrip(tokens: List<DecodedMorseToken>) {
        llTokenStrip.removeAllViews()
        val density = resources.displayMetrics.density
        val padH = (10 * density).toInt()
        val padV = (8 * density).toInt()
        val gap = (8 * density).toInt()

        tokens.forEach { tok ->
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                (62 * density).toInt()
            ).apply {
                marginEnd = gap
            }

            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutParams = lp
                setPadding(padH, padV, padH, padV)
                minimumWidth = (56 * density).toInt()
                setBackgroundResource(R.drawable.bg_panel_card)
            }

            if (tok.isSpace) {
                val tvSpace = TextView(this).apply {
                    text = "ESP"
                    setTextColor(Color.parseColor("#64748B"))
                    textSize = 11f
                    gravity = Gravity.CENTER
                }
                card.addView(tvSpace)
            } else {
                val tvLetter = TextView(this).apply {
                    text = tok.letter
                    setTextColor(profileTheme.colorInt)
                    textSize = 20f
                    setTypeface(null, android.graphics.Typeface.BOLD)
                    gravity = Gravity.CENTER
                }
                val tvSym = TextView(this).apply {
                    text = tok.displaySymbols
                    setTextColor(Color.parseColor("#E2E8F0"))
                    textSize = 12f
                    gravity = Gravity.CENTER
                }
                card.addView(tvLetter)
                card.addView(tvSym)
            }

            llTokenStrip.addView(card)
        }
    }

    private fun closeCamera() {
        isCameraRunning = false
        try {
            captureSession?.close()
        } catch (_: Exception) {
        }
        captureSession = null
        try {
            cameraDevice?.close()
        } catch (_: Exception) {
        }
        cameraDevice = null
        try {
            imageReader?.close()
        } catch (_: Exception) {
        }
        imageReader = null
    }

    override fun onDestroy() {
        closeCamera()
        stopBackgroundThread()
        super.onDestroy()
    }
}
