# 015: A key in the phone signs the exact transfer

**Date:** 2026-12-31
**Status:** Accepted. Not yet run on a real phone.

## Context

European rules for payments ask that an approval is tied to the amount and the recipient (PSD2, "dynamic linking"). The usual way in React Native is `expo-local-authentication`: it shows Face ID and returns `true`. That `true` is a value in JavaScript. Whoever can change the app's memory can change it, and nothing in it says what was approved. The bank never sees it at all.

This project is a demo with a mock bank. The design is PSD2-style and makes no claim beyond that.

## Decision

- **A native module of our own**, `modules/moneta-signer`, with one API in Swift and Kotlin: `getKey`, `createKey`, `deleteKey`, `sign`. The same six problem codes on both sides.
- **A P-256 key that cannot leave the phone:** in the Secure Enclave on iOS, in the Android Keystore on Android, there in StrongBox when the phone has one.
- **A face or finger for every single signature.** On Android the prompt unlocks the signature itself (`BiometricPrompt` with a `CryptoObject`), so there is no yes or no to fake. On iOS the key demands the check (`biometryCurrentSet`). The passcode does not count.
- **What is signed is written down:** seven lines, `moneta-transfer-v1`, the quote, the account, the amount, the currency, the IBAN and the idempotency key. The bank builds the lines from the request and compares, so one changed byte is refused. The app and the mock bank test the same example file.
- **Asked only over the review.** The sheet does not come up over another tab, or while the app is locked or away. Otherwise a look that was meant to unlock the app could approve money.
- **A new finger or face ends the key**, and the bank takes a new key only with the password. So somebody who knows the PIN of the phone and adds their own finger still cannot pay.
- **No secure hardware, no transfer.** Only a debug build may use a key in software, because the simulator and the emulator have nothing else. The review then says so in a visible notice. In a release build that code is not there (iOS) or refuses (Android).
- **Deleted at log out.** When the bank ended the session it stays, for the same person.

## Alternatives considered

- **`expo-local-authentication` alone.** Already in the app for the lock, where it fits. Rejected here: see above.
- **`expo-secure-store` with `requireAuthentication`.** Ties a secret to a face or finger. But the secret comes back into JavaScript, and it is the same for every transfer.
- **An existing package for biometric signatures.** Less code. Rejected: this is the part of a bank app that has to be read line by line, and it is 300 lines.
- **A key that also works with the passcode.** Kinder when a face is not recognised. Rejected, because then the PIN of the phone alone can pay.
- **One new key for each session without a password.** The first draft. Rejected in review: a stolen session could have brought its own key.

## Consequences

- The person types the password once on each phone, and again after a new face or finger.
- **Signed does not mean seen.** The text on the sheet is made by the app. Android shows it, Face ID shows none of it. The review screen is what the person really reads, so the privacy cover stays away while the sheet is open. An app that is taken over could show one transfer and sign another. Only a second device or a trusted display helps against that.
- **The name and the reference are not signed**, only the IBAN decides where the money goes.
- **The mock bank still takes a transfer without a signature**, because the Swift app sends none. A real bank would have to refuse it.
- The simulator cannot make such a key, and the emulator keeps it in software. Everything about hardware needs a real phone: see [the manual checks](../manual-checks.md).

## Compared with the iOS app

The Swift app asks for Face ID before it sends and signs nothing. The signature and the check in the mock bank are new here.

## Interview answer (60 seconds)

"A biometric check that returns true to JavaScript proves nothing to the bank. So I wrote a small native module in Swift and Kotlin. It keeps a private key in the Secure Enclave or the Android Keystore, and the key only signs after a face or finger. What it signs is the exact amount, IBAN and idempotency key, and the server builds the same bytes from the request. Change one byte and it's refused. If someone enrols a new finger, the key dies, and the bank wants the password before it accepts a new one."
