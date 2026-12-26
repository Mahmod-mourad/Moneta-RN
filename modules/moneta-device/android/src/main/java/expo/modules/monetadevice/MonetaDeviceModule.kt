package expo.modules.monetadevice

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.os.SystemClock
import android.view.WindowInsetsController
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MonetaDeviceModule : Module() {
  private val cover = PrivacyCover()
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
      cover.turn(isOn, appContext.currentActivity)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("uncover") {
      cover.uncover()
    }.runOnQueue(Queues.MAIN)

    // React Native chooses their look once, from the phone's setting, before the app's own
    // appearance is known.
    AsyncFunction("setDarkSystemButtons") { isDark: Boolean ->
      hasDarkButtons = isDark
      appContext.currentActivity?.let { styleButtons(it) }
      Unit
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground {
      onMain { cover.left(it, hasDarkButtons?.not()) }
    }

    OnActivityEntersForeground {
      onMain {
        cover.cameBack(it)
        styleButtons(it)
      }
    }
  }

  /**
   * Only the main thread may touch a window. An event normally comes from there and is handled at
   * once, so the cover is there before the system takes its picture. The first one of a start can
   * come from the thread of JavaScript: Expo holds events back until its modules are ready.
   */
  private fun onMain(handle: (Activity) -> Unit) {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread { handle(activity) }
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
}
