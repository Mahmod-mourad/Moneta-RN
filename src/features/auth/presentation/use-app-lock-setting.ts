import { useEffect, useState } from 'react';

import type { OwnerCheck } from '../domain/app-lock';
import { useAuth } from './auth-context';

type Problem = 'notTurnedOn' | 'notTurnedOff' | 'notSaved';

/** How the phone can check its owner now. */
function useOwnerCheck(): OwnerCheck {
  const { lock, guard } = useAuth();
  const [check, setCheck] = useState<OwnerCheck>('unknown');
  useEffect(() => {
    let isHere = true;
    const look = () => {
      guard.check().then(
        (next) => {
          if (isHere) setCheck(next);
        },
        () => undefined,
      );
    };
    look();
    // The person may have set a passcode in the phone's settings and come back.
    const stop = lock.subscribe(look);
    return () => {
      isHere = false;
      stop();
    };
  }, [lock, guard]);
  return check;
}

/** The switch "lock the app". It moves only after the phone confirmed its owner. */
export function useAppLockSetting(reasons: { on: string; off: string }) {
  const { lock } = useAuth();
  const [isOn, setIsOn] = useState(lock.isOn);
  const check = useOwnerCheck();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [tries, setTries] = useState(0);

  const change = async (next: boolean) => {
    setProblem(null);
    const answer = await (next ? lock.turnOn(reasons.on) : lock.turnOff(reasons.off));
    setIsOn(lock.isOn());
    setTries((count) => count + 1);
    if (answer === 'notSaved') setProblem('notSaved');
    else if (lock.isOn() !== next && answer !== 'cancelled')
      setProblem(next ? 'notTurnedOn' : 'notTurnedOff');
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
