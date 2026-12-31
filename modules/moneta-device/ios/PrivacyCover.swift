import UIKit

/// Hides the app from the moment it stops being active, so the picture for the app switcher shows
/// no balances. It is a window of its own, above sheets and the keyboard.
///
/// JavaScript hears about the change too late: the system takes the picture first. On the way back
/// it is late too, so after the background the cover stays until JavaScript calls `uncover`. By
/// then the lock screen is there if there has to be one.
final class PrivacyCover {
  private var window: UIWindow?
  private var wasInBackground = false

  /// Set on the main thread.
  var isOn = false {
    didSet { if !isOn { hide() } }
  }

  /// Our own sheet for a face or finger is open. It makes the app inactive, but the person has to see what they
  /// approve behind it: Face ID shows none of it. An app that goes to the background is covered all the same.
  var isOwnerSheetOpen = false

  init() {
    let center = NotificationCenter.default
    center.addObserver(
      self, selector: #selector(resigned), name: UIApplication.willResignActiveNotification, object: nil)
    center.addObserver(
      self, selector: #selector(left), name: UIApplication.didEnterBackgroundNotification,
      object: nil)
    center.addObserver(
      self, selector: #selector(cameBack), name: UIApplication.didBecomeActiveNotification,
      object: nil)
  }

  /// Call it on the main thread. An answer that comes after the app was left again is too late.
  func uncover() {
    if UIApplication.shared.applicationState == .active { hide() }
  }

  @objc private func left() {
    wasInBackground = true
    isOwnerSheetOpen = false
    show()
  }

  @objc private func resigned() {
    if !isOwnerSheetOpen { show() }
  }

  /// A system prompt or the notification centre does not start the lock, so nobody waits for it.
  @objc private func cameBack() {
    if !wasInBackground { hide() }
  }

  private func show() {
    guard isOn, window == nil else { return }
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    guard let scene = scenes.first(where: { $0.activationState != .unattached }) else { return }
    let cover = UIWindow(windowScene: scene)
    cover.windowLevel = .alert + 1
    cover.rootViewController = UIViewController()
    cover.rootViewController?.view.backgroundColor = .systemBackground
    // Follows the appearance chosen in the app, which is set on its own window.
    cover.overrideUserInterfaceStyle = scene.keyWindow?.overrideUserInterfaceStyle ?? .unspecified
    cover.isHidden = false
    window = cover
  }

  private func hide() {
    wasInBackground = false
    window?.isHidden = true
    window = nil
  }
}
