package expo.modules.monetadevice

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.os.SystemClock
import android.view.WindowInsetsController
import android.view.WindowManager
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MonetaDeviceModule : Module() {
  private var isCovered = false
  private var hasDarkButtons: Boolean? = null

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

    // React Native chooses their look once, from the phone's setting, before the app's own
    // appearance is known.
    AsyncFunction("setDarkSystemButtons") { isDark: Boolean ->
      hasDarkButtons = isDark
      appContext.currentActivity?.let { styleButtons(it) }
      Unit
    }.runOnQueue(Queues.MAIN)

    // The system may have made a new activity meanwhile, and that one knows nothing of this.
    OnActivityEntersForeground {
      appContext.currentActivity?.let {
        cover(it)
        styleButtons(it)
      }
    }
  }

  /**
   * The back, home and recents buttons. The system draws the bar behind them to fit.
   *
   * React Native styles the status bar through the window's own controller. From then on Android
   * ignores the older flags, and the androidx helper still sets those, so it does nothing here.
   */
  private fun styleButtons(activity: Activity) {
    val isDark = hasDarkButtons ?: return
    val window = activity.window
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val flag = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
      window.insetsController?.setSystemBarsAppearance(if (isDark) flag else 0, flag)
    } else {
      WindowInsetsControllerCompat(window, window.decorView).isAppearanceLightNavigationBars = isDark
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
