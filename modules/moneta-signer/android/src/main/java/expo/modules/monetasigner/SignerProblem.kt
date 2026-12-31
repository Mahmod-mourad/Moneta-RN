package expo.modules.monetasigner

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import expo.modules.kotlin.exception.CodedException

/** Everything that can go wrong, with the codes that JavaScript knows. The same six exist on iOS. */
internal enum class SignerProblem(private val code: String) {
  CANCELLED("cancelled"),
  LOCKED_OUT("lockedOut"),
  NOT_ENROLLED("notEnrolled"),
  KEY_INVALIDATED("keyInvalidated"),
  NO_HARDWARE("noHardware"),
  FAILED("failed");

  fun because(reason: String, cause: Throwable? = null) = CodedException(code, reason, cause)

  companion object {
    /** The answer to "can this phone check a face or finger of the strong class?". Null when it can. */
    fun fromCheck(status: Int): SignerProblem? = when (status) {
      BiometricManager.BIOMETRIC_SUCCESS -> null
      BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED,
      // Android 9 and 10 with a sensor and no finger, or with a face of the weak class only.
      BiometricManager.BIOMETRIC_STATUS_UNKNOWN -> NOT_ENROLLED
      BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE,
      BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE,
      BiometricManager.BIOMETRIC_ERROR_UNSUPPORTED,
      BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED -> NO_HARDWARE
      else -> FAILED
    }

    /** Why the prompt closed. */
    fun fromPrompt(error: Int): SignerProblem = when (error) {
      BiometricPrompt.ERROR_USER_CANCELED,
      BiometricPrompt.ERROR_NEGATIVE_BUTTON,
      BiometricPrompt.ERROR_CANCELED,
      BiometricPrompt.ERROR_TIMEOUT -> CANCELLED
      BiometricPrompt.ERROR_LOCKOUT,
      BiometricPrompt.ERROR_LOCKOUT_PERMANENT -> LOCKED_OUT
      BiometricPrompt.ERROR_NO_BIOMETRICS,
      BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL -> NOT_ENROLLED
      BiometricPrompt.ERROR_HW_NOT_PRESENT,
      BiometricPrompt.ERROR_HW_UNAVAILABLE,
      BiometricPrompt.ERROR_SECURITY_UPDATE_REQUIRED -> NO_HARDWARE
      else -> FAILED
    }
  }
}
