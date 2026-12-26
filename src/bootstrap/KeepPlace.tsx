import { type Href, usePathname, useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import type { Auth } from '@/features/auth';

type Session = Auth['session'];

const isSignedIn = (session: Session) => session.getState().status === 'signedIn';

/**
 * Stands beside the tabs. When the lock takes them away, the router starts from Home again, so it
 * is told the place once more. It hears it at once and not after unlocking: then Home never shows
 * on the way back, and a link that is opened while the app is locked still wins.
 *
 * With the router of the hook, because this also runs when Android closes the whole app. The one
 * to import has gone by then, and throws.
 */
export function KeepPlace({ session }: { session: Session }) {
  const router = useRouter();
  const pathname = usePathname();
  const tellAgain = useEffectEvent(() => {
    if (isSignedIn(session)) router.replace(pathname as Href, { withAnchor: true });
  });
  useEffect(
    () => () => {
      tellAgain();
    },
    [],
  );
  return null;
}

/**
 * The place belongs to the person who leaves, so the next one starts on Home. A link that was
 * opened before anybody signed in stays: it waits for the sign-in.
 */
export function useHomeAfterSignOut(session: Session): void {
  const router = useRouter();
  useEffect(() => {
    let wasSignedIn = isSignedIn(session);
    return session.subscribe(() => {
      if (wasSignedIn && !isSignedIn(session)) router.replace('/');
      wasSignedIn = isSignedIn(session);
    });
  }, [router, session]);
}
