import { SignerError, type TransferSigner } from '@/features/transfers';
import {
  createKey,
  deleteKey,
  getKey,
  sign,
  signerProblemOf,
  type SigningKey,
} from '@modules/moneta-signer';

/** In the words of the app, whatever the phone throws. */
async function told<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    throw new SignerError(signerProblemOf(error));
  }
}

const known = ({ publicKey, protection }: SigningKey) => ({
  publicKey,
  isForDevelopment: protection === 'software',
});

/** The key in the Secure Enclave or the Keystore, from our own native module. See ADR 015. */
export const signer: TransferSigner = {
  getKey: async () => {
    const key = await told(getKey());
    return key && known(key);
  },
  createKey: async () => known(await told(createKey())),
  deleteKey: () => told(deleteKey()),
  sign: (payload, prompt) => told(sign(payload, prompt)),
};
