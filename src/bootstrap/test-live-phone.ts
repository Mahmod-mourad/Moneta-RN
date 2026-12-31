/** For the live test: what a phone gives the app, made with Node. The key and the network are real. */
import type { ApiClientOptions } from '@moneta/networking';

import type { TransferSigner } from '@/features/transfers';

type Fetch = NonNullable<ApiClientOptions['fetch']>;

interface NodeKey {
  export: (form: { type: 'spki'; format: 'der' }) => { toString: (as: 'base64') => string };
}
interface NodeCrypto {
  randomUUID: () => string;
  generateKeyPairSync: (
    type: 'ec',
    options: { namedCurve: 'P-256' },
  ) => { publicKey: NodeKey; privateKey: NodeKey };
  sign: (hash: 'sha256', data: Uint8Array, key: NodeKey) => { toString: (as: 'base64') => string };
}
interface NodeAnswer {
  statusCode: number;
  headers: Record<string, string | undefined>;
  setEncoding: (as: 'utf8') => void;
  on: (event: 'data' | 'end', listener: (piece: string) => void) => void;
}
interface NodeRequest {
  on: (event: 'error', listener: (error: Error) => void) => void;
  end: (body?: string) => void;
}
interface NodeHttp {
  request: (
    url: string,
    options: { method: string; headers: Record<string, string> },
    onAnswer: (answer: NodeAnswer) => void,
  ) => NodeRequest;
}

const crypto = jest.requireActual<NodeCrypto>('node:crypto');
const http = jest.requireActual<NodeHttp>('node:http');

export const newId = crypto.randomUUID;

/** Jest puts a `fetch` that reaches nobody in place of the one of Node. */
export const nodeFetch: Fetch = (url, init) =>
  new Promise((resolve, reject) => {
    const { method, headers, body } = init as {
      method: string;
      headers: Record<string, string>;
      body?: string | null;
    };
    const request = http.request(url, { method, headers }, (answer) => {
      let text = '';
      answer.setEncoding('utf8');
      answer.on('data', (piece) => (text += piece));
      answer.on('end', () => {
        resolve({
          status: answer.statusCode,
          headers: { get: (name) => answer.headers[name.toLowerCase()] ?? null },
          text: () => Promise.resolve(text),
        });
      });
    });
    request.on('error', reject);
    request.end(body ?? undefined);
  });

/**
 * A phone whose owner always says yes. `change` is what somebody does to the text between the
 * review and the signature.
 */
export function createLiveSigner(change = (payload: string) => payload): TransferSigner {
  let pair: ReturnType<NodeCrypto['generateKeyPairSync']> | null = null;
  const known = ({ publicKey }: { publicKey: NodeKey }) => ({
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    isForDevelopment: true,
  });
  return {
    getKey: () => Promise.resolve(pair && known(pair)),
    createKey: () => {
      pair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
      return Promise.resolve(known(pair));
    },
    deleteKey: () => Promise.resolve(void (pair = null)),
    sign: (payload) => {
      if (pair === null) throw new Error('There is no key');
      const bytes = new TextEncoder().encode(change(payload));
      return Promise.resolve(crypto.sign('sha256', bytes, pair.privateKey).toString('base64'));
    },
  };
}
