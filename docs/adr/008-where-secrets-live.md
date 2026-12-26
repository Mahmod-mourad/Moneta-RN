# 008: Tokens live in the Keychain and the Keystore, and end with the installation

**Date:** 2026-12-25
**Status:** Accepted. Checked on an iOS simulator and an Android emulator, not on a phone.

## Context

Whoever has the refresh token has the account. It has to survive a restart of the app and nothing more: not a backup, not a new phone, not a new owner of the old phone. Whether the app lock is on is just as sensitive, because somebody who can change it opens the app.

The two platforms differ in ways that a shared JavaScript API hides:

- iOS keeps the Keychain of an app that was deleted. Install it again and the old tokens are back.
- Android deletes everything with the app, but its automatic backup copies the app's files to another phone. The key stays behind, so the copy cannot be read there and only causes errors.

## Decision

- **`expo-secure-store`** behind a port, `SecretStore`. Values are in the Keychain on iOS, and encrypted with a key of the Keystore on Android.
- **Readable after the first unlock, on this device only** (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`). A backup of iOS holds them only locked with a key of this phone, so another phone cannot read them.
- **Both tokens are one item**, so a crash between two writes cannot leave a new access token beside an old refresh token. What comes back is checked. An item this version cannot read is removed and the person signs in.
- **The name, email and id of the person are kept here too.** The app opens from them at once, also without a connection, and asks the bank quietly. They are deleted together with the tokens. The rest of the saved data is in SQLite (ADR 010).
- **The first start of an installation throws away what it finds.** A marker lives in the ordinary store, which goes away with the app. No marker means a new installation. The old secrets are overwritten before anything can read them, and the marker is written last. When storage fails on the way, this launch does not use saved tokens, because nobody can say whose they are.
- **`allowBackup` is off on Android.** Everything else comes from the bank again. From Android 12 on, some phones ignore it when they copy straight to a new phone. There the rules that `expo-secure-store` adds leave its file out.
- The app lock setting is kept here too, not with the language and the appearance. It belongs to the phone and not to an account, so it stays on after logging out.

## Alternatives considered

- **`WHEN_UNLOCKED`.** Stricter. Rejected: work in the background would find no session while the phone is locked, and would look like a sign-out.
- **A prompt for every read** (`requireAuthentication`). Rejected: the token is needed at each launch and renewal, so the person would confirm all day, and a new fingerprint would destroy the item. The app lock asks at the right moment instead (ADR 009). A key like this fits one act, such as signing a transfer, and not a session.
- **AsyncStorage or MMKV with its own encryption.** Rejected: the key would have to be stored somewhere, which is the same question again.

## Consequences

- A phone that was rooted or jailbroken while it is unlocked can still give the tokens away. Short lived access tokens and refresh tokens that work once limit the harm.
- One extra read of the ordinary store at each launch, for the marker.

## How it was checked

- iOS: signed in, turned the lock on, deleted the app and installed it again. It asked to sign in and the lock was off.
- Both: the system log was saved while the app was used, 49 minutes on iOS (the lines of the app) and 10 minutes on Android (all lines). Neither holds the password or anything shaped like a token.
- Not checked: a backup restored on another phone.

## Compared with the iOS app

The same choices with the Security framework directly (its ADR 006). Here a library writes the Keychain, so there is less code of ours and one more dependency to trust.

## Interview answer (60 seconds)

"Keychain and Keystore are the easy half. The other half is when a secret has to end. iOS keeps it after the app is deleted, so the first start of an installation wipes what it finds. Android would copy it to a new phone without the key, so it is kept out of backups and transfers. And the two tokens are one item, so they can never be from different sessions."
