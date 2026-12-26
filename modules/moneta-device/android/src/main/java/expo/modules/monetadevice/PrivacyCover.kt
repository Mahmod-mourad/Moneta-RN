package expo.modules.monetadevice

import android.app.Activity
import android.os.Build
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager

/**
 * Hides the app while it is away. The system is told to keep no picture for the recents screen, and
 * a plain view lies over the app until JavaScript calls [uncover]. By then the lock screen is there
 * if there has to be one. Use it on the main thread.
 */
internal class PrivacyCover {
  private var isOn = false
  private var isAway = false
  private var view: View? = null

  fun turn(isOn: Boolean, activity: Activity?) {
    this.isOn = isOn
    if (!isOn) remove()
    activity?.let { hidePicture(it) }
  }

  fun left(activity: Activity) {
    isAway = true
    if (!isOn || view != null) return
    view = View(activity).also {
      it.setBackgroundColor(backgroundOf(activity))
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

  private fun backgroundOf(activity: Activity): Int {
    val color = TypedValue()
    activity.theme.resolveAttribute(android.R.attr.colorBackground, color, true)
    return color.data
  }
}
