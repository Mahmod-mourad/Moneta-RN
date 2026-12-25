package expo.modules.monetadevice

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.os.SystemClock
import android.view.WindowManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MonetaDeviceModule : Module() {
  private var isCovered = false

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MonetaDevice")

    // True when the device has a PIN, pattern or password. Shows no prompt.
    Function("isDeviceLockSet") {
      context.getSystemService(KeyguardManager::class.java).isDeviceSecure
    }

    // This clock goes on while the phone sleeps. System.nanoTime() does not.
    Function("elapsedMs") {
      SystemClock.elapsedRealtime().toDouble()
    }

    AsyncFunction("setPrivacyCover") { isOn: Boolean ->
      isCovered = isOn
      appContext.currentActivity?.let { cover(it) }
      Unit
    }.runOnQueue(Queues.MAIN)

    // The system may have made a new activity meanwhile, and that one is not covered yet.
    OnActivityEntersForeground {
      appContext.currentActivity?.let { cover(it) }
    }
  }

  /** Before Android 13 only FLAG_SECURE hides the picture, and it also stops screenshots. */
  private fun cover(activity: Activity) {
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ->
        activity.setRecentsScreenshotEnabled(!isCovered)
      isCovered -> activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else -> activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
  }
}
