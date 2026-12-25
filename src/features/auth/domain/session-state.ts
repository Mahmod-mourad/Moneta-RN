/** Who is signed in. */
export interface Profile {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

/** Where the person stands: still being checked, signed out, or signed in. */
export type SessionState =
  | { readonly status: 'restoring' }
  | {
      readonly status: 'signedOut';
      /** `expired` is the only one that the sign-in screen talks about. */
      readonly reason: 'noSession' | 'loggedOut' | 'expired';
    }
  | { readonly status: 'signedIn'; readonly profile: Profile };

export type SessionChange =
  | { readonly type: 'signedIn'; readonly profile: Profile }
  | { readonly type: 'noSession' | 'loggedOut' | 'expired' };

/**
 * The state after a change. One that makes no sense any more is ignored: a session that ends
 * after a log out must not put a notice on the sign-in screen.
 */
export function nextSession(state: SessionState, change: SessionChange): SessionState {
  if (change.type === 'signedIn') return { status: 'signedIn', profile: change.profile };
  if (state.status === 'signedOut') return state;
  if (change.type === 'noSession' && state.status !== 'restoring') return state;
  return { status: 'signedOut', reason: change.type };
}
