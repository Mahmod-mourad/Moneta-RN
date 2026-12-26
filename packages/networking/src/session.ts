import { ApiError } from './errors';

/** The two tokens of a signed-in session. They mean nothing to the app, so it never reads them. */
export interface TokenPair {
  /** Goes with every request that needs a session. Short lived. */
  readonly accessToken: string;
  /** Buys a new pair, once. */
  readonly refreshToken: string;
}

/** Where the pair is kept between launches. The app gives one that uses the Keychain. */
export interface TokenStorage {
  /** The saved pair, or `null` when nothing is saved. */
  readonly load: () => Promise<TokenPair | null>;
  readonly save: (pair: TokenPair) => Promise<void>;
  readonly clear: () => Promise<void>;
}

/** Something the app should react to. */
export type SessionEvent =
  /** The server refused to renew the session. The person has to sign in again. */
  | 'expired'
  /** The tokens changed, but storage did not take the change. */
  | 'notSaved';

/** An access token that the server answered with a 401, and the session it was sent in. */
export interface RefusedToken {
  readonly token: string;
  readonly session: number;
}

interface Renewal {
  readonly session: number;
  readonly token: Promise<string>;
}

const sessionExpired = () => new ApiError({ kind: 'sessionExpired' });

/** The server said no, as opposed to the network failing. Only a "no" ends the session. */
function isRefusal(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return ['unauthorized', 'forbidden', 'validation'].includes(error.failure.kind);
}

/** What storage says can hold details of the phone. The app only needs to know that it failed. */
async function stored<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch {
    throw new ApiError({ kind: 'storage' });
  }
}

/**
 * Owns the tokens, and renews them once however many requests ask for it at the same time.
 *
 * Every change is made in its own turn: a sign-out that comes while a new pair is being saved
 * waits for it, so two changes never mix. After a write that failed, memory and storage can still
 * differ until the next launch.
 */
export class Session {
  private tokens: TokenPair | null = null;
  private isLoaded = false;
  /** Goes up when the session starts or ends, so that a late answer can tell it is another one. */
  private number = 0;
  private renewal: Renewal | null = null;
  private lastTurn: Promise<unknown> = Promise.resolve();

  /** `renew` buys a new pair with a refresh token. */
  constructor(
    private readonly storage: TokenStorage,
    private readonly renew: (refreshToken: string) => Promise<TokenPair>,
    private readonly onEvent: (event: SessionEvent) => void,
  ) {}

  /** Starts a session after signing in. Nothing changes when the pair cannot be saved. */
  start(pair: TokenPair): Promise<void> {
    return this.inTurn(async () => {
      await stored(() => this.storage.save(pair));
      this.replace(pair);
    });
  }

  /** Ends the session on purpose. When the pair cannot be removed, nothing changes and this rejects. */
  end(): Promise<void> {
    return this.inTurn(async () => {
      await stored(() => this.storage.clear());
      this.replace(null);
    });
  }

  async isActive(): Promise<boolean> {
    await this.load();
    return this.tokens !== null;
  }

  /** For telling the server that the person signed out. */
  async refreshToken(): Promise<string | null> {
    await this.load();
    return this.tokens?.refreshToken ?? null;
  }

  /** The session that a new request belongs to. */
  async current(): Promise<number> {
    await this.load();
    this.pairIn(this.number);
    return this.number;
  }

  /**
   * The token to send now. A request keeps the session it was made in: when that one is over, it
   * must not go out in the name of the next person.
   */
  tokenIn(session: number): string {
    return this.pairIn(session).accessToken;
  }

  /** A token to use in place of one that the server refused. */
  async tokenAfter(refused: RefusedToken): Promise<string> {
    const { accessToken, refreshToken } = this.pairIn(refused.session);
    // Another request renewed it while this one was on its way.
    if (accessToken !== refused.token) return accessToken;
    const running = this.renewal?.session === refused.session ? this.renewal : null;
    return (running ?? this.startRenewal(refused, refreshToken)).token;
  }

  /** The server will not accept this session any more. */
  expire(refused: RefusedToken): Promise<void> {
    return this.inTurn(async () => {
      const isCurrent =
        this.number === refused.session && this.tokens?.accessToken === refused.token;
      if (!isCurrent) return;
      this.replace(null);
      await this.orReport(() => this.storage.clear());
      this.onEvent('expired');
    });
  }

  private pairIn(session: number): TokenPair {
    if (this.tokens === null || this.number !== session) throw sessionExpired();
    return this.tokens;
  }

  private startRenewal(refused: RefusedToken, refreshToken: string): Renewal {
    const renewal = { session: refused.session, token: this.renewed(refused, refreshToken) };
    this.renewal = renewal;
    const forget = () => {
      if (this.renewal === renewal) this.renewal = null;
    };
    renewal.token.then(forget, forget);
    return renewal;
  }

  private async renewed(refused: RefusedToken, refreshToken: string): Promise<string> {
    try {
      const pair = await this.renew(refreshToken);
      return await this.inTurn(() => this.take(pair, refused.session));
    } catch (error) {
      if (!isRefusal(error)) throw error;
      await this.expire(refused);
      throw sessionExpired();
    }
  }

  private async take(pair: TokenPair, session: number): Promise<string> {
    // Signed out, or somebody else signed in, while the server was busy.
    if (this.number !== session) throw sessionExpired();
    // Saved before it is used: the server takes the old refresh token only once, so an app that
    // is closed right now must find the new one.
    await this.orReport(() => this.storage.save(pair));
    this.tokens = pair;
    return pair.accessToken;
  }

  /** The session goes on in memory when storage fails, and the app hears about it. */
  private async orReport(change: () => Promise<void>): Promise<void> {
    try {
      await change();
    } catch {
      this.onEvent('notSaved');
    }
  }

  private replace(tokens: TokenPair | null): void {
    this.tokens = tokens;
    this.isLoaded = true;
    this.number += 1;
  }

  /** Reads storage once. After a failure the next caller tries again. */
  private async load(): Promise<void> {
    if (this.isLoaded) return;
    await this.inTurn(async () => {
      if (this.isLoaded) return;
      this.tokens = await stored(() => this.storage.load());
      this.isLoaded = true;
    });
  }

  /** Runs one change at a time. A change must not ask for a turn: it would wait for itself. */
  private inTurn<T>(change: () => Promise<T>): Promise<T> {
    const turn = this.lastTurn.then(change);
    this.lastTurn = turn.catch(() => undefined);
    return turn;
  }
}
