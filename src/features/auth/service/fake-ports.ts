import type { OwnerAnswer } from '../domain/app-lock';
import type { Profile } from '../domain/session-state';
import type { AuthRepository } from './auth-repository';
import type { LockRepository, OwnerGuard } from './lock-ports';

export const demo: Profile = { id: 'u1', email: 'demo@moneta.test', displayName: 'Demo' };

/** A bank with one person in it. An error set for a method is thrown by it. */
export function createFakeAuth({ isSaved = false } = {}) {
  const fake = {
    isSaved,
    /** What the phone remembers. */
    remembered: null as Profile | null,
    told: 0,
    asked: [] as string[],
    errors: {} as Partial<Record<keyof AuthRepository | 'tellServer', Error>>,
    /** Every answer waits for it. */
    before: Promise.resolve() as Promise<unknown>,
  };
  const answer = async <T>(name: keyof AuthRepository | 'tellServer', give: () => T) => {
    fake.asked.push(name);
    await fake.before;
    const error = fake.errors[name];
    if (error) throw error;
    return give();
  };
  const repository: AuthRepository = {
    hasSession: () => answer('hasSession', () => fake.isSaved),
    signIn: () => answer('signIn', () => ((fake.isSaved = true), demo)),
    savedProfile: () => answer('savedProfile', () => fake.remembered),
    loadProfile: () => answer('loadProfile', () => demo),
    endSession: () =>
      answer('endSession', () => {
        fake.isSaved = false;
        return () => answer('tellServer', () => void (fake.told += 1));
      }),
  };
  return Object.assign(fake, { repository });
}

/** A phone whose owner gives the set answer. */
export function createFakePhone({ isOn = true } = {}) {
  const fake = {
    isOn,
    isBroken: false,
    hasScreenLock: true,
    answer: 'confirmed' as OwnerAnswer,
    reasons: [] as string[],
    before: Promise.resolve() as Promise<unknown>,
    time: 0,
  };
  const orBreak = () => {
    if (fake.isBroken) throw new Error('storage is broken');
  };
  const repository: LockRepository = {
    isOn: () => (orBreak(), fake.isOn),
    setOn: (next) => {
      orBreak();
      fake.isOn = next;
    },
  };
  const guard: OwnerGuard = {
    hasScreenLock: () => fake.hasScreenLock,
    ask: async (reason) => {
      fake.reasons.push(reason);
      await fake.before;
      return fake.answer;
    },
  };
  return Object.assign(fake, { repository, guard, now: () => fake.time });
}
