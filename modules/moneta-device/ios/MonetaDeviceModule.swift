import ExpoModulesCore
import LocalAuthentication

public class MonetaDeviceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MonetaDevice")

    // True when the device has a passcode. Shows no prompt.
    Function("isDeviceLockSet") { () -> Bool in
      LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
    }
  }
}
