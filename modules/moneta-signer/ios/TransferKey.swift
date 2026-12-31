import CryptoKit
import ExpoModulesCore
import LocalAuthentication
import Security

/// The one P-256 key that signs transfers. The private half never leaves the Secure Enclave.
///
/// The simulator refuses such a key: "This call is not supported on iOS Simulator". Only there, and only in a debug
/// build, a plain key in the Keychain takes its place. It calls itself `software`, and nothing but this module asks
/// for the owner before it is used.
enum TransferKey {
  private static let tag = Data("com.moneta.rn.transfer-key".utf8)

  static func find() throws -> SecKey? {
    try find(with: LAContext())
  }

  /// `context` is the owner check that just passed, so that the Enclave does not ask a second time.
  static func find(with context: LAContext) throws -> SecKey? {
    let query: [CFString: Any] = [
      kSecClass: kSecClassKey,
      kSecAttrApplicationTag: tag,
      kSecReturnRef: true,
      kSecUseAuthenticationContext: context,
    ]
    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess, let item else {
      throw SignerProblem.failed.because("Reading the key gave \(status)")
    }
    // A query for a key gives a key. Swift cannot check the cast of a Core Foundation type.
    // swiftlint:disable:next force_cast
    let key = item as! SecKey
    #if !(DEBUG && targetEnvironment(simulator))
    // A debug build that was installed before may have left one in software. It does not count.
    guard isInEnclave(key) else { return nil }
    #endif
    return key
  }

  static func create() throws -> SecKey {
    try delete()
    var attributes: [CFString: Any] = [
      kSecAttrKeyType: kSecAttrKeyTypeECSECPrimeRandom,
      kSecAttrKeySizeInBits: 256,
    ]
    #if DEBUG && targetEnvironment(simulator)
    attributes[kSecPrivateKeyAttrs] = [
      kSecAttrIsPermanent: true,
      kSecAttrApplicationTag: tag,
      kSecAttrAccessible: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
    ] as [CFString: Any]
    #else
    attributes[kSecAttrTokenID] = kSecAttrTokenIDSecureEnclave
    attributes[kSecPrivateKeyAttrs] = [
      kSecAttrIsPermanent: true,
      kSecAttrApplicationTag: tag,
      kSecAttrAccessControl: try ownerOnly(),
    ] as [CFString: Any]
    #endif
    var error: Unmanaged<CFError>?
    guard let key = SecKeyCreateRandomKey(attributes as CFDictionary, &error) else {
      throw SignerProblem.noHardware.because("No key: \(String(describing: error?.takeRetainedValue()))")
    }
    return key
  }

  static func delete() throws {
    let query: [CFString: Any] = [kSecClass: kSecClassKey, kSecAttrApplicationTag: tag]
    let status = SecItemDelete(query as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else {
      throw SignerProblem.failed.because("Deleting the key gave \(status)")
    }
  }

  /// The public half in the form that every server reads (SPKI), and where the private half lives.
  static func describe(_ key: SecKey) throws -> [String: String] {
    guard
      let publicKey = SecKeyCopyPublicKey(key),
      let raw = SecKeyCopyExternalRepresentation(publicKey, nil) as Data?
    else {
      throw SignerProblem.failed.because("The key has no public half")
    }
    let spki = try P256.Signing.PublicKey(x963Representation: raw).derRepresentation
    return [
      "publicKey": spki.base64EncodedString(),
      "protection": isInEnclave(key) ? "secureEnclave" : "software",
    ]
  }

  private static func isInEnclave(_ key: SecKey) -> Bool {
    let attributes = SecKeyCopyAttributes(key) as? [CFString: Any]
    return attributes?[kSecAttrTokenID] as? String == kSecAttrTokenIDSecureEnclave as String
  }

  static func sign(_ payload: String, with key: SecKey) throws -> String {
    var error: Unmanaged<CFError>?
    let bytes = Data(payload.utf8) as CFData
    guard
      let signature = SecKeyCreateSignature(key, .ecdsaSignatureMessageX962SHA256, bytes, &error) as Data?
    else {
      throw SignerProblem.fromSigning(error?.takeRetainedValue())
    }
    return signature.base64EncodedString()
  }

  /// Usable only after a face or finger that was enrolled when the key was made. The passcode does not count.
  private static func ownerOnly() throws -> SecAccessControl {
    guard
      let access = SecAccessControlCreateWithFlags(
        nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, [.privateKeyUsage, .biometryCurrentSet], nil)
    else {
      throw SignerProblem.failed.because("The rules for the key were refused")
    }
    return access
  }
}
