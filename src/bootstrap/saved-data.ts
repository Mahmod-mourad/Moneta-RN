import type { PersonDatabase } from '@/database';
import type { Auth } from '@/features/auth';
import type { SettingsPorts } from '@/features/settings';

const KEPT = 'savedData.isKept';

/**
 * What happens to the saved data when somebody signs in or nobody is signed in any more. It is
 * removed then, with one exception: the bank ended the session, and there are edits that it does
 * not have. The same person will sign in again and expects them. See ADR 019.
 */
export function createSavedData(people: PersonDatabase, storage: SettingsPorts['storage']) {
  const isKept = () => storage.get(KEPT) === 'yes';
  const remember = (keeps: boolean) => {
    if (isKept() !== keeps) storage.set(KEPT, keeps ? 'yes' : 'no');
  };
  return {
    leave: (state: ReturnType<Auth['session']['getState']>, hasUnsentNotes: boolean) => {
      const reason = state.status === 'signedOut' ? state.reason : null;
      // Without a session at the start: either such a file, or a log out that was cut off.
      const keeps = reason === 'expired' ? hasUnsentNotes : reason === 'noSession' && isKept();
      remember(keeps);
      if (keeps) people.sessionEnded();
      else people.signedOut();
    },
    meet: (personId: string) => {
      // From here on a log out that is cut off has to remove the data again.
      remember(false);
      people.signedIn(personId);
    },
  };
}
