import UIKit

/// Hides the app from the moment it stops being active, so the picture for the app switcher shows
/// no balances. It is a window of its own, above sheets and the keyboard.
///
/// JavaScript hears about the change too late: the system takes the picture first.
final class PrivacyCover {
  private var window: UIWindow?

  /// Set on the main thread.
  var isOn = false {
    didSet { if !isOn { hide() } }
  }

  init() {
    let center = NotificationCenter.default
    center.addObserver(
      self, selector: #selector(show), name: UIApplication.willResignActiveNotification, object: nil)
    center.addObserver(
      self, selector: #selector(hide), name: UIApplication.didBecomeActiveNotification, object: nil)
  }

  @objc private func show() {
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

  @objc private func hide() {
    window?.isHidden = true
    window = nil
  }
}
