import ExpoModulesCore
import LocalAuthentication

struct SignPrompt: Record {
  /// Android only. The sheet of iOS has no title.
  @Field var title: String = ""
  @Field var detail: String = ""
  @Field var cancel: String = ""
}

public class MonetaSignerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MonetaSigner")

    AsyncFunction("getKey") { () -> [String: String]? in
      try TransferKey.find().map(TransferKey.describe)
    }

    AsyncFunction("createKey") { () -> [String: String] in
      var error: NSError?
      guard LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
        throw SignerProblem.from(error)
      }
      return try TransferKey.describe(TransferKey.create())
    }

    AsyncFunction("deleteKey") {
      try TransferKey.delete()
    }

    // Asks for the owner first and hands that answer to the key. With one question from the key itself, a closed
    // sheet and a dead key would look the same.
    AsyncFunction("sign") { (payload: String, prompt: SignPrompt, promise: Promise) in
      let context = LAContext()
      context.localizedCancelTitle = prompt.cancel
      // No "Enter Password" button: the passcode cannot open this key.
      context.localizedFallbackTitle = ""
      context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: prompt.detail) { isOwner, error in
        guard isOwner else { return promise.reject(SignerProblem.from(error)) }
        do {
          guard let key = try TransferKey.find(with: context) else {
            throw SignerProblem.keyInvalidated.because("The key is gone")
          }
          promise.resolve(try TransferKey.sign(payload, with: key))
        } catch {
          promise.reject((error as? Exception) ?? SignerProblem.failed.because(error.localizedDescription))
        }
      }
    }
  }
}
