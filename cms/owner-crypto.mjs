// Cryptographic primitives for independent owner authentication.
// Not connected to production routes until integration and security tests pass.
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
export function randomToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}
export async function tokenHash(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw new Error('Invalid token');
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(token)));
}
export async function verifyPassword(password, saltHex, expectedHex) {
  if (typeof password !== 'string' || enc.encode(password).length > 1024 ||
      !/^[a-f0-9]{64}$/.test(saltHex ?? '') || !/^[a-f0-9]{64}$/.test(expectedHex ?? '')) return false;
  const salt = Uint8Array.from(saltHex.match(/../g), x => parseInt(x, 16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const actual = hex(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:600000}, key, 256));
  return crypto.subtle.verify('HMAC', await crypto.subtle.importKey('raw', salt, {name:'HMAC',hash:'SHA-256'}, false,['sign','verify']), await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', salt, {name:'HMAC',hash:'SHA-256'}, false,['sign']), enc.encode(expectedHex)), enc.encode(actual));
}
export function sessionCookie(token, maxAge = 3600) {
  if (!/^[a-f0-9]{64}$/.test(token) || !Number.isInteger(maxAge) || maxAge < 0 || maxAge > 3600) throw new Error('Invalid session');
  return '__Host-pharmosia_owner=' + token + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + maxAge;
}
