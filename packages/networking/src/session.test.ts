import { ApiError } from './errors';
import { Session, type SessionEvent, type TokenPair } from './session';
import { createFakeStorage, failureFrom, pair, settle } from './test-kit';

const old = pair('old');
const fresh = pair('fresh');

/** A session whose renewal is answered by hand. */
function createRig(saved: TokenPair | null = old) {
  const fake = createFakeStorage(saved);
  const events: SessionEvent[] = [];
  const asked: string[] = [];
  const answers: PromiseWithResolvers<TokenPair>[] = [];
  const session = new Session(
    fake.storage,
    (refreshToken) => {
      asked.push(refreshToken);
      const answer = Promise.withResolvers<TokenPair>();
      answers.push(answer);
      return answer.promise;
    },
    (event) => events.push(event),
  );
  return { fake, events, asked, answers, session };
}

const refusal = () => new ApiError({ kind: 'unauthorized' });

describe('reading what was saved', () => {
  it('has no session when nothing is saved', async () => {
    const { session } = createRig(null);
    expect(await session.isActive()).toBe(false);
    expect(await session.refreshToken()).toBeNull();
    expect(await failureFrom(session.current())).toEqual({ kind: 'sessionExpired' });
  });

  it('reads storage once, also when many ask at the same time', async () => {
    const { session, fake } = createRig();
    expect(await Promise.all([session.isActive(), session.isActive()])).toEqual([true, true]);
    expect(session.tokenIn(await session.current())).toBe('access-old');
    expect(fake.loads).toBe(1);
  });

  it('reports a failure without its details, and tries again next time', async () => {
    const { session, fake } = createRig();
    fake.failing.add('load');
    expect(await failureFrom(session.isActive())).toEqual({ kind: 'storage' });
    fake.failing.clear();
    expect(await session.isActive()).toBe(true);
  });

  it('does not bring back an old pair over a new sign-in', async () => {
    const { session, fake } = createRig();
    const reading = Promise.withResolvers<undefined>();
    fake.before.set('load', reading.promise);
    const active = session.isActive();
    const started = session.start(fresh);
    reading.resolve(undefined);
    await Promise.all([active, started]);
    expect(await session.refreshToken()).toBe('refresh-fresh');
  });
});

describe('starting and ending', () => {
  it('saves the pair and uses it', async () => {
    const { session, fake } = createRig(null);
    await session.start(fresh);
    expect(fake.saved).toEqual(fresh);
    expect(session.tokenIn(await session.current())).toBe('access-fresh');
  });

  it('changes nothing when the pair cannot be saved', async () => {
    const { session, fake } = createRig(null);
    fake.failing.add('save');
    expect(await failureFrom(session.start(fresh))).toEqual({ kind: 'storage' });
    expect(await session.isActive()).toBe(false);
  });

  it('ends without saying that the session expired', async () => {
    const { session, fake, events } = createRig();
    await session.end();
    expect(fake.saved).toBeNull();
    expect(await session.isActive()).toBe(false);
    expect(events).toEqual([]);
  });

  it('goes on when storage keeps the pair, so that ending it can be tried again', async () => {
    const { session, fake } = createRig();
    fake.failing.add('clear');
    expect(await failureFrom(session.end())).toEqual({ kind: 'storage' });
    expect(await session.isActive()).toBe(true);
    fake.failing.delete('clear');
    await session.end();
    expect(await session.isActive()).toBe(false);
  });

  it('stays ended when the sign-out comes while the sign-in is being saved', async () => {
    const { session, fake } = createRig(null);
    const saving = Promise.withResolvers<undefined>();
    fake.before.set('save', saving.promise);
    const both = Promise.all([session.start(fresh), session.end()]);
    saving.resolve(undefined);
    await both;
    expect(await session.isActive()).toBe(false);
    expect(fake.saved).toBeNull();
  });
});

