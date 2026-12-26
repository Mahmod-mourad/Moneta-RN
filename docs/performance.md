# Performance

Release builds, measured on 2026-12-26 on one Mac (M1, 16 GB): an iPhone 18 Pro simulator with iOS 27.2, and an emulator in the size of a Pixel 6 with Android 14. **No phone was used.** Such numbers are good for comparing two versions of the same code. They say little about how the app feels in a hand.

Three things were changed because of them:

| What was found                                                 | Before                                                   | After        |
| -------------------------------------------------------------- | -------------------------------------------------------- | ------------ |
| On iOS a package looked for its extension at every start       | 1.06 s from the first line of JavaScript to the balances | 0.25 s       |
| All rows were grouped by day again whenever 200 more were read | 127 ms near the end of 10,200 rows                       | 7 ms         |
| Older rows were asked for when one screen was left             | A quick scroll stood at the end 6 times, 1.0 s in all    | Once, 0.08 s |

## How it was measured

A copy of the app has a probe in it. In every frame it looks for the tallest strip of the list that has no text. Between two rows that is 24 points, around a day 78. More than 90 is a **gap**. A frame that took more than 25 ms is **late**. A **stop** is a moment of more than 50 ms in which JavaScript could do nothing else.

- The bank was the mock with 10,200 transactions, all of them saved on the phone.
- On Android the list was moved by real touches, `adb shell input swipe`, up to the highest speed that Android allows. No tool here sends touches that quick to a simulator. There the probe moves the list, and its speed falls as `UIScrollView` lets it fall.
- The app was started again before each run, the two lists took turns, and a run waited until the Mac was quiet.
- Memory is what the system counts against the app after the scroll: `phys_footprint` on iOS, PSS on Android.

## FlashList or FlatList

`FlatList` had its standard settings. Sixteen quick flings through about 31 screens, five runs each. The number is the middle one, with the lowest and the highest.

|                  | iOS, FlashList  | iOS, FlatList    | Android, FlashList | Android, FlatList |
| ---------------- | --------------- | ---------------- | ------------------ | ----------------- |
| **Memory**       | 84 MB (78–87)   | 170 MB (161–173) | 129 MB (128–132)   | 251 MB (228–251)  |
| Gaps             | none            | none             | none               | none              |
| Late frames      | 0 of 518        | 1–2 of 516       | 0–3 of 373         | 0–2 of 369        |
| Stops            | none            | none             | 0–1, up to 66 ms   | 1–5, up to 100 ms |
| Opening the list | 115 ms (95–126) | 88 ms (51–102)   | 105 ms (79–149)    | 118 ms (95–153)   |

A longer and quicker scroll changed nothing: 163,000 points on iOS and 95,000 on Android, three runs each, had no gaps, 0 to 4 late frames in about a thousand, and the same difference in memory.

**So FlashList is used for the memory, and not for speed.** It draws new rows into the views of old ones and keeps 74 texts, where `FlatList` keeps 915. On iOS `FlatList` even opens a little sooner.

It asks for some care in return. It holds the first thing on screen in its place, so a new payment at the top went out of sight above it ([ADR 011](adr/011-one-list-without-holes.md)). And it takes heights for equal that are one pixel apart. A row with a line above it was that pixel taller than the first row of a day, so rows overlapped, and the row above covered some of the lines: 10 of them in 28 pictures of the list, on iOS and on Android. Now the line lies on the row and takes no room, and none is missing.

The first comparison said something else: `FlatList` came to its end 2 to 5 times on the long way. That was not the list. The app asked for older rows too late, and grouping them took longer each time. With both repaired the difference was gone, so everything was measured again.

## All 10,200 rows

From the newest row to the last one, without a break. Each new part of 200 rows is read from SQLite and grouped by day while the list moves.

