# 005: The look of the design system is checked on gallery screenshots, by a person

**Date:** 2026-12-25
**Status:** Accepted. The flow runs on both platforms.

## Context

Every screen uses the design system, so one changed token changes all of them, on two platforms. The component tests run in Jest, which has no layout engine and no platform drawing: they check roles, labels, states, events and token values, and cannot show that a card looks wrong or that an Arabic screen lost its direction. Platform colors have no value there at all.

## Decision

- A development-only gallery screen shows every component. A script checks that it is not in a production bundle (`pnpm bundle:gallery`).
- A Maestro flow (`.maestro/pictures.yaml`) takes screenshots of it and of the four tabs. Another one (`.maestro/landscape.yaml`) turns the phone, and is also run with the largest text size of the system. A change to `src/design-system` is reviewed with those pictures on both platforms, in light and dark, in English and Arabic.
- Tests and lint keep what they can hold: behaviour, touch target sizes, contrast of the fallback colors, and Start/End instead of left and right in styles.

## Alternatives considered

- **Jest snapshot tests.** Rejected: they record the tree of props, not the picture. They change on harmless edits and stay the same when the platform draws something differently.
- **Pixel comparison of screenshots in CI.** Rejected for now: it needs a macOS runner and an Android emulator, pinned system images and stored reference pictures, and pictures move with every OS update. That is a lot of upkeep for about a dozen components with no production users.

## Consequences

- Easier: cheap to keep, and it looks at the real drawing on the real platform.
- The honest cost: nothing fails on its own. A visual break gets through if nobody takes the pictures or nobody looks closely. A one-digit or two-point change is easy to miss by eye.
- Two platforms, two appearances and two languages are eight sets of pictures. One run takes the four sets of a platform, so somebody has to look at 80 pictures.
- The edge of a text field that has no error is fainter than 3:1 against the screen. The visible label above it says where the field is. An error makes the edge thicker and red, and says so in words.
- Revisit when a visual break reaches `main`, or when the components stop changing and reference pictures would stay valid for long.

## Compared with the iOS app

A weaker answer than [ADR 017 there](https://github.com/Mahmod-mourad/Moneta-iOS/blob/main/docs/adr/017-component-snapshots-with-imagerenderer.md). The Swift app draws each component with `ImageRenderer` inside a unit test and fails when more than 0.02% of the pixels change. Jest has no such renderer for React Native, and a comparison here needs running devices for two platforms.

## Interview answer (60 seconds)

"Unit tests here cannot see pixels. I keep a gallery screen and take screenshots of it on both platforms, and a person reviews them when the design system changes. I did not add pixel comparison yet, because of what it costs to keep on two platforms. The weak point is that it depends on someone looking, and on iOS native I had the automatic version."
