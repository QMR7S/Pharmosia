import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [targetFile, databaseId, adminOrigin] = process.argv.slice(2);
const target = targetFile && resolve(targetFile);
const allowedOrigins = new Set([
  'https://pharmosia-prism-cms-preview.mahmoudqmr7s.workers.dev',
  'https://localhost:8788',
]);
if (!target || !target.startsWith(join(root, 'cms', 'build') + '/') ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(databaseId) ||
    !allowedOrigins.has(adminOrigin)) {
  throw new Error('Provide the isolated CMS D1 ID and exact preview origin. Save the config under cms/build/.');
}
const rel = path => './' + relative(dirname(target), join(root, path));
const config = {
  name: 'pharmosia-prism-cms-preview',
  main: rel('cms/index.mjs'),
  compatibility_date: '2026-12-01',
  preview_urls: false,
  workers_dev: true,
  observability: { enabled: true, logs: { enabled: true, head_sampling_rate: 0.1 } },
  assets: { directory: rel('cms/build/assets'), binding: 'CMS_ASSETS', run_worker_first: true,
    html_handling: 'none', not_found_handling: 'none' },
  vars: { CMS_OWNER_AUTH_MODE: 'independent', CMS_ADMIN_ORIGIN: adminOrigin },
  secrets: { required: ['CMS_OWNER_PASSWORD_HASH', 'CMS_OWNER_TOTP_SECRET', 'CMS_OWNER_RECOVERY_KEY'] },
  d1_databases: [{ binding: 'CMS_DB', database_name: 'pharmosia-prism-cms-preview', database_id: databaseId,
    migrations_dir: rel('cms/migrations') }],
  ratelimits: [{ name: 'CMS_RATE_LIMIT', namespace_id: '927481067', simple: { limit: 30, period: 60 } }],
};
await readFile(join(root,'cms/build/assets/index.html'));
await writeFile(target, JSON.stringify(config,null,2) + '\n', { flag:'wx', mode:0o600 });
