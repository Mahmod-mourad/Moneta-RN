import type { AppLock } from './app-lock';
import type { SessionStore } from './session-store';

/** What the phone tells the app, and the cover that it can put over the app. */
export interface PhoneEvents {
  onBackground: (listener: () => void) => void;
  onForeground: (listener: () => void) => void;
  /** While it is on, the app switcher shows no content of the app. */
  coverInAppSwitcher: (isOn: boolean) => void;
  /** Shows the app again after it came back. The phone does it once the next picture is drawn. */
  uncover: () => void;
  /** The person is not signed in any more. What the app keeps in memory about them must go. */
  onSignedOut: () => void;
}

/** Lives as long as the app, so nothing is ever disconnected. */
export function connectPhone(session: SessionStore, lock: AppLock, phone: PhoneEvents): void {
  const isSignedOut = () => session.getState().status === 'signedOut';
  phone.onBackground(lock.left);
  phone.onForeground(() => {
    if (isSignedOut()) lock.release();
    else void lock.cameBack();
    // Not after the answer of the phone: a lock that has to close is closed by now.
    phone.uncover();
  });
  session.subscribe(() => {
    phone.coverInAppSwitcher(!isSignedOut());
    if (!isSignedOut()) return;
    lock.release();
    phone.onSignedOut();
  });
}
