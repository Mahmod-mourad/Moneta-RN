import { describeError, type ErrorKind, type ErrorReport } from '../domain/error-report';

/** Where the reports are kept. It answers at once: after a crash there is no later. */
export interface SavedReports {
  load(): readonly ErrorReport[];
  save(reports: readonly ErrorReport[]): void;
}

export interface ReportSources {
  readonly saved: SavedReports;
  readonly now: () => Date;
  readonly about: Pick<ErrorReport, 'app' | 'system'>;
  readonly lastRequestId: () => string | null;
}

const MOST_REPORTS = 20;

/**
 * Remembers what went wrong, on this phone only. The reports are about the app and not about a
 * person, so they stay when somebody logs out.
 */
export class ErrorReports {
  #reports: readonly ErrorReport[];
  /** The same error can arrive twice, from the screen and from the platform. */
  #last: unknown;
  readonly #listeners = new Set<() => void>();
  readonly #sources: ReportSources;

  constructor(sources: ReportSources) {
    this.#sources = sources;
    this.#reports = attempt(() => sources.saved.load()) ?? [];
  }

  readonly getState = (): readonly ErrorReport[] => this.#reports;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Never throws: it runs while something else is already going wrong. */
  readonly record = (kind: ErrorKind, error: unknown): void => {
    if (typeof error === 'object' && error !== null && error === this.#last) return;
    this.#last = error;
    attempt(() => {
      const { now, about, lastRequestId } = this.#sources;
      const at = now().toISOString();
      const report = { at, kind, ...describeError(error), requestId: lastRequestId(), ...about };
      this.#change([report, ...this.#reports].slice(0, MOST_REPORTS));
    });
  };

  readonly clear = (): void => {
    this.#change([]);
  };

  #change(reports: readonly ErrorReport[]): void {
    this.#reports = reports;
    attempt(() => {
      this.#sources.saved.save(reports);
    });
    this.#listeners.forEach((listener) => {
      listener();
    });
  }
}

/** A report that cannot be kept is lost. Failing because of it would hide the first problem. */
function attempt<T>(work: () => T): T | undefined {
  try {
    return work();
  } catch {
    return undefined;
  }
}
