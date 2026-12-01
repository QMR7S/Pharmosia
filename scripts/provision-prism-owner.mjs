import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomToken, tokenHash } from '../cms/owner-crypto.mjs';
import { generateRecoveryCodes, newTotpSeed } from '../cms/owner-recovery.mjs';

const directory = process.argv[2] && resolve(process.argv[2]);
const repository = fileURLToPath(new URL('../', import.meta.url));
if (process.argv.length !== 3 || !isAbsolute(process.argv[2]) || directory.startsWith(repository) || directory === repository.slice(0, -1)) {
  throw new Error('Use an absolute, new private directory outside the repository.');
}
await mkdir(directory, { mode: 0o700 });
const password = randomToken();
const seed = newTotpSeed();
const recovery = await generateRecoveryCodes();
const secrets = {
  CMS_OWNER_PASSWORD_HASH: await tokenHash(password),
  CMS_OWNER_TOTP_SECRET: seed,
  CMS_OWNER_RECOVERY_KEY: randomToken(),
};
const sql = recovery.map(({ hash }) => `INSERT INTO owner_auth_recovery(code_hash) VALUES ('${hash}');`).join('\n');
const privateFile = (name, value) => writeFile(join(directory, name), value + '\n', { mode: 0o600, flag: 'wx' });
await privateFile('owner-offline.txt', ['Owner: SupportPharmosia@gmail.com', 'Password: ' + password,
  'Authenticator setup key (TOTP SHA-1, 6 digits, 30 seconds): ' + seed, 'Recovery codes:', ...recovery.map(item => item.code)].join('\n'));
await privateFile('worker-secrets.json', JSON.stringify(secrets, null, 2));
await privateFile('recovery-hashes.sql', sql);
console.log('Provisioning files created. Transfer the offline credentials to the owner privately.');
