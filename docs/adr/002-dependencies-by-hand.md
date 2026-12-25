# 002: Dependencies are wired by hand, one typed context per feature

**Date:** 2026-12-25
**Status:** Proposed

## Context

Screens need use cases, use cases need storage, and tests need to replace the storage. A feature must not import another one (ADR 001), so something outside the features has to connect them. Today there is one feature, Settings, so this is decided on a small graph.

## Decision

- `src/bootstrap/create-app-dependencies.ts` is the only place that creates objects. It takes what the platform gives (`AppPorts`, today a key-value storage) and calls one factory per feature (`createSettings`).
- Each feature has one typed React context, defined inside the feature and exported through its `index.ts`. `AppProviders` fills them. A hook throws with the provider's name when it is missing.
- Where one feature's state changes something shared, bootstrap connects them: the appearance from Settings becomes the scheme of the theme.
- Tests call the same factories with fakes.

## Alternatives considered

- **A DI library (InversifyJS, tsyringe).** Rejected: it needs decorators or a registry of tokens, and a missing registration is found when the app runs. The graph fits in one file that the compiler checks.
- **Module-level singletons imported where needed.** Rejected: a test cannot swap them without mocking modules, and a signature no longer says what a screen depends on.
- **One context that holds everything.** Rejected: every feature would see every other one, which ADR 001 forbids.

## Consequences

- Easier: the whole object graph is read in one place, and a missing port is a type error.
- Harder: bootstrap grows with every feature, and providers nest one level per feature.
- The compiler does not catch a missing provider. That fails at run time, on the first render.
- Not resolved: the lifetime of objects that must outlive a screen (API client, database) is decided in modules 2 and 3. The route layout does not use `AppProviders` yet, because the real storage adapter is not installed.

## Compared with the iOS app

Same answer as [ADR 002 there](https://github.com/Mahmod-mourad/Moneta-iOS/blob/main/docs/adr/002-dependency-injection.md): one composition root and no library. There a feature is a facade that takes its dependencies in an initializer and a missing value does not compile. Here React context carries it to the screens, so a forgotten provider is found only when the screen renders.

## Interview answer (60 seconds)

"One file creates everything and each feature gets what it needs through a factory. Screens reach their feature through a typed context. I did not add a DI library, because for a graph this small it hides the wiring and moves mistakes from compile time to run time. The weak point is that a missing provider fails only at run time, so the hook throws an error that names it."
