package com.rcapp

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.URLUtil
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import org.json.JSONArray
import java.io.ByteArrayInputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class WorkspacePhotoProvider : FileProvider()

/**
 * A small native shell around the company's existing authenticated form UI.
 * A single authoritative backend is used for both channels; no data replication
 * or legacy OTP modification is necessary.
 */
class WorkspacePortalActivity : Activity() {
    companion object {
        private const val HOST = "app.makroomotors.com"
        private const val HOME = "https://app.makroomotors.com/"
        private const val PICK_IMAGE = 4301
        private const val SAVE_EXPORT = 4302
        private const val CAMERA_PERMISSION = 4303
        private const val SCAN_SERIAL = 4304
        private val SCAN_LABELS = mapOf(
            "rc-chassis" to "Chassis No.", "rc-engine" to "Engine No.",
            "challan-chassis" to "Chassis No.", "challan-engine" to "Engine No.",
            "pdi-stock-chassis" to "Chassis No.", "pdi-stock-engine" to "Engine No.",
            "pdi-form-chassis" to "Chassis No.", "pdi-form-engine" to "Engine No.",
            "pdi-tyreFrontLeft" to "Front Left Tyre No.",
            "pdi-tyreFrontRight" to "Front Right Tyre No.",
            "pdi-tyreRearLeft" to "Rear Left Tyre No.",
            "pdi-tyreRearRight" to "Rear Right Tyre No.",
            "pdi-batterySerial" to "Battery Serial No."
        )
        private const val MAX_EXPORT_BYTES = 24 * 1024 * 1024
        val MODULES = mapOf(
            "entry" to "RC Delivery",
            "challan" to "Delivery Challan",
            "pdi" to "PDI Inspection",
            "status" to "Form Status",
            "stock" to "Stock Management",
            "account" to "Employee sign in",
            "home" to "Employee workspace"
        )
    }
    private lateinit var web: WebView
    private lateinit var module: String
    private lateinit var progress: ProgressBar
    private lateinit var notice: TextView
    private val io = Executors.newSingleThreadExecutor()
    private var imageCallback: ValueCallback<Array<Uri>>? = null
    private var cameraFile: File? = null
    private var cameraUri: Uri? = null
    private val capturedImages = mutableListOf<File>()
    private var exportFile: File? = null
    private var exportBusy = false
    private var scanRequest: String? = null
    private var pausedAt = 0L
    private var initialLoad = false
    private var loadFailed = false
    private var isSigningOut = false
    private var destroyed = false

