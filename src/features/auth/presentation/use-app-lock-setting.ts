import { useEffect, useState } from 'react';

import type { OwnerCheck } from '../domain/app-lock';
import { useAuth } from './auth-context';

type Problem = 'notConfirmed' | 'notSaved';

/** The switch "lock the app". It moves only after the phone confirmed its owner. */
export function useAppLockSetting(reason: string) {
  const { lock, guard } = useAuth();
  const [isOn, setIsOn] = useState(lock.isOn);
  const [check, setCheck] = useState<OwnerCheck>('unknown');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let isHere = true;
    guard.check().then(
      (next) => {
        if (isHere) setCheck(next);
      },
      () => undefined,
    );
    return () => {
      isHere = false;
    };
  }, [guard]);

  const change = async (next: boolean) => {
    setProblem(null);
    const answer = next ? await lock.turnOn(reason) : lock.turnOff();
    setIsOn(lock.isOn());
    setTries((count) => count + 1);
    if (answer === 'notSaved') setProblem('notSaved');
    else if (!['confirmed', 'off', 'cancelled'].includes(answer)) setProblem('notConfirmed');
  };

  return {
    /** What cannot be read counts as on, because the app does lock then. */
    isOn: isOn !== false,
    isUnreadable: isOn === null,
    needsPasscode: check === 'none',
    problem,
    tries,
    change,
  };
}
