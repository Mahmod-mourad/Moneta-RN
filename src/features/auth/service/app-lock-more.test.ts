import { AppLock } from './app-lock';
import { createFakePhone } from './fake-ports';

/** Unlocked, with the lock on. */
async function open() {
  const phone = createFakePhone();
  const lock = new AppLock(phone.repository, phone.guard, phone.now);
  await lock.unlock('Unlock');
  const away = async (ms: number) => {
    lock.left();
    phone.time += ms;
    await lock.cameBack();
  };
  return { phone, lock, away };
}

it('locks when the phone breaks while it is asked for its screen lock', async () => {
  const { phone, lock, away } = await open();
  phone.guard.hasScreenLock = () => {
    throw new Error('no activity');
  };
  await away(31_000);
  expect([lock.hasScreenLock(), lock.getState().isLocked]).toEqual([null, true]);
});

it('does not add up short trips', async () => {
  const { phone, lock, away } = await open();
  await away(5_000);
  phone.time += 40_000;
  await away(5_000);
  expect(lock.getState().isLocked).toBe(false);
});

it('does not count time from before somebody signed in', async () => {
  const { phone, lock, away } = await open();
  lock.left();
  lock.release();
  phone.time += 60_000;
  await away(5_000);
  expect(lock.getState().isLocked).toBe(false);
});

it('keeps no prompt for the next person', async () => {
  const phone = createFakePhone();
  const lock = new AppLock(phone.repository, phone.guard, phone.now);
  lock.left();
  await lock.unlock('Unlock');
  lock.release();
  // Somebody else is signed in now, and the app has locked itself. Coming back asks for nothing.
  lock.left();
  phone.time += 60_000;
  await lock.cameBack();
  lock.left();
  await lock.cameBack();
  expect(lock.getState().isLocked).toBe(true);
  expect(phone.reasons).toEqual([]);
});