describe('renewing', () => {
  const refused = { token: old.accessToken, session: 0 };

  it('shares one renewal between ten requests, and saves the pair', async () => {
    const { session, fake, asked, answers } = createRig();
    await session.current();
    const waiting = Array.from({ length: 10 }, () => session.tokenAfter(refused));
    answers[0]?.resolve(fresh);
    expect(new Set(await Promise.all(waiting))).toEqual(new Set(['access-fresh']));
    expect(asked).toEqual(['refresh-old']);
    expect(fake.saved).toEqual(fresh);
  });

  it('does not renew for a request that comes back after it was done', async () => {
    const { session, asked, answers } = createRig();
    await session.current();
    const first = session.tokenAfter(refused);
    answers[0]?.resolve(fresh);
    await first;
    expect(await session.tokenAfter(refused)).toBe('access-fresh');
    expect(asked).toHaveLength(1);
  });

  it('saves the new pair before anyone uses it', async () => {
    const { session, fake, answers } = createRig();
    await session.current();
    const saving = Promise.withResolvers<undefined>();
    fake.before.set('save', saving.promise);
    let used = false;
    const token = session.tokenAfter(refused).then(() => (used = true));
    answers[0]?.resolve(fresh);
    await settle();
    expect(used).toBe(false);
    expect(session.tokenIn(0)).toBe('access-old');
    saving.resolve(undefined);
    await token;
    expect(fake.saved).toEqual(fresh);
  });

  it('goes on in memory when the new pair cannot be saved, and says so', async () => {
    const { session, fake, events, answers } = createRig();
    await session.current();
    fake.failing.add('save');
    const token = session.tokenAfter(refused);
    answers[0]?.resolve(fresh);
    expect(await token).toBe('access-fresh');
    expect(events).toEqual(['notSaved']);
  });

  it.each([
    { kind: 'unauthorized' },
    { kind: 'forbidden', code: null },
    { kind: 'validation', status: 400, code: 'invalid_grant' },
  ] as const)('ends the session when the server says no: $kind', async (failure) => {
    const { session, fake, events, answers } = createRig();
    await session.current();
    const waiting = [session.tokenAfter(refused), session.tokenAfter(refused)].map(failureFrom);
    answers[0]?.reject(new ApiError(failure));
    expect(await Promise.all(waiting)).toEqual([
      { kind: 'sessionExpired' },
      { kind: 'sessionExpired' },
    ]);
    expect(events).toEqual(['expired']);
    expect(fake.saved).toBeNull();
    expect(await session.isActive()).toBe(false);
  });

  it.each([
    { kind: 'offline' },
    { kind: 'timeout' },
    { kind: 'server', status: 503 },
    { kind: 'rateLimited', retryAfterMs: null },
  ] as const)('keeps the session after $kind, and can renew later', async (failure) => {
    const { session, events, answers } = createRig();
    await session.current();
    const first = failureFrom(session.tokenAfter(refused));
    answers[0]?.reject(new ApiError(failure));
    expect(await first).toEqual(failure);
    const second = session.tokenAfter(refused);
    answers[1]?.resolve(fresh);
    expect(await second).toBe('access-fresh');
    expect(events).toEqual([]);
  });

  it('leaves no session when the person signs out meanwhile', async () => {
    const { session, fake, events, answers } = createRig();
    await session.current();
    const waiting = failureFrom(session.tokenAfter(refused));
    await session.end();
    answers[0]?.resolve(fresh);
    expect(await waiting).toEqual({ kind: 'sessionExpired' });
    expect(fake.saved).toBeNull();
    expect(events).toEqual([]);
  });

  it.each(['resolve', 'reject'] as const)(
    'does not touch the session of the next person when the old answer comes (%s)',
    async (outcome) => {
      const { session, fake, events, answers } = createRig();
      await session.current();
      const waiting = failureFrom(session.tokenAfter(refused));
      const next = pair('next');
      await session.start(next);
      if (outcome === 'resolve') answers[0]?.resolve(fresh);
      else answers[0]?.reject(refusal());
      expect(await waiting).toEqual({ kind: 'sessionExpired' });
      expect(fake.saved).toEqual(next);
      expect(session.tokenIn(await session.current())).toBe('access-next');
      expect(events).toEqual([]);
    },
  );

  it('starts its own renewal for the next person', async () => {
    const { session, asked, answers } = createRig();
    await session.current();
    const before = failureFrom(session.tokenAfter(refused));
    await session.start(pair('next'));
    const after = session.tokenAfter({ token: 'access-next', session: await session.current() });
    answers[1]?.resolve(fresh);
    expect(await after).toBe('access-fresh');
    answers[0]?.resolve(pair('late'));
    expect(await before).toEqual({ kind: 'sessionExpired' });
    expect(asked).toEqual(['refresh-old', 'refresh-next']);
    expect(await session.refreshToken()).toBe('refresh-fresh');
  });
});

describe('expire', () => {
  it('ends the session for the current token only', async () => {
    const { session, events } = createRig();
    await session.current();
    await session.expire({ token: 'access-older', session: 0 });
    await session.expire({ token: 'access-old', session: 7 });
    expect(await session.isActive()).toBe(true);
    await session.expire({ token: 'access-old', session: 0 });
    expect(await session.isActive()).toBe(false);
    expect(events).toEqual(['expired']);
  });

  it('says both things when the pair cannot be removed', async () => {
    const { session, fake, events } = createRig();
    await session.current();
    fake.failing.add('clear');
    await session.expire({ token: 'access-old', session: 0 });
    expect(events).toEqual(['notSaved', 'expired']);
  });
});
