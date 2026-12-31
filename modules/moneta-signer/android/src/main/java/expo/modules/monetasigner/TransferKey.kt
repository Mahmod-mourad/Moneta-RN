package expo.modules.monetasigner

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec

private const val STORE = "AndroidKeyStore"
private const val ALIAS = "moneta-transfer-key"

/**
 * The one P-256 key that signs transfers. The private half never leaves the Keystore.
 *
 * An emulator keeps its keys in software. That is fine for a debug build, where the key calls itself `software`. A
 * release build refuses it.
 */
internal class TransferKey(private val isSoftwareAllowed: Boolean) {
  private val store = KeyStore.getInstance(STORE).apply { load(null) }

  fun exists(): Boolean = store.containsAlias(ALIAS)

  /** In a chip of its own when the phone has one. */
  fun create() {
    try {
      generate(inStrongBox = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
    } catch (error: Exception) {
      if (!isStrongBoxMissing(error)) throw error
      generate(inStrongBox = false)
    }
    if (isRefused()) {
      delete()
      throw SignerProblem.NO_HARDWARE.because("This phone keeps keys in software")
    }
  }

  fun delete() = store.deleteEntry(ALIAS)

  /** The public half in the form that every server reads (SPKI), and where the private half lives. */
  fun describe(): Map<String, String> = mapOf(
    "publicKey" to encode(store.getCertificate(ALIAS).publicKey.encoded),
    "protection" to protection()
  )

  /** A signature that waits for the owner. The Keystore refuses to finish it before that. */
  fun startSignature(): Signature {
    val signature = try {
      Signature.getInstance("SHA256withECDSA").apply { initSign(privateKey()) }
    } catch (error: KeyPermanentlyInvalidatedException) {
      throw SignerProblem.KEY_INVALIDATED.because("A new face or finger was added", error)
    }
    // A debug build that was installed before may have left such a key. Making a new one says what is wrong.
    if (isRefused()) throw SignerProblem.KEY_INVALIDATED.because("The key is in software")
    return signature
  }

  fun finish(signature: Signature, payload: String): String {
    signature.update(payload.toByteArray(Charsets.UTF_8))
    return encode(signature.sign())
  }

  private fun isRefused() = !isSoftwareAllowed && protection() == "software"

  private fun privateKey(): PrivateKey =
    store.getKey(ALIAS, null) as? PrivateKey
      ?: throw SignerProblem.KEY_INVALIDATED.because("The key is gone")

  private fun generate(inStrongBox: Boolean) {
    val rules = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN)
      .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
      .setDigests(KeyProperties.DIGEST_SHA256)
      // For each single use, and only for faces and fingers that are enrolled now.
      .setUserAuthenticationRequired(true)
      .setInvalidatedByBiometricEnrollment(true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      rules.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
    }
    if (inStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) rules.setIsStrongBoxBacked(true)
    KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE).run {
      initialize(rules.build())
      generateKeyPair()
    }
  }

  private fun isStrongBoxMissing(error: Exception) =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && error is StrongBoxUnavailableException

  private fun protection(): String {
    val key = privateKey()
    val info = KeyFactory.getInstance(key.algorithm, STORE).getKeySpec(key, KeyInfo::class.java)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      @Suppress("DEPRECATION")
      return if (info.isInsideSecureHardware) "trustedEnvironment" else "software"
    }
    return when (info.securityLevel) {
      KeyProperties.SECURITY_LEVEL_STRONGBOX -> "strongBox"
      KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT,
      KeyProperties.SECURITY_LEVEL_UNKNOWN_SECURE -> "trustedEnvironment"
      else -> "software"
    }
  }

  private fun encode(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)
}
