import * as native from '@modules/moneta-signer';

import { signer } from './signer';

const phone = jest.mocked(native);

it('says when a key is kept in software, which only development allows', async () => {
  phone.getKey.mockResolvedValueOnce({ publicKey: 'a', protection: 'software' });
  expect(await signer.getKey()).toEqual({ publicKey: 'a', isForDevelopment: true });
  for (const protection of ['secureEnclave', 'strongBox', 'trustedEnvironment'] as const) {
    phone.createKey.mockResolvedValueOnce({ publicKey: 'b', protection });
    expect(await signer.createKey()).toEqual({ publicKey: 'b', isForDevelopment: false });
  }
  phone.getKey.mockResolvedValueOnce(null);
  expect(await signer.getKey()).toBeNull();
});

it('gives the bytes and the words to the phone as they are', async () => {
  phone.sign.mockResolvedValueOnce('signature');
  const prompt = { title: 't', detail: 'd', cancel: 'c' };
  expect(await signer.sign('payload', prompt)).toBe('signature');
  expect(phone.sign).toHaveBeenLastCalledWith('payload', prompt);
});

it.each([
  ['cancelled', 'cancelled'],
  ['keyInvalidated', 'keyInvalidated'],
  ['ERR_SOMETHING', 'failed'],
])('turns the code %s into the problem %s', async (code, problem) => {
  phone.sign.mockRejectedValueOnce(Object.assign(new Error('native words'), { code }));
  const prompt = { title: '', detail: '', cancel: '' };
  await expect(signer.sign('payload', prompt)).rejects.toMatchObject({ problem, message: problem });
});
