const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
export const validToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const bytes = value => Uint8Array.from(value.match(/../g), byte => Number.parseInt(byte, 16));

export async function tokenHash(token) {
  if (!validToken(token)) throw new Error('Invalid credential format');
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
}

// Only locally generated 256-bit credentials are accepted. Provisioning never
// accepts a human-chosen password, which would require a slow password KDF.
export async function verifyPassword(password, expected) {
  if (!validToken(password) || !validToken(expected)) return false;
  const actual = await tokenHash(password);
  let difference = 0;
  for (let index = 0; index < actual.length; index++) difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  return difference === 0;
}

async function cipherKey(secret) {
  if (!validToken(secret)) throw new Error('Invalid encryption key');
  return crypto.subtle.importKey('raw', bytes(secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function seal(secret, purpose, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const options = { name: 'AES-GCM', iv, additionalData: encoder.encode(purpose) };
  const encrypted = await crypto.subtle.encrypt(options, await cipherKey(secret), encoder.encode(JSON.stringify(value)));
  return hex(iv) + '.' + hex(encrypted);
}

export async function unseal(secret, purpose, value) {
  if (typeof value !== 'string' || value.length > 1024 || !/^[a-f0-9]{24}\.(?:[a-f0-9]{2}){16,}$/.test(value)) return null;
  const [iv, encrypted] = value.split('.');
  const options = { name: 'AES-GCM', iv: bytes(iv), additionalData: encoder.encode(purpose) };
  try {
    const plaintext = await crypto.subtle.decrypt(options, await cipherKey(secret), bytes(encrypted));
    return JSON.parse(decoder.decode(plaintext));
  } catch { return null; }
}

export function sessionCookie(token, maxAge = 3600) {
  if (!validToken(token) || !Number.isInteger(maxAge) || maxAge < 0 || maxAge > 3600) throw new Error('Invalid session');
  return '__Host-pharmosia_owner=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + maxAge;
}
