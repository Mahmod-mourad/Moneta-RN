import ExpoModulesCore
import LocalAuthentication

public class MonetaDeviceModule: Module {
  private let cover = PrivacyCover()

  public func definition() -> ModuleDefinition {
    Name("MonetaDevice")

    // False only when the device says that it has no passcode. Any other problem must not make
    // the app think that there is nothing to lock. Shows no prompt.
    Function("isDeviceLockSet") { () -> Bool in
      var error: NSError?
      if LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) { return true }
      return error?.code != LAError.passcodeNotSet.rawValue
    }

    // This clock goes on while the phone sleeps. CLOCK_UPTIME_RAW does not.
    Function("elapsedMs") { () -> Double in
      Double(clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW)) / 1_000_000
    }

    AsyncFunction("setPrivacyCover") { (isOn: Bool) in
      self.cover.isOn = isOn
    }
    .runOnQueue(.main)

    AsyncFunction("setOwnerSheet") { (isOpen: Bool) in
      self.cover.isOwnerSheetOpen = isOpen
    }
    .runOnQueue(.main)

    AsyncFunction("uncover") {
      self.cover.uncover()
    }
    .runOnQueue(.main)

    AsyncFunction("excludeFromBackup") { (folder: String) in
      try Backup.exclude(folder: folder)
    }

    AsyncFunction("setSwitchDirection") { (isRightToLeft: Bool) in
      SwitchDirection.set(isRightToLeft ? .forceRightToLeft : .forceLeftToRight)
    }
    .runOnQueue(.main)
  }
}
