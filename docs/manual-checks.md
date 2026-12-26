# Checks for a person with a phone

What a simulator, an emulator and automated tests cannot answer. Nothing here has been done yet.

## Every module

- [ ] VoiceOver on an iPhone and TalkBack on an Android phone: sign in, change the language, read an amount below zero. In English and in Arabic.
- [ ] The Arabic text read by a native speaker who did not write it.

## Module 2: sign-in and app lock

- [ ] Face ID on a real iPhone: unlock, look away, cancel, then the passcode.
- [ ] A fingerprint on a real Android phone: the same.
- [ ] Turn on the lock, leave the phone asleep for ten minutes, open the app: it is locked.
- [ ] Delete the app on an iPhone and install it again: it asks to sign in.
- [ ] Filmed in slow motion, on both: come back after 30 seconds with the lock on. No frame shows the screen from before.
- [ ] An iPhone without a passcode: the switch is off and says why. It works after a passcode was set and the app was opened again.
- [ ] Android 10 or older: take more than 30 seconds for the PIN. The app opens and does not ask again.
- [ ] Restore a backup on another phone, and copy straight to a new one: it asks to sign in.
- [ ] A release build on both platforms refuses an `http://` address.
- [ ] A password manager offers to fill in the sign-in screen.
