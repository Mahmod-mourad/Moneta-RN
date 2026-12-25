# 001: Features first, with borders that a script checks

**Date:** 2026-12-25
**Status:** Accepted

## Context

The app will grow to about ten features (sign-in, accounts, transactions, transfers and more). The Swift version of Moneta keeps them apart as Swift packages, so the compiler stops a wrong import. TypeScript has no such border inside one project: any file can import any other one.

## Decision

Each feature is a folder in `src/features/` with `presentation`, `service`, `domain` and `data`, and one public `index.ts`. Calls go one way. `domain` imports nothing but itself and `src/core`. A feature never imports another feature: `src/bootstrap` connects them. `src/app` holds only routes.

dependency-cruiser checks the imports. ESLint checks what is about code and not about imports: file and function size, money typed as `number`, `fetch` outside the client, left and right in styles. `pnpm check:selftest` breaks each of these rules on purpose, one case for each part of a pattern, and fails if a check stays silent. The rules that come with the presets of typescript-eslint and React are not probed.

## Alternatives considered

- **One workspace package per feature.** Closest to the Swift app. Rejected for now: every package needs its own configuration, and Metro, Jest and TypeScript must all agree on it, while the checks above already stop the same mistakes. The networking client will be a package, because it must stand alone.
- **Folders by kind (`screens`, `hooks`, `services`).** Rejected: one change touches every folder, and nothing says what a feature may use.
- **Rules in a document only.** Rejected: they hold until the first busy week.

## Consequences

- Easier: a feature can be read, tested and removed alone.
- A small feature pays the full price. Settings is two groups of choices and has all four folders. It was kept that way on purpose, because it was the first feature and the others follow its shape. Its two use cases, `change-language` and `change-appearance`, are nearly the same. They stay apart until a third one shows what they have in common.
- Harder: a wrong import is found when the check runs, not while typing. Connecting features takes a few lines in `src/bootstrap`.
- Not resolved: the script sees imports, not meaning. A business rule inside a screen passes it and needs a review.

## Compared with the iOS app

Same shape as [ADR 001 there](https://github.com/Mahmod-mourad/Moneta-iOS/blob/main/docs/adr/001-feature-first-modularization.md). There the compiler enforces the borders between packages and a script the layers inside them. Here a script does both.

## Interview answer (60 seconds)

"I group code by feature, and each feature has the same layers with one way in. In Swift I used packages, so the compiler guarded the borders. In TypeScript I use dependency-cruiser in the build, and a self-test breaks each of our rules to prove that the check works. A mistake shows up a little later than in Swift. I accepted that, because a package per feature costs more configuration than it saves in an app of this size."
