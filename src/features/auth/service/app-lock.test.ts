import type { OwnerAnswer } from '../domain/app-lock';
import { AppLock } from './app-lock';
import { createFakePhone } from './fake-ports';

const start = (options?: { isOn?: boolean }) => {
  const phone = createFakePhone(options);
  const lock = new AppLock(phone.repository, phone.guard, phone.now);
  const away = async (ms: number) => {
    lock.left();
    phone.time += ms;
    await lock.cameBack();
  };
  return { phone, lock, away };
};
/** Unlocked, with the lock on. */
const open = async () => {
  const rig = start();
  await rig.lock.unlock('Unlock');
  return rig;
};

describe('at launch', () => {
  it('is locked from the first frame when the lock is on, or cannot be read', () => {
    expect(start({ isOn: true }).lock.getState().isLocked).toBe(true);
    expect(start({ isOn: false }).lock.getState().isLocked).toBe(false);
    const phone = createFakePhone({ isOn: false });
    phone.isBroken = true;
    const lock = new AppLock(phone.repository, phone.guard, phone.now);
    expect([lock.isOn(), lock.getState().isLocked]).toEqual([null, true]);
  });

  it('is open on a phone without a screen lock, because nobody could unlock it', () => {
    const phone = createFakePhone({ isOn: true });
    phone.hasScreenLock = false;
    const lock = new AppLock(phone.repository, phone.guard, phone.now);
    expect(lock.getState().isLocked).toBe(false);
  });
});

it('says that somebody looks at the app only while it is unlocked and in front', async () => {
  const { phone, lock } = start({ isOn: true });
  const seen = [lock.isAppOpen()];
  await lock.unlock('Unlock');
  seen.push(lock.isAppOpen());
  lock.left();
  seen.push(lock.isAppOpen());
  phone.time += 1000;
  await lock.cameBack();
  seen.push(lock.isAppOpen());
  expect(seen).toEqual([false, true, false, true]);
});

describe('coming back', () => {
  it('locks after 30 seconds away and not before', async () => {
    const { lock, away } = await open();
    await away(29_999);
    expect(lock.getState().isLocked).toBe(false);
    await away(30_000);
    expect(lock.getState().isLocked).toBe(true);
  });

  it('counts from the first time the app was left', async () => {
    const { phone, lock } = await open();
    lock.left();
    phone.time = 20_000;
    lock.left();
    phone.time = 31_000;
    await lock.cameBack();
    expect(lock.getState().isLocked).toBe(true);
  });

  it('is locked at once, before anything is drawn', async () => {
    const { phone, lock } = await open();
    lock.left();
    phone.time = 60_000;
    void lock.cameBack();
    expect(lock.getState().isLocked).toBe(true);
  });

  it('stays open when the screen lock of the phone was taken away meanwhile', async () => {
    const { phone, lock, away } = await open();
    phone.hasScreenLock = false;
    await away(60_000);
    expect(lock.getState().isLocked).toBe(false);
  });

  it('stays open when the lock is off, and when the app was never left', async () => {
    const { lock, away } = start({ isOn: false });
    await away(99_000);
    await lock.cameBack();
    expect(lock.getState().isLocked).toBe(false);
  });

  it('does not disturb a prompt that is open', async () => {
    const { phone, lock, away } = start();
    const answering = Promise.withResolvers<undefined>();
    phone.before = answering.promise;
    const unlocking = lock.unlock('Unlock');
    // On Android the screen lock is a screen of its own, so the app is in the background.
    await away(40_000);
    expect(lock.getState().isAsking).toBe(true);
    answering.resolve(undefined);
    await unlocking;
    expect(lock.getState().isLocked).toBe(false);
  });
});

describe('a prompt that is wanted while the app is away', () => {
  it('waits until the app is back, however long that takes', async () => {
    const { phone, lock } = start();
    lock.left();
    await lock.unlock('Unlock');
    // Android would show nothing now and never answer, and the lock could not be opened again.
    expect(phone.reasons).toEqual([]);
    expect(lock.getState()).toEqual({ isLocked: true, isAsking: false, problem: null });
    phone.time += 5_000;
    await lock.cameBack();
    expect(phone.reasons).toEqual(['Unlock']);
    expect(lock.getState().isLocked).toBe(false);
  });

  it('is forgotten when the person was signed out meanwhile', async () => {
    const { phone, lock } = start();
    lock.left();
    await lock.unlock('Unlock');
    lock.release();
    lock.left();
    await lock.cameBack();
    expect(phone.reasons).toEqual([]);
  });

  it('is not opened by coming back when nobody asked for one', async () => {
    const { phone, lock, away } = start();
    await away(5_000);
    expect(phone.reasons).toEqual([]);
    expect(lock.getState().isLocked).toBe(true);
  });
});

