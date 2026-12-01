import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
if (process.argv.length !== 3) throw new Error('Usage: node scripts/build-prism-cms.mjs <isolated-output-dir>');
const target = resolve(process.argv[2]);
if (target === root || target.startsWith(join(root, 'public') + '/') || target === join(root, 'public')) {
  throw new Error('Keep private Studio assets out of the public app tree');
}
const studioFiles = ['index.html','prism-studio.css','prism-studio.js','owner-login.html',
  'owner-login.css','owner-login.mjs','owner-logout.mjs'];
const publicFiles = [
  'site.css','site/prism.css','site/prism-icons.svg','site/prism-content.js','site/preferences.js',
  'site/icon-192.png','app/fonts.css','app/cairo-0.woff2','app/cairo-1.woff2','app/space-2.woff2',
];
for (const path of [...studioFiles, ...publicFiles]) {
  await mkdir(dirname(join(target,path)), { recursive:true });
  await copyFile(join(root,studioFiles.includes(path)?'cms/studio':'public',path), join(target,path));
}
console.log('Packaged ' + (studioFiles.length + publicFiles.length) + ' isolated Studio assets in ' + target);
