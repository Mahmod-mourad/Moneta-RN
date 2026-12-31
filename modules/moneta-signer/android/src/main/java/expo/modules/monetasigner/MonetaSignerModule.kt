package expo.modules.monetasigner

import android.content.Context
import android.content.pm.ApplicationInfo
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class SignPrompt : Record {
  @Field val title: String = ""
  @Field val detail: String = ""
  @Field val cancel: String = ""
}

class MonetaSignerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val key by lazy {
    TransferKey(isSoftwareAllowed = context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
  }

  override fun definition() = ModuleDefinition {
    Name("MonetaSigner")

    AsyncFunction("getKey") {
      guarded {
        if (key.exists()) {
          // Finds out now, before anybody is asked for a finger, that a new one ended this key.
          key.startSignature()
          key.describe()
        } else {
          null
        }
      }
    }

    AsyncFunction("createKey") {
      guarded {
        val status = BiometricManager.from(context).canAuthenticate(BIOMETRIC_STRONG)
        SignerProblem.fromCheck(status)?.let { throw it.because("The biometric check said $status") }
        key.create()
        key.describe()
      }
    }

    AsyncFunction("deleteKey") {
      guarded { key.delete() }
    }

    AsyncFunction("sign") { payload: String, prompt: SignPrompt, promise: Promise ->
      guarded {
        val activity = appContext.currentActivity as? FragmentActivity
          ?: throw SignerProblem.FAILED.because("The app is not on the screen")
        // Android shows no sheet to an app that has left the screen, and never answers.
        if (activity.supportFragmentManager.isStateSaved) {
          throw SignerProblem.CANCELLED.because("The app has left the screen")
        }
        askOwner(
          activity,
          PromptWords(prompt.title, prompt.detail, prompt.cancel),
          key.startSignature(),
          onUnlocked = { signature ->
            try {
              promise.resolve(guarded { key.finish(signature, payload) })
            } catch (error: CodedException) {
              promise.reject(error)
            }
          },
          onProblem = { promise.reject(it) }
        )
      }
    }.runOnQueue(Queues.MAIN)
  }

  /** JavaScript gets one of our codes, whatever the Keystore of this phone throws. */
  private fun <T> guarded(work: () -> T): T = try {
    work()
  } catch (error: CodedException) {
    throw error
  } catch (error: Exception) {
    throw SignerProblem.FAILED.because(error.message ?: error.javaClass.simpleName, error)
  }
}
