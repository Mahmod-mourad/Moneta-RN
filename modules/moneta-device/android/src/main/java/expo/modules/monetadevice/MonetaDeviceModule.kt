package expo.modules.monetadevice

import android.app.KeyguardManager
import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MonetaDeviceModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MonetaDevice")

    // True when the device has a PIN, pattern or password. Shows no prompt.
    Function("isDeviceLockSet") {
      context.getSystemService(KeyguardManager::class.java).isDeviceSecure
    }
  }
}
