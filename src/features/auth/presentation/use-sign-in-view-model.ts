import { useRef, useState } from 'react';

import type { AppFailure } from '@/core/app-error';

import type { CredentialsProblem } from '../domain/credentials';
import { useAuth } from './auth-context';

interface Outcome {
  readonly problem: CredentialsProblem | null;
  readonly failure: AppFailure | null;
}

const NOTHING_WRONG: Outcome = { problem: null, failure: null };

export function useSignInViewModel() {
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const [outcome, setOutcome] = useState(NOTHING_WRONG);
  // The state is one render behind, and two taps can come within one.
  const isSending = useRef(false);

  const submit = async () => {
    if (isSending.current) return;
    isSending.current = true;
    setIsBusy(true);
    setOutcome(NOTHING_WRONG);
    const result = await session.signIn(email, password);
    isSending.current = false;
    setIsBusy(false);
    setTries((count) => count + 1);
    if (result.type === 'invalid') setOutcome({ problem: result.problem, failure: null });
    if (result.type !== 'failed') return;
    setOutcome({ problem: null, failure: result.failure });
    // Worth typing again. After any other failure what the person typed may well be right.
    if (result.failure === 'unauthorized') setPassword('');
  };

  /** What was wrong is about the old text. */
  const typing = (set: (text: string) => void) => (text: string) => {
    set(text);
    setOutcome(NOTHING_WRONG);
  };

  return {
    ...outcome,
    email,
    password,
    isBusy,
    /** How often it was tried, to read the same message aloud again. */
    tries,
    typeEmail: typing(setEmail),
    typePassword: typing(setPassword),
    submit,
  };
}