describe('unlocking', () => {
  it('is not undone by the time that a slow PIN took', async () => {
    const { phone, lock } = start();
    const answering = Promise.withResolvers<undefined>();
    phone.before = answering.promise;
    const unlocking = lock.unlock('Unlock');
    // Android 10 and older: the PIN is another screen, and its answer comes before the return.
    lock.left();
    phone.time += 45_000;
    answering.resolve(undefined);
    await unlocking;
    await lock.cameBack();
    expect(lock.getState().isLocked).toBe(false);
  });

  it('starts the time away again when the person left while the phone still said yes', async () => {
    const { phone, lock } = start();
    const answering = Promise.withResolvers<undefined>();
    phone.before = answering.promise;
    const unlocking = lock.unlock('Unlock');
    lock.left();
    answering.resolve(undefined);
    await unlocking;
    phone.time += 60_000;
    await lock.cameBack();
    expect(lock.getState().isLocked).toBe(true);
  });

  it.each<[OwnerAnswer, object]>([
    ['confirmed', { isLocked: false, problem: null }],
    ['noScreenLock', { isLocked: false, problem: null }],
    ['cancelled', { isLocked: true, problem: null }],
    ['failed', { isLocked: true, problem: 'failed' }],
    ['unavailable', { isLocked: true, problem: 'unavailable' }],
  ])('%s', async (answer, state) => {
    const { phone, lock } = start();
    phone.answer = answer;
    await lock.unlock('Unlock');
    expect(lock.getState()).toEqual({ ...state, isAsking: false });
    expect(phone.reasons).toEqual(['Unlock']);
  });

  it('stays locked when the phone breaks', async () => {
    const { phone, lock } = start();
    phone.guard.ask = () => Promise.reject(new Error('no activity'));
    await lock.unlock('Unlock');
    expect(lock.getState()).toEqual({ isLocked: true, isAsking: false, problem: 'unavailable' });
  });

  it('opens one prompt at a time', async () => {
    const { phone, lock } = start();
    await Promise.all([lock.unlock('Unlock'), lock.unlock('Unlock')]);
    await lock.unlock('Unlock');
    expect(phone.reasons).toHaveLength(1);
  });

  it('does not lock again when the person logged out while the prompt was open', async () => {
    const { phone, lock } = start();
    phone.answer = 'failed';
    const unlocking = lock.unlock('Unlock');
    lock.release();
    await unlocking;
    expect(lock.getState()).toEqual({ isLocked: false, isAsking: false, problem: null });
  });
});

describe('the switch in Settings', () => {
  it('turns on only after the owner was there', async () => {
    const { phone, lock } = start({ isOn: false });
    phone.answer = 'cancelled';
    expect(await lock.turnOn('Turn on')).toBe('cancelled');
    expect(lock.isOn()).toBe(false);
    phone.answer = 'confirmed';
    expect(await lock.turnOn('Turn on')).toBe('confirmed');
    expect([lock.isOn(), lock.getState().isLocked]).toEqual([true, false]);
  });

  it('says so when the choice was not saved', async () => {
    const { phone, lock } = await open();
    phone.isBroken = true;
    expect(await lock.turnOn('Turn on')).toBe('notSaved');
    expect(await lock.turnOff('Turn off')).toBe('notSaved');
    phone.isBroken = false;
    expect(lock.isOn()).toBe(true);
  });

  it.each<[OwnerAnswer, boolean]>([
    ['confirmed', false],
    ['noScreenLock', false],
    ['cancelled', true],
    ['failed', true],
    ['unavailable', true],
  ])('is turned off only by the owner: %s', async (answer, isOnAfter) => {
    const { phone, lock } = await open();
    phone.answer = answer;
    expect(await lock.turnOff('Turn off')).toBe(answer);
    expect(phone.reasons.at(-1)).toBe('Turn off');
    expect(lock.isOn()).toBe(isOnAfter);
  });
});