    private fun dp(value: Int) = (value * resources.displayMetrics.density + .5f).toInt()
    private fun trusted(uri: Uri?): Boolean =
        uri != null && uri.scheme == "https" && uri.host.equals(HOST, ignoreCase = true) &&
            (uri.port == -1 || uri.port == 443) && uri.userInfo == null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val requested = intent.getStringExtra("module")
        if (requested == null || !MODULES.containsKey(requested)) {
            finish()
            return
        }
        module = requested
        window.statusBarColor = Color.rgb(16, 47, 38)
        window.navigationBarColor = Color.rgb(16, 47, 38)
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(243, 246, 244))
        }
        root.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            }
            insets
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6), dp(4), dp(6), dp(4))
            setBackgroundColor(Color.rgb(16, 47, 38))
        }
        fun headerButton(label: String, description: String, action: () -> Unit) = Button(this).apply {
            text = label
            contentDescription = description
            textSize = 12f
            isAllCaps = false
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.TRANSPARENT)
            minWidth = dp(48)
            minimumWidth = dp(48)
            setPadding(dp(4), 0, dp(4), 0)
            setOnClickListener { action() }
        }
        header.addView(headerButton("‹", if (module == "account") "Back to sign-in options" else "Back to dashboard") { confirmExit() },
            LinearLayout.LayoutParams(dp(48), dp(48)))
        header.addView(TextView(this).apply {
            text = MODULES[module]
            textSize = 16f
            setTextColor(Color.WHITE)
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            gravity = Gravity.CENTER_VERTICAL
        }, LinearLayout.LayoutParams(0, dp(48), 1f))
        header.addView(headerButton("Refresh", "Refresh shared data") { requestRefresh() },
            LinearLayout.LayoutParams(dp(66), dp(48)))
        header.addView(headerButton("Sign out", "Sign out of Web App") { signOut() },
            LinearLayout.LayoutParams(dp(72), dp(48)))
        root.addView(header)
        root.addView(View(this).apply { setBackgroundColor(Color.rgb(224, 186, 80)) }, LinearLayout.LayoutParams(-1, dp(2)))
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
        }
        root.addView(progress, LinearLayout.LayoutParams(-1, dp(3)))
        notice = TextView(this).apply {
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setTextColor(Color.rgb(142, 39, 35))
            visibility = View.GONE
        }
        root.addView(notice)
        web = WebView(this)
        root.addView(web, LinearLayout.LayoutParams(-1, 0, 1f))
        root.addView(TextView(this).apply {
            text = "App Developed And Managed By Umar Farooq Chesti"
            textSize = 11f
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(7), dp(12), dp(7))
            setTextColor(Color.rgb(215, 229, 221))
            setBackgroundColor(Color.rgb(16, 47, 38))
        }, LinearLayout.LayoutParams(-1, -2))
        setContentView(root)
        root.requestApplyInsets()
        initializeWeb()
        web.loadUrl(HOME)
    }

    @Suppress("SetJavaScriptEnabled")
    private fun initializeWeb() {
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true // selected content:// photos only
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            setGeolocationEnabled(false)
            userAgentString = userAgentString + " MakrooAndroidWorkspace/1"
        }
        WebView.setWebContentsDebuggingEnabled(false)
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false)
        web.addJavascriptInterface(WorkspaceFiles(), "MakrooWorkspaceFiles")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                // No credentials or customer details are sent to unrelated sites.
                if (!trusted(request.url)) {
                    if (request.isForMainFrame) showNotice("This link is outside the Makroo workspace.")
                    return true
                }
                return false
            }
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                // No remote iframe/script from another origin can call the file bridge.
                val uri = request.url
                if (uri.scheme == "https" || uri.scheme == "http") {
                    if (!trusted(uri)) return WebResourceResponse(
                        "text/plain", "UTF-8", 403, "Forbidden",
                        mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(ByteArray(0))
                    )
                }
                return null
            }
            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                loadFailed = false
                notice.visibility = View.GONE
                progress.visibility = View.VISIBLE
            }
            override fun onPageFinished(view: WebView, url: String?) {
                if (url == null || !trusted(Uri.parse(url)) || loadFailed) return
                initialLoad = true
                progress.visibility = View.GONE
                CookieManager.getInstance().flush()
                if (isSigningOut) isSigningOut = false
                val script = assets.open("workspace-android.js").bufferedReader().use { it.readText() }
                    .replace("__MAKROO_MODULE__", JSONObject.quote(module))
                view.evaluateJavascript(script, null)
                val scannerScript = assets.open("workspace-scanner.js").bufferedReader().use { it.readText() }
                view.evaluateJavascript(scannerScript, null)
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    loadFailed = true
                    progress.visibility = View.GONE
                    showNotice("Workspace could not load. Check your connection and tap Refresh.")
                }
            }
            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
                if (request.isForMainFrame && errorResponse.statusCode >= 400) {
                    loadFailed = true
                    progress.visibility = View.GONE
                    showNotice("Workspace returned an error. Tap Refresh to try again.")
                }
            }
            override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
                handler.cancel()
                loadFailed = true
                showNotice("Secure connection could not be verified. No data was submitted.")
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                progress.progress = newProgress
                if (newProgress == 100) progress.visibility = View.GONE
            }
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams): Boolean {
                imageCallback?.onReceiveValue(null)
                imageCallback = callback
                val acceptsWorkbook = module == "stock" && params.acceptTypes.any {
                    it.contains(".xlsx", ignoreCase = true) ||
                        it.contains("spreadsheetml", ignoreCase = true)
                }
                if (acceptsWorkbook) openWorkbookChooser() else openImageChooser(params)
                return true
            }
        }
        web.setDownloadListener { url, userAgent, disposition, mimeType, _ ->
            // Fallback if a PDF is initiated by a web download rather than
            // the shared PDF generator. Blob URLs belong to WebView, not to
            // Android's HTTP client; read them inside the trusted document.
            val uri = Uri.parse(url)
            if (url.startsWith("blob:$HOME") ||
                url.startsWith("data:application/pdf", ignoreCase = true)) {
                if (!trusted(Uri.parse(web.url ?: "")) || url.length > MAX_EXPORT_BYTES * 4L / 3L + 256) {
                    return@setDownloadListener
                }
                val filename = safeName(URLUtil.guessFileName(url, disposition, mimeType), ".pdf")
                web.evaluateJavascript(
                    "(function(){return !!(window.makrooAndroidDownloadPdf&&window.makrooAndroidDownloadPdf(" +
                        JSONObject.quote(url) + "," + JSONObject.quote(filename) + "));})()"
                ) { handled ->
                    if (handled != "true") toast("Unable to download PDF. Tap Refresh and try again.")
                }
            } else if (trusted(uri) && uri.path in setOf("/api/export", "/api/stock/on-date/export", "/api/stock/bulk-upload/template")) {
                downloadExcel(url, userAgent, disposition, mimeType)
            } else {
                showNotice("This download is not available in the workspace.")
            }
        }
    }

    private fun showNotice(message: String) {
        if (destroyed) return
        runOnUiThread {
            if (!destroyed) {
                notice.text = message
                notice.visibility = View.VISIBLE
            }
        }
    }
    private fun toast(message: String) {
        if (!destroyed) Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
    }

    private fun hasDraft(callback: (Boolean) -> Unit) {
        if (!initialLoad || loadFailed || !trusted(Uri.parse(web.url ?: ""))) {
            callback(false)
            return
        }
        // If the portal is showing sign-in, do not refresh an active password/OTP challenge.
        web.evaluateJavascript(
            "(function(){var s=document.getElementById('workspace-shell');" +
                "return !s||s.hidden||!window.makrooAndroidHasDraft||window.makrooAndroidHasDraft();})()"
        ) { result -> callback(result != "false") }
    }

    private fun requestRefresh() {
        if (exportBusy || imageCallback != null || scanRequest != null) return
        hasDraft { active ->
            if (active) AlertDialog.Builder(this)
                .setTitle("Refresh workspace?")
                .setMessage("Refreshing reloads the latest records and may discard unsaved form or sign-in progress.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Refresh") { _, _ -> web.loadUrl(HOME) }.show()
            else web.loadUrl(HOME)
        }
    }

    private fun confirmExit() {
        if (exportBusy || imageCallback != null || scanRequest != null) return
        hasDraft { active ->
            if (active) AlertDialog.Builder(this)
                .setTitle("Return to dashboard?")
                .setMessage("Unsaved form or sign-in progress will not be kept.")
                .setNegativeButton("Continue", null)
                .setPositiveButton("Return") { _, _ -> finish() }.show()
            else finish()
        }
    }

    private fun signOut() {
        if (exportBusy || imageCallback != null || scanRequest != null) return
        AlertDialog.Builder(this)
            .setTitle("Sign out of Web App?")
            .setMessage("This signs out of the shared workspace without changing the original Android login.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Sign out") { _, _ ->
                isSigningOut = true
                // Click the web app's existing logout handler (including CSRF).
                web.evaluateJavascript(
                    "(function(){var s=document.getElementById('workspace-shell'),b=document.getElementById('logout');" +
                        "if(s&&!s.hidden&&b){b.click();return true;}return false;})()"
                ) { result ->
                    if (result != "true") {
                        CookieManager.getInstance().removeAllCookies {
                            CookieManager.getInstance().flush()
                            isSigningOut = false
                            if (!destroyed) web.loadUrl(HOME)
                        }
                    }
                }
            }.show()
    }

    override fun onBackPressed() { confirmExit() }
    override fun onPause() {
        pausedAt = System.currentTimeMillis()
        if (::web.isInitialized) CookieManager.getInstance().flush()
        super.onPause()
    }
    override fun onResume() {
        super.onResume()
        if (::web.isInitialized && initialLoad && pausedAt != 0L &&
            System.currentTimeMillis() - pausedAt > 5000L && imageCallback == null &&
            !exportBusy && scanRequest == null && !isSigningOut && !loadFailed) {
            hasDraft { active -> if (!active && !destroyed) web.loadUrl(HOME) }
        }
        pausedAt = 0L
    }

    private fun openWorkbookChooser() {
        cameraFile = null
        cameraUri = null
        try {
            startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }, PICK_IMAGE)
        } catch (_: Exception) {
            cancelPhoto()
            toast("No Excel file picker is available on this device.")
        }
    }

    private fun openImageChooser(params: WebChromeClient.FileChooserParams) {
        cameraFile = null
        cameraUri = null
        AlertDialog.Builder(this)
            .setTitle("Add photo")
            .setItems(arrayOf("Take photo", "Choose existing photo")) { _, selected ->
                if (selected == 0) {
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                        takePhoto()
                    else requestPermissions(arrayOf(Manifest.permission.CAMERA), CAMERA_PERMISSION)
                } else openGallery(params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)
            }
            .setOnCancelListener { cancelPhoto() }
            .setNegativeButton("Cancel") { _, _ -> cancelPhoto() }
            .show()
    }

    private fun cancelPhoto() {
        imageCallback?.onReceiveValue(null)
        imageCallback = null
    }

    private fun openGallery(multiple: Boolean = false) {
        try {
            startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "image/*"
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
            }, PICK_IMAGE)
        } catch (_: Exception) {
            cancelPhoto()
            toast("No photo picker is available on this device.")
        }
    }

    private fun takePhoto() {
        try {
            val folder = File(cacheDir, "workspace-camera").apply { mkdirs() }
            val photo = File.createTempFile("photo-", ".jpg", folder)
            val uri = FileProvider.getUriForFile(this, "${packageName}.workspace.camera", photo)
            val camera = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                clipData = ClipData.newRawUri("Photo", uri)
            }
            cameraFile = photo
            cameraUri = uri
            capturedImages.add(photo)
            startActivityForResult(camera, PICK_IMAGE)
        } catch (_: Exception) {
            cameraFile = null
            cameraUri = null
            toast("Camera is unavailable. Choose an existing photo instead.")
            openGallery()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == CAMERA_PERMISSION && imageCallback != null) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) takePhoto()
            else {
                toast("Camera permission was not granted. You can choose an existing photo.")
                openGallery()
            }
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            SCAN_SERIAL -> {
                // Suppress the normal resume refresh; the user is returning
                // to the exact field/draft that started this local scan.
                pausedAt = 0L
                val request = scanRequest
                scanRequest = null
                if (request != null && !destroyed && trusted(Uri.parse(web.url ?: ""))) {
                    val values = if (resultCode == RESULT_OK)
                        data?.getStringArrayListExtra(WorkspaceScannerActivity.EXTRA_VALUES) ?: arrayListOf()
                    else arrayListOf<String>()
                    val bounded = JSONArray(values.take(32).map { it.take(4096) })
                    val mode = if (data?.getStringExtra(WorkspaceScannerActivity.EXTRA_MODE) == "text") "text" else "qr"
                    web.evaluateJavascript(
                        "window.makrooAndroidScanResult&&window.makrooAndroidScanResult(" +
                            JSONObject.quote(request) + "," + bounded.toString() + "," +
                            JSONObject.quote(mode) + ");", null
                    )
                }
            }
            PICK_IMAGE -> {
                pausedAt = 0L
                val output = if (resultCode == RESULT_OK) {
                    WebChromeClient.FileChooserParams.parseResult(resultCode, data)
                        ?: cameraUri?.takeIf { (cameraFile?.length() ?: 0L) > 0L }?.let { arrayOf(it) }
                } else null
                // Only content URIs from the user-selected picker are accepted.
                imageCallback?.onReceiveValue(output?.filter { it.scheme == "content" }?.toTypedArray()
                    ?.takeIf { it.isNotEmpty() })
                imageCallback = null
                cameraFile = null
                cameraUri = null
            }
            SAVE_EXPORT -> {
                val file = exportFile
                exportFile = null
                val destination = data?.data
                if (resultCode != RESULT_OK || file == null || destination == null) {
                    file?.delete()
                    exportBusy = false
                    return
                }
                io.execute {
                    val ok = try {
                        contentResolver.openOutputStream(destination, "w")?.use { stream ->
                            file.inputStream().use { it.copyTo(stream) }
                        } ?: error("Missing output stream")
                        true
                    } catch (_: Exception) { false }
                    finally { file.delete() }
                    runOnUiThread {
                        exportBusy = false
                        if (!destroyed) {
                            if (file.extension == "pdf" && ok) pdfSaved(destination, null)
                            else toast(if (ok) "Export saved." else "Unable to save export.")
                        }
                    }
                }
            }
        }
    }

    private fun safeName(value: String?, extension: String): String {
        val cleaned = (value ?: "Makroo-form").substringAfterLast('/').substringAfterLast('\\')
            .replace(Regex("[^A-Za-z0-9._-]"), "_").take(110).trim('.', '_')
        return if (cleaned.endsWith(extension, true)) cleaned else "${cleaned.ifEmpty { "Makroo-form" }}$extension"
    }

    private fun chooseExport(file: File, filename: String, mime: String) {
        runOnUiThread {
            if (destroyed) { file.delete(); return@runOnUiThread }
            exportFile = file
            try {
                startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mime
                    putExtra(Intent.EXTRA_TITLE, filename)
                }, SAVE_EXPORT)
            } catch (_: Exception) {
                exportFile = null
                exportBusy = false
                file.delete()
                toast("Unable to open Save As.")
            }
        }
    }

    // Android 10+ supports directly writing a user-requested PDF to shared
    // Downloads with scoped storage. No storage permission or server write
    // is needed. On earlier Android versions, or if the Downloads provider
    // is unavailable, the existing system Save As picker remains available.
    private fun publishPdf(file: File, filename: String): Uri? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
        var destination: Uri? = null
        return try {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf")
                put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Makroo Motors")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(
                MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values
            ) ?: error("Downloads provider unavailable")
            destination = uri
            contentResolver.openOutputStream(uri, "w")?.use { output ->
                file.inputStream().use { it.copyTo(output) }
            } ?: error("Missing Downloads output stream")
            val published = ContentValues().apply {
                put(MediaStore.MediaColumns.IS_PENDING, 0)
            }
            check(contentResolver.update(uri, published, null, null) > 0)
            uri
        } catch (_: Exception) {
            // Clean up only our incomplete, newly-created output.
            destination?.let { runCatching { contentResolver.delete(it, null, null) } }
            null
        }
    }

    private fun pdfSaved(destination: Uri, filename: String?) {
        if (destroyed || isFinishing) return
        AlertDialog.Builder(this)
            .setTitle("PDF downloaded")
            .setMessage(if (filename == null) "PDF saved to your selected location."
                else "$filename\nSaved in Downloads / Makroo Motors.")
            .setNegativeButton("Done", null)
            .setPositiveButton("Open PDF") { _, _ ->
                try {
                    startActivity(Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(destination, "application/pdf")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    })
                } catch (_: Exception) {
                    toast("PDF saved. Open it from your Files app.")
                }
            }
            .show()
    }

    inner class WorkspaceFiles {
        @JavascriptInterface
        fun accountReady() {
            runOnUiThread {
                if (module != "account" || destroyed || !trusted(Uri.parse(web.url ?: ""))) return@runOnUiThread
                web.evaluateJavascript("(function(){var s=document.getElementById('workspace-shell');return !!s&&!s.hidden;})()") { result ->
                    if (result == "true" && !destroyed && trusted(Uri.parse(web.url ?: ""))) {
                        CookieManager.getInstance().flush()
                        setResult(RESULT_OK)
                        finish()
                    }
                }
            }
        }

        @JavascriptInterface
        fun scanSerial(target: String, request: String) {
            val label = SCAN_LABELS[target] ?: return
            if (!request.matches(Regex("[A-Za-z0-9_-]{1,80}"))) return
            runOnUiThread {
                if (destroyed || !trusted(Uri.parse(web.url ?: ""))) return@runOnUiThread
                if (exportBusy || imageCallback != null || scanRequest != null) {
                    toast("Please finish the current action before scanning.")
                    web.evaluateJavascript(
                        "window.makrooAndroidScanResult&&window.makrooAndroidScanResult(" +
                            JSONObject.quote(request) + ",[],\"qr\");", null
                    )
                    return@runOnUiThread
                }
                scanRequest = request
                try {
                    startActivityForResult(Intent(this@WorkspacePortalActivity, WorkspaceScannerActivity::class.java)
                        .putExtra(WorkspaceScannerActivity.EXTRA_LABEL, label), SCAN_SERIAL)
                } catch (_: Exception) {
                    scanRequest = null
                    toast("Unable to open scanner.")
                    web.evaluateJavascript(
                        "window.makrooAndroidScanResult&&window.makrooAndroidScanResult(" +
                            JSONObject.quote(request) + ",[],\"qr\");", null
                    )
                }
            }
        }

        @JavascriptInterface
        fun pdfError() {
            runOnUiThread {
                if (!destroyed && trusted(Uri.parse(web.url ?: "")))
                    toast("Unable to prepare PDF. Please try again.")
            }
        }

        @JavascriptInterface
        fun savePdf(filename: String, encoded: String) {
            // Limited capability: only bounded, valid PDF data from the
            // existing authenticated web UI, never a URL or filesystem path.
            runOnUiThread {
                if (destroyed || !trusted(Uri.parse(web.url ?: ""))) return@runOnUiThread
                if (exportBusy) {
                    toast("A download is already in progress.")
                    return@runOnUiThread
                }
                if (encoded.isEmpty() || encoded.length > (MAX_EXPORT_BYTES * 4L / 3L) + 16) {
                    toast("PDF is empty or too large to download.")
                    return@runOnUiThread
                }
                exportBusy = true
                toast("Downloading PDF…")
                val name = safeName(filename, ".pdf")
                io.execute {
                    var file: File? = null
                    try {
                        val bytes = Base64.decode(encoded, Base64.DEFAULT)
                        require(bytes.size <= MAX_EXPORT_BYTES && bytes.size >= 5 &&
                            String(bytes, 0, 5, Charsets.US_ASCII) == "%PDF-")
                        val created = File.createTempFile("workspace-export-", ".pdf", cacheDir)
                        file = created
                        created.writeBytes(bytes)
                        val destination = publishPdf(created, name)
                        if (destination != null) {
                            created.delete()
                            runOnUiThread {
                                exportBusy = false
                                pdfSaved(destination, name)
                            }
                        } else {
                            chooseExport(created, name, "application/pdf")
                        }
                    } catch (_: Exception) {
                        file?.delete()
                        runOnUiThread { exportBusy = false; toast("Unable to download PDF.") }
                    }
                }
            }
        }
    }

    private fun downloadExcel(url: String, userAgent: String?, disposition: String?, mime: String?) {
        if (exportBusy || destroyed) return
        val uri = Uri.parse(url)
        if (!trusted(uri) || uri.path !in setOf("/api/export", "/api/stock/on-date/export", "/api/stock/bulk-upload/template")) return
        val cookies = CookieManager.getInstance().getCookie(url)
        if (cookies.isNullOrEmpty()) { toast("Sign in before downloading."); return }
        exportBusy = true
        toast("Preparing export…")
        io.execute {
            var file: File? = null
            var connection: HttpURLConnection? = null
            try {
                val conn = URL(url).openConnection() as HttpURLConnection
                connection = conn
                conn.instanceFollowRedirects = false
                conn.connectTimeout = 15000
                conn.readTimeout = 30000
                conn.setRequestProperty("Cookie", cookies)
                conn.setRequestProperty("Accept", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                userAgent?.let { conn.setRequestProperty("User-Agent", it) }
                require(conn.responseCode == 200 && conn.contentLengthLong <= MAX_EXPORT_BYTES)
                val contentType = conn.contentType?.substringBefore(';') ?: ""
                require(contentType == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
                    contentType == "application/octet-stream")
                val created = File.createTempFile("workspace-export-", ".xlsx", cacheDir)
                file = created
                conn.inputStream.use { input ->
                    created.outputStream().use { output ->
                        val buffer = ByteArray(8192)
                        var total = 0
                        while (true) {
                            val read = input.read(buffer)
                            if (read < 0) break
                            total += read
                            require(total <= MAX_EXPORT_BYTES)
                            output.write(buffer, 0, read)
                        }
                    }
                }
                val magic = created.inputStream().use { input -> byteArrayOf(input.read().toByte(), input.read().toByte()) }
                require(magic.contentEquals(byteArrayOf(0x50, 0x4b)))
                val filename = android.webkit.URLUtil.guessFileName(url,
                    conn.getHeaderField("Content-Disposition") ?: disposition, mime ?: contentType)
                chooseExport(created, safeName(filename, ".xlsx"),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            } catch (_: Exception) {
                file?.delete()
                runOnUiThread { exportBusy = false; toast("Unable to download Excel. Refresh and sign in if needed.") }
            } finally { connection?.disconnect() }
        }
    }

    override fun onDestroy() {
        destroyed = true
        imageCallback?.onReceiveValue(null)
        imageCallback = null
        exportFile?.delete()
        capturedImages.forEach { it.delete() }
        io.shutdown()
        if (::web.isInitialized) {
            web.removeJavascriptInterface("MakrooWorkspaceFiles")
            web.stopLoading()
            web.destroy()
        }
        super.onDestroy()
    }
}
