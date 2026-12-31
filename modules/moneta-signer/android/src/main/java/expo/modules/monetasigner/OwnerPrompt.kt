package expo.modules.monetasigner

import androidx.annotation.MainThread
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.exception.CodedException
import java.security.Signature

/** What the sheet says. The words come from the app, in its language. */
internal data class PromptWords(val title: String, val detail: String, val cancel: String)

/**
 * Shows the system's sheet for this one signature. The answer is the unlocked signature itself, not a "yes" that
 * somebody with a hook in the app could fake.
 */
@MainThread
internal fun askOwner(
  activity: FragmentActivity,
  words: PromptWords,
  signature: Signature,
  onUnlocked: (Signature) -> Unit,
  onProblem: (CodedException) -> Unit
) {
  val answers = object : BiometricPrompt.AuthenticationCallback() {
    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
      val unlocked = result.cryptoObject?.signature
      if (unlocked == null) onProblem(SignerProblem.FAILED.because("The answer has no signature"))
      else onUnlocked(unlocked)
    }

    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
      onProblem(SignerProblem.fromPrompt(errorCode).because("$errString ($errorCode)"))
    }
  }
  val info = BiometricPrompt.PromptInfo.Builder()
    .setTitle(words.title)
    .setDescription(words.detail)
    .setNegativeButtonText(words.cancel)
    .setAllowedAuthenticators(BIOMETRIC_STRONG)
    .build()
  BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), answers)
    .authenticate(info, BiometricPrompt.CryptoObject(signature))
}
