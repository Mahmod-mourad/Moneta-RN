import ExpoModulesCore
import LocalAuthentication
import Security

/// Everything that can go wrong, with the codes that JavaScript knows. The same six exist on Android.
enum SignerProblem: String {
  case cancelled, lockedOut, notEnrolled, keyInvalidated, noHardware, failed

  func because(_ reason: String) -> Exception {
    Exception(name: "MonetaSigner", description: reason, code: rawValue)
  }

  /// Why there is no signature although the owner was checked just now. A key that died with a new face or finger is
  /// the usual reason. An app that left the screen meanwhile is not, and its key is still good.
  static func fromSigning(_ error: CFError?) -> Exception {
    let reason = "No signature: \(String(describing: error))"
    if let error, error is LAError { return from(error) }
    let code = error.map { OSStatus(CFErrorGetCode($0)) }
    return (code == errSecInteractionNotAllowed ? SignerProblem.failed : .keyInvalidated).because(reason)
  }

  /// What the system says when it could not check the owner.
  static func from(_ error: Error?) -> Exception {
    let reason = error?.localizedDescription ?? "The system gave no reason"
    guard let code = (error as? LAError)?.code else { return SignerProblem.failed.because(reason) }
    switch code {
    case .userCancel, .systemCancel, .appCancel, .userFallback:
      return SignerProblem.cancelled.because(reason)
    case .biometryLockout:
      return SignerProblem.lockedOut.because(reason)
    case .biometryNotEnrolled, .passcodeNotSet:
      return SignerProblem.notEnrolled.because(reason)
    case .biometryNotAvailable:
      // No sensor, or the person did not allow Face ID for this app.
      return SignerProblem.noHardware.because(reason)
    default:
      return SignerProblem.failed.because(reason)
    }
  }
}
