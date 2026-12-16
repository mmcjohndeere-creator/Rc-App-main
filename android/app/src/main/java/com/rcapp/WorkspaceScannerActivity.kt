package com.rcapp

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.util.Size
import android.view.WindowInsets
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/** Local, user-started code/text scanning. No image or OCR text is uploaded. */
class WorkspaceScannerActivity : ComponentActivity() {
    companion object {
        const val EXTRA_LABEL = "scanLabel"
        const val EXTRA_VALUES = "scanValues"
        const val EXTRA_MODE = "scanMode"
        private const val CAMERA_ACCESS = 4501
        private val GREEN = 0xff103f31.toInt()
    }

    private lateinit var previewView: PreviewView
    private lateinit var status: TextView
    private lateinit var readText: Button
    private lateinit var qrButton: Button
    private lateinit var textButton: Button
    private lateinit var flashButton: Button
    private var provider: ProcessCameraProvider? = null
    private var camera: Camera? = null
    private var analysis: ImageAnalysis? = null
    private var preview: Preview? = null
    private val executor = Executors.newSingleThreadExecutor()
    private val barcode = BarcodeScanning.getClient()
    private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    private val analyzing = AtomicBoolean(false)
    private val captureText = AtomicBoolean(false)
    @Volatile private var mode = "qr"
    @Volatile private var generation = 0
    @Volatile private var closed = false
    private var completed = false
    private var torch = false

