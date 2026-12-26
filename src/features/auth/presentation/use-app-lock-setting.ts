import { useRef, useState, useSyncExternalStore } from 'react';

import { useAuth } from './auth-context';

type Problem = 'notTurnedOn' | 'notTurnedOff' | 'notSaved';

/** The switch "lock the app". It moves only after the phone confirmed its owner. */
export function useAppLockSetting(reasons: { on: string; off: string }) {
  const { lock } = useAuth();
  const [isOn, setIsOn] = useState(lock.isOn);
  // Asked again when the app returns: the person may have set a passcode in the phone's settings.
  const hasScreenLock = useSyncExternalStore(lock.subscribe, lock.hasScreenLock);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [tries, setTries] = useState(0);
  const isAsking = useRef(false);

  const change = async (next: boolean) => {
    // Two quick taps are one wish, and the phone asks for its owner once.
    if (isAsking.current) return;
    isAsking.current = true;
    setProblem(null);
    const answer = await (next ? lock.turnOn(reasons.on) : lock.turnOff(reasons.off));
    isAsking.current = false;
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
    needsPasscode: hasScreenLock === false,
    problem,
    tries,
    change,
  };
}
