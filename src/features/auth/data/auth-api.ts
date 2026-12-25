import type { ApiRequest, Send, TokenPair } from '@moneta/networking';
import { z } from 'zod';

import type { Credentials } from '../domain/credentials';
import type { Profile } from '../domain/session-state';

const token = z.string().min(1);
const tokenPair = z.object({ accessToken: token, refreshToken: token });
const profile = z.object({ id: z.string().min(1), email: z.string(), displayName: z.string() });

const nothing = () => undefined;

export const signInRequest = (credentials: Credentials): ApiRequest<TokenPair> => ({
  method: 'POST',
  path: ['auth', 'login'],
  body: credentials,
  needsSession: false,
  parse: (body) => tokenPair.parse(body),
});

export const signOutRequest = (refreshToken: string): ApiRequest<undefined> => ({
  method: 'POST',
  path: ['auth', 'logout'],
  body: { refreshToken },
  needsSession: false,
  parse: nothing,
});

export const profileRequest: ApiRequest<Profile> = {
  method: 'GET',
  path: ['me'],
  parse: (body) => profile.parse(body),
};

/** Buys a new pair for the API client, which decides when. */
export const renewSession = (send: Send, refreshToken: string): Promise<TokenPair> =>
  send({
    method: 'POST',
    path: ['auth', 'refresh'],
    body: { refreshToken },
    needsSession: false,
    parse: (body) => tokenPair.parse(body),
  });
