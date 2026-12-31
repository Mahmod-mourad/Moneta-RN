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
    guard let error else { return SignerProblem.failed.because(reason) }
    // A CFError never casts to LAError by itself, so it is built again.
    let known = NSError(domain: CFErrorGetDomain(error) as String, code: CFErrorGetCode(error))
    // The owner was accepted a moment ago. When the key still says no, it is made for other faces.
    if let owner = known as Error as? LAError, owner.code != .authenticationFailed { return from(owner) }
    let isAway = known.domain == NSOSStatusErrorDomain && known.code == Int(errSecInteractionNotAllowed)
    return (isAway ? SignerProblem.failed : .keyInvalidated).because(reason)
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
