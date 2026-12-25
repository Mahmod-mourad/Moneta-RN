export interface Credentials {
  /** Without spaces around it. Its case is kept: the server decides about that. */
  readonly email: string;
  /** Exactly as typed, spaces included. */
  readonly password: string;
}

export type CredentialsProblem =
  'emptyEmail' | 'invalidEmail' | 'emptyPassword' | 'passwordTooLong';

/** The most that the server accepts. */
const MAX_EMAIL = 254;
const MAX_PASSWORD = 128;

/** One `@`, something on both sides, and a domain with a dot and no empty part. No spaces. */
function looksLikeAnEmail(text: string): boolean {
  return text.length <= MAX_EMAIL && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(text);
}

/**
 * Stops input that is plainly wrong before it goes over the network. Whether the account exists
 * and the password is right is for the server, and the app never tells the two apart.
 */
export function checkCredentials(
  typedEmail: string,
  password: string,
): Credentials | CredentialsProblem {
  const email = typedEmail.trim();
  if (email === '') return 'emptyEmail';
  if (!looksLikeAnEmail(email)) return 'invalidEmail';
  if (password === '') return 'emptyPassword';
  if (password.length > MAX_PASSWORD) return 'passwordTooLong';
  return { email, password };
}
