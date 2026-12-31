import ExpoModulesCore
import LocalAuthentication

/// Everything that can go wrong, with the codes that JavaScript knows. The same six exist on Android.
enum SignerProblem: String {
  case cancelled, lockedOut, notEnrolled, keyInvalidated, noHardware, failed

  func because(_ reason: String) -> Exception {
    Exception(name: "MonetaSigner", description: reason, code: rawValue)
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
