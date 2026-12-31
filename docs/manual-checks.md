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
- [ ] Restore a backup on another phone, and copy straight to a new one: it asks to sign in.
- [ ] A password manager offers to fill in the sign-in screen.

## Module 3: accounts and transactions

- [ ] VoiceOver and TalkBack, in English and in Arabic: a row says "paid" or "received" and then the amount, and a date is read as a date.
- [ ] The same with "Nothing found", with "No match", and with a notice above the list: each is heard once, without a touch. Also when two of them come together.
- [ ] Scroll as fast as possible through a year of transactions, on a phone that is not new. No empty places, and it stops where the finger stops it.
- [ ] Airplane mode on, close the app, open it: the balances and transactions of before, with their age. Airplane mode off: the notice goes away by itself.
- [ ] Type a search quickly, change it, and open a result. After going back the text and the results are still there.
- [ ] Largest text size: an order by amount and a long name. Nothing is cut off, and the amounts stand in one column.
- [ ] One month added up by hand and compared with the answers of the mock bank.
- [ ] An iPhone without free space: the app opens with what it saved. After making room "Try again" works.

## Module 6: notes without a connection

- [ ] On a real phone (`.maestro/notes.yaml` does it on the Android emulator): airplane mode on, write a note, close the app for real, open it: the note is there and says that it waits. Airplane mode off: it goes out by itself, and the bank has version 1.
- [ ] The same payment changed with `curl` in between: another tag asks nothing, another note asks.
- [ ] VoiceOver and TalkBack: the two versions are read as two choices with their whole text, and "Keep this version" cannot be used before one is chosen.
- [ ] A long note at the largest text size, while the keyboard is open: the line that is written stays in sight.

## Module 4: transfers

- [ ] An iPhone with Face ID or Touch ID: the key is made in the Secure Enclave, and the bank's log says `sig=ok`. The simulator cannot make such a key at all.
- [ ] The review shows no notice about a development build there.
- [ ] The amount and the name can be read while Face ID looks. Then open the app switcher while the sheet is there, and look for how long the review can be seen: the cover comes when the app is in the background.
- [ ] A new face or finger on that iPhone, then a transfer: it asks for the password again. If it says "Try again" every time, `SignerProblem.fromSigning` is wrong.
- [ ] Face ID turned off for Moneta in the settings: the review says why there is no Confirm. Turned on again, "Try again" works.
- [ ] An Android phone: the same three. Also that the key is in StrongBox or in the secure hardware, and not in software.
- [ ] An Android 9 or 10 phone without a finger: it says to set one up.
- [ ] A phone with only a weak face check (class 2): transfers are not offered, and the words say why.
- [ ] Five wrong fingers: the words say what to do, and after the PIN it works.
- [ ] Airplane mode in the middle of sending: "It may have arrived". Airplane mode off, "Check now": one transfer.
- [ ] Switch the phone off while it sends, for real. After the start the question is still there.
- [ ] A phone call or a message over the sheet of the fingerprint: nothing is sent.
- [ ] VoiceOver and TalkBack through a whole transfer, in English and in Arabic: the amount, the name and the result are heard once. The IBAN is read letter by letter, and the mark on the tab says what it means.
- [ ] The form, the review and the result with the phone on its side: everything can be reached, and Confirm is not hidden.
