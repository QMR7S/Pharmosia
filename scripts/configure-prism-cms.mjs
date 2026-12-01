import { readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [targetFile, databaseId, issuer, ownerAudience, criticalAudience] = process.argv.slice(2);
const target = targetFile && resolve(targetFile);
if (!target || !target.startsWith(join(root, 'cms', 'build') + '/') ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(databaseId) ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    [ownerAudience, criticalAudience].some(id => !/^[a-f0-9]{64}$/.test(id)) ||
    ownerAudience === criticalAudience) {
  throw new Error('Provide verified CMS preview D1 and Access settings. Write the config under cms/build/.');
}
const outputDirectory = target.slice(0, target.lastIndexOf('/'));
const rel = path => './' + relative(outputDirectory, join(root, path));
const config = {
  name: 'pharmosia-prism-cms-preview',
  main: rel('cms/index.mjs'),
  compatibility_date: '2026-12-01',
  preview_urls: false,
  workers_dev: true,
  observability: { enabled: true, logs: { enabled: true, head_sampling_rate: 0.1 }, traces: { enabled: true, head_sampling_rate: 0.05 } },
  assets: { directory: rel('cms/build/assets'), binding: 'CMS_ASSETS', run_worker_first: true,
    not_found_handling: 'none' },
  vars: {
    ACCESS_ISSUER: issuer,
    ACCESS_AUDIENCE: ownerAudience,
    ACCESS_CRITICAL_AUDIENCE: criticalAudience,
    CMS_ADMIN_ORIGIN: 'https://pharmosia-prism-cms-preview.mahmoudqmr7s.workers.dev',
    CMS_ADMIN_READY: 'false',
  },
  secrets: { required: ['CMS_OWNER_EMAIL'] },
  d1_databases: [{ binding: 'CMS_DB', database_name: 'pharmosia-prism-cms-preview', database_id: databaseId,
    migrations_dir: rel('cms/migrations') }],
  ratelimits: [{ name: 'CMS_RATE_LIMIT', namespace_id: '927481067', simple: { limit: 90, period: 60 } }],
  keep_vars: true,
};
await readFile(join(root,'cms/build/assets/index.html'));
await writeFile(target, JSON.stringify(config,null,2) + '\n', { flag:'wx', mode:0o600 });