|                        | iOS, before              | iOS        | Android           |
| ---------------------- | ------------------------ | ---------- | ----------------- |
| Grouping, first part   | 3.7 ms                   | 3.8 ms     | 0.4 ms            |
| Grouping, near the end | 127 ms                   | 6.9 ms     | 0.9 ms            |
| Stops                  | 36, from 52 up to 150 ms | none       | 10, up to 112 ms  |
| Frames with a gap      | counted in another way   | 0 of 5,381 | 2 of 5,894, 33 ms |
| Late frames            | 0–1                      | 0          | 12                |
| Memory at the end      | 105 MB                   | 96 MB      | 125 MB            |

Reading a part takes about 8 ms on iOS and 12 ms on Android, at the top and at the end. The stops on Android do not get longer on the way. What causes them was not looked into.

## Older rows from a slow bank

Nothing saved on the phone, and a bank that takes 300 ms for every answer. The same sixteen flings on iOS, three runs each.

| Older rows are asked for | The list stood at its end | Together       |
| ------------------------ | ------------------------- | -------------- |
| One screen before it     | 6 times in each run       | 1.0 s          |
| Two screens              | 4 to 5 times              | 0.4 to 0.7 s   |
| Three, as it is now      | Once                      | 0.07 to 0.08 s |

The price is three more requests on the same way, 12 instead of 9.

## The start of the app

Signed in, with everything saved. Five starts each, counted from the moment the system makes the process.

|                    | iOS, before | iOS    | Android |
| ------------------ | ----------- | ------ | ------- |
| JavaScript begins  | 2.2 s       | 2.4 s  | 0.26 s  |
| Balances on screen | 3.3 s       | 2.7 s  | 0.50 s  |
| Between the two    | 1.06 s      | 0.25 s | 0.26 s  |

`sample` showed where the second went: 2,189 of 2,402 samples of the JavaScript thread were inside one call. When `expo-sqlite` is imported it reads the path of an extension. Swift looks for it with `Bundle(identifier:)`, and for that iOS opens every framework that is loaded. This app has no extension, so [a patch](../patches/expo-sqlite@58.0.20.patch) makes it look only when somebody asks. A test fails without the patch.

Most of the 2.4 s before that is the system loading frameworks. A phone does that in another way than a simulator, so nothing was changed because of it.

## Repeat a measurement

The probe is [`measuring-build.patch`](measuring-build.patch). Apply it to a copy of this repository and never merge it, because it allows HTTP in a release build. Start the mock bank with `PORT=3111 npm run start:large`, build with `EXPO_PUBLIC_BANK_URL=http://localhost:3111`, sign in, and choose "Oldest first" in the filter once, so that all rows are loaded.

```bash
# iOS, with one simulator running
xcrun simctl terminate booted com.moneta.rn
xcrun simctl launch booted com.moneta.rn -probe "list=flash;go=4000" -probe_name first
sleep 15 # the app opens the list by itself
xcrun simctl spawn booted notifyutil -p moneta.fling
sleep 12
cat "$(xcrun simctl get_app_container booted com.moneta.rn data)/tmp/probe.txt"

# Android
adb shell setprop debug.moneta "'list=flash;go=4000'"
adb shell am force-stop com.moneta.rn
adb logcat -c
adb shell am start -n com.moneta.rn/.MainActivity
sleep 15
adb shell am broadcast -a moneta.fling --es name first
adb shell 'for i in $(seq 16); do input swipe 540 1900 540 500 60; sleep 0.1; done'
sleep 6
adb logcat -d -s GapProbe
```

`list=flat` draws the other list, and `near=1` asks for older rows one screen before the end. On iOS `-probe_speed`, `-probe_times` and `-probe_every` change the scroll.

## What was not measured

- A phone: heat, battery, and what a slow one does.
- 120 pictures a second. The simulator and the emulator draw 60.
- `FlatList` with settings of its own, for example `getItemLayout`.
- What the React Compiler adds. It is on in all of these builds.
