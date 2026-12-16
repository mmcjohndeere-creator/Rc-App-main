package com.rcapp

import android.content.Intent
import android.webkit.CookieManager
import android.webkit.WebStorage
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class WorkspacePortalPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(WorkspacePortalModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class WorkspacePortalModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    override fun getName() = "MakrooWorkspace"

    @ReactMethod
    fun open(module: String, promise: Promise) {
        if (module !in WorkspacePortalActivity.MODULES) {
            promise.reject("INVALID_MODULE", "Unknown workspace module.")
            return
        }
        val activity = currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Please return to the dashboard and try again.")
            return
        }
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent(activity, WorkspacePortalActivity::class.java)
                    .putExtra("module", module))
                promise.resolve(null)
            } catch (exception: Exception) {
                promise.reject("OPEN_FAILED", "Could not open the secure workspace.")
            }
        }
    }

    @ReactMethod
    fun clearSession(promise: Promise) {
        // Only the embedded app's local browser session is cleared. No legacy
        // account, server data, or OTP settings are changed.
        val handler = android.os.Handler(android.os.Looper.getMainLooper())
        handler.post {
            try {
                CookieManager.getInstance().removeAllCookies {
                    CookieManager.getInstance().flush()
                    WebStorage.getInstance().deleteAllData()
                    promise.resolve(null)
                }
            } catch (exception: Exception) {
                promise.reject("SESSION_CLEAR_FAILED", "Could not clear the workspace session.")
            }
        }
    }
}