    private fun dp(value: Int) = (value * resources.displayMetrics.density + .5f).toInt()

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.statusBarColor = GREEN
        window.navigationBarColor = GREEN
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false)
        val label = intent.getStringExtra(EXTRA_LABEL)?.take(80) ?: "Serial number"
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(GREEN)
        }
        root.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            }
            insets
        }
        val title = TextView(this).apply {
            text = "Scan $label"
            textSize = 20f
            setTextColor(Color.WHITE)
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(dp(16), dp(14), dp(16), dp(6))
        }
        root.addView(title)
        fun action(label: String, onClick: () -> Unit) = Button(this).apply {
            text = label
            isAllCaps = false
            setOnClickListener { onClick() }
        }
        val modes = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        qrButton = action("QR / Barcode") { selectMode("qr") }
        textButton = action("Printed text") { selectMode("text") }
        modes.addView(qrButton, LinearLayout.LayoutParams(0, dp(48), 1f))
        modes.addView(textButton, LinearLayout.LayoutParams(0, dp(48), 1f))
        root.addView(modes)
        previewView = PreviewView(this).apply {
            scaleType = PreviewView.ScaleType.FIT_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
        val previewFrame = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(previewView, FrameLayout.LayoutParams(-1, -1))
        }
        root.addView(previewFrame, LinearLayout.LayoutParams(-1, 0, 1f))
        status = TextView(this).apply {
            setTextColor(Color.WHITE)
            textSize = 15f
            gravity = Gravity.CENTER
            setPadding(dp(14), dp(10), dp(14), dp(8))
        }
        root.addView(status)
        readText = action("Read text") {
            if (mode == "text" && !completed && camera != null) {
                captureText.set(true)
                readText.isEnabled = false
                status.text = "Reading text…"
            }
        }
        root.addView(readText, LinearLayout.LayoutParams(-1, dp(52)))
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        flashButton = action("Flash off") {
            val current = camera
            if (current != null && current.cameraInfo.hasFlashUnit()) {
                torch = !torch
                current.cameraControl.enableTorch(torch)
                flashButton.text = if (torch) "Flash on" else "Flash off"
            }
        }.apply { isEnabled = false }
        actions.addView(flashButton, LinearLayout.LayoutParams(0, dp(48), 1f))
        actions.addView(action("Cancel") { setResult(RESULT_CANCELED); finish() },
            LinearLayout.LayoutParams(0, dp(48), 1f))
        root.addView(actions)
        setContentView(root)
        root.requestApplyInsets()
        selectMode("qr")
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
            startCamera()
        else requestPermissions(arrayOf(Manifest.permission.CAMERA), CAMERA_ACCESS)
    }

    private fun selectMode(value: String) {
        mode = value
        generation++
        captureText.set(false)
        qrButton.isEnabled = value != "qr"
        textButton.isEnabled = value != "text"
        readText.visibility = if (value == "text") android.view.View.VISIBLE else android.view.View.GONE
        readText.isEnabled = camera != null
        status.text = if (value == "qr")
            "Point the camera at one QR code or barcode. It will read automatically."
        else "Move close to the printed or stamped number, keep it in focus, then tap Read text."
    }

    private fun startCamera() {
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            if (closed || isFinishing) return@addListener
            try {
                val cameraProvider = future.get()
                provider = cameraProvider
                val view = Preview.Builder().build().also {
                    it.setSurfaceProvider(previewView.surfaceProvider)
                }
                val frames = ImageAnalysis.Builder()
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setTargetResolution(Size(1280, 720))
                    .build()
                frames.setAnalyzer(executor) { image -> analyze(image) }
                preview = view
                analysis = frames
                camera = cameraProvider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, view, frames)
                flashButton.isEnabled = camera?.cameraInfo?.hasFlashUnit() == true
                readText.isEnabled = mode == "text"
            } catch (_: Exception) {
                status.text = "Camera could not start. Close the scanner and try again."
                readText.isEnabled = false
            }
        }, ContextCompat.getMainExecutor(this))
    }

    @androidx.annotation.OptIn(ExperimentalGetImage::class)
    private fun analyze(frame: ImageProxy) {
        val selected = mode
        val version = generation
        if (closed || !analyzing.compareAndSet(false, true)) {
            frame.close()
            return
        }
        if (selected == "text" && !captureText.compareAndSet(true, false)) {
            frame.close()
            analyzing.set(false)
            return
        }
        val media = frame.image
        if (media == null) {
            frame.close()
            analyzing.set(false)
            if (selected == "text") runOnUiThread { showScanError(version) }
            return
        }
        try {
            val image = InputImage.fromMediaImage(media, frame.imageInfo.rotationDegrees)
            if (selected == "qr") {
                barcode.process(image)
                    .addOnSuccessListener { codes ->
                        val values = codes.mapNotNull { it.rawValue }.filter { it.isNotBlank() }
                        if (values.isNotEmpty()) finishScan(version, selected, values)
                    }
                    .addOnFailureListener { if (!closed && generation == version) status.text = "Move closer or use Printed text." }
                    .addOnCompleteListener { frame.close(); analyzing.set(false) }
            } else {
                recognizer.process(image)
                    .addOnSuccessListener { result ->
                        val values = listOf(result.text) + result.textBlocks.flatMap { block ->
                            block.lines.map { line -> line.text }
                        }
                        if (values.all { it.isBlank() }) showScanError(version)
                        else finishScan(version, selected, values)
                    }
                    .addOnFailureListener { showScanError(version) }
                    .addOnCompleteListener { frame.close(); analyzing.set(false) }
            }
        } catch (_: Exception) {
            frame.close()
            analyzing.set(false)
            runOnUiThread { showScanError(version) }
        }
    }

    private fun showScanError(version: Int) {
        if (closed || completed || generation != version) return
        status.text = "No readable number found. Move closer, improve lighting, or try again."
        if (mode == "text") readText.isEnabled = true
    }

    private fun finishScan(version: Int, scannedMode: String, results: List<String>) {
        if (closed || completed || generation != version) return
        val values = ArrayList(results.map { it.trim().take(4096) }.filter { it.isNotEmpty() }.distinct().take(32))
        if (values.isEmpty()) { showScanError(version); return }
        completed = true
        setResult(RESULT_OK, Intent().putStringArrayListExtra(EXTRA_VALUES, values).putExtra(EXTRA_MODE, scannedMode))
        finish()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == CAMERA_ACCESS) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) startCamera()
            else {
                status.text = "Camera permission is required. Cancel and allow camera access in Settings."
                readText.isEnabled = false
            }
        }
    }

    override fun onDestroy() {
        closed = true
        analysis?.clearAnalyzer()
        val useCases = listOfNotNull<androidx.camera.core.UseCase>(preview, analysis).toTypedArray()
        if (useCases.isNotEmpty()) runCatching { provider?.unbind(*useCases) }
        barcode.close()
        recognizer.close()
        executor.shutdown()
        super.onDestroy()
    }
}
