package expo.modules.monetadevice

import android.app.Activity
import android.app.ActivityManager
import android.content.res.Configuration
import android.os.Build
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import androidx.annotation.MainThread

/**
 * Hides the app while it is away. The system is told to keep no picture for the recents screen, and
 * a plain view lies over the app until JavaScript calls [uncover]. By then the lock screen is there
 * if there has to be one.
 */
@MainThread
internal class PrivacyCover {
  private var isOn = false
  private var isAway = false
  private var view: View? = null

  fun turn(isOn: Boolean, activity: Activity?) {
    this.isOn = isOn
    if (!isOn) remove()
    activity?.let { hidePicture(it) }
  }

  /** `isDark` is the look of the app. `null` when nobody has said it, and then the phone decides. */
  fun left(activity: Activity, isDark: Boolean?) {
    isAway = true
    val background = backgroundOf(activity, isDark)
    paintPlaceholder(activity, background)
    if (!isOn || view != null) return
    view = View(activity).also {
      it.setBackgroundColor(background)
      // Above every view of the app, also those with a shadow.
      it.translationZ = Float.MAX_VALUE
      val full = ViewGroup.LayoutParams.MATCH_PARENT
      activity.addContentView(it, ViewGroup.LayoutParams(full, full))
    }
  }

  /** The system may have made a new activity meanwhile, and that one knows nothing of this. */
  fun cameBack(activity: Activity) {
    isAway = false
    hidePicture(activity)
  }

  /** An answer that comes after the app was left again is too late. */
  fun uncover() {
    if (!isAway) remove()
  }

  private fun remove() {
    view?.let { (it.parent as? ViewGroup)?.removeView(it) }
    view = null
  }

  /** Before Android 13 only FLAG_SECURE hides the picture, and it also stops screenshots. */
  private fun hidePicture(activity: Activity) {
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ->
        activity.setRecentsScreenshotEnabled(!isOn)
      isOn -> activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else -> activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
  }

  /** Without a picture the system draws a plain window until the app is back, in this colour. */
  private fun paintPlaceholder(activity: Activity, background: Int) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
    val look = ActivityManager.TaskDescription.Builder().setBackgroundColor(background).build()
    activity.setTaskDescription(look)
  }

  /** The theme of the activity follows the phone, also when the person chose another look here. */
  private fun backgroundOf(activity: Activity, isDark: Boolean?): Int {
    val look = Configuration(activity.resources.configuration)
    if (isDark != null) {
      val night = if (isDark) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO
      look.uiMode = (look.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or night
    }
    val themed = activity.createConfigurationContext(look)
    themed.setTheme(activity.applicationInfo.theme)
    val color = TypedValue()
    themed.theme.resolveAttribute(android.R.attr.colorBackground, color, true)
    return color.data
  }
}
