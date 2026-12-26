import Foundation

enum Backup {
  /// Keeps a folder, and all that is ever put in it, out of iCloud and computer backups.
  static func exclude(folder path: String) throws {
    var folder = URL(fileURLWithPath: path, isDirectory: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try folder.setResourceValues(values)
  }
}
