import UIKit

/// React Native tells the view around a switch its direction, and not the switch inside it. An
/// Arabic app on an English phone then draws "off" the way Arabic draws "on".
enum SwitchDirection {
  static func set(_ direction: UISemanticContentAttribute) {
    UISwitch.appearance().semanticContentAttribute = direction
    for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
      scene.windows.forEach(refresh)
    }
  }

  /// UIKit gives a view its appearance when it enters a window, so those already there go out and
  /// come back in.
  private static func refresh(_ view: UIView) {
    guard view is UISwitch, let parent = view.superview else {
      view.subviews.forEach(refresh)
      return
    }
    view.removeFromSuperview()
    parent.addSubview(view)
  }
}
