import { ApiError, type Send } from '@moneta/networking';

import { translated } from '@/api/to-app-error';

import type { TransfersBank } from '../service/ports';
import { answerFor } from './submit-answer';
import {
  byIdRequest,
  byKeyRequest,
  quoteRequest,
  registerKeyRequest,
  submitRequest,
} from './transfers-api';

const KEY_PROBLEMS: Readonly<Record<string, 'passwordRequired' | 'wrongPassword'>> = {
  password_required: 'passwordRequired',
  wrong_password: 'wrongPassword',
};

function keyProblemIn(error: unknown) {
  if (!(error instanceof ApiError) || error.failure.kind !== 'forbidden') return undefined;
  return KEY_PROBLEMS[error.failure.code ?? ''];
}

export function createRemoteTransfersBank(send: Send): TransfersBank {
  return {
    quote: (transfer, signal) => translated(() => send(quoteRequest(transfer), signal)),
    submit: async (confirmed, signal) => {
      try {
        return { kind: 'accepted', receipt: await send(submitRequest(confirmed), signal) };
      } catch (error) {
        return answerFor(error);
      }
    },
    byId: (id, signal) => translated(() => send(byIdRequest(id), signal)),
    byKey: (key, signal) => translated(() => send(byKeyRequest(key), signal)),
    registerKey: (publicKey, password, signal) =>
      translated(async () => {
        try {
          return await send(registerKeyRequest(publicKey, password), signal);
        } catch (error) {
          const problem = keyProblemIn(error);
          if (problem === undefined) throw error;
          return { problem };
        }
      }),
  };
}
