import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { inspectPng } from '../cms/png.mjs';

const schema = new URL('../cms/migrations/0001_prism.sql', import.meta.url);
const tableColumns = {
  entries: ['id','type','slug','generation','draft_revision','live_publication','scheduled_publication','archived','updated_at'],
  revisions: ['id','entry_id','body','author','created_at'],
  publications: ['id','revision_id','publish_at','expire_at'],
  media: ['id','mime','width','height','bytes','created_at'],
  journal: ['id','entry_id','action','actor','at','details'],
  legal_history: ['publication_id','entry_id'],
  destinations: ['id','open_path','install_path','generation'],
};
export async function restoreSnapshot(tables, database) {
  for (const table of Object.keys(tableColumns)) {
    if (!Array.isArray(tables?.[table]) || tables[table].length > 10000) throw new Error('Invalid snapshot table ' + table);
  }
  if (tables.destinations.length !== 1 || tables.destinations[0].id !== 1) throw new Error('Invalid destination settings');
  for (const record of tables.media) {
    if (typeof record.base64 !== 'string' || record.base64.length > 700000 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(record.base64)) throw new Error('Invalid media encoding');
    const data = await inspectPng(Buffer.from(record.base64, 'base64'));
    if (data.id !== record.id || data.width !== record.width || data.height !== record.height) throw new Error('Media integrity check failed');
    record.bytes = new Uint8Array(data.bytes);
  }
  database.exec(readFileSync(schema, 'utf8'));
  database.exec('BEGIN IMMEDIATE; PRAGMA defer_foreign_keys=ON; DELETE FROM destinations;');
  try {
    for (const [table, columns] of Object.entries(tableColumns)) {
      const insert = database.prepare('INSERT INTO ' + table + '(' + columns.join(',') + ') VALUES (' + columns.map(() => '?').join(',') + ')');
      for (const record of tables[table]) {
        if (!columns.every(column => Object.hasOwn(record,column))) throw new Error('Missing column in ' + table);
        insert.run(...columns.map(column => record[column]));
      }
    }
    if (database.prepare('PRAGMA foreign_key_check').all().length > 0) throw new Error('Foreign key check failed');
    const check = database.prepare('PRAGMA integrity_check').get();
    if (check.integrity_check !== 'ok') throw new Error('SQLite integrity check failed');
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
async function run(input, output) {
  if (!input || !output || !output.endsWith('.sqlite')) throw new Error('Usage: node scripts/restore-prism-cms.mjs backup.json new-isolated.sqlite');
  if (statSync(input).size > 70 * 1024 * 1024) throw new Error('Backup exceeds the restoration size limit');
  const bytes = readFileSync(input);
  const parsed = JSON.parse(bytes);
  if (parsed.schema !== 1) throw new Error('Unsupported backup version');
  closeSync(openSync(output,'wx',0o600));
  const database = new DatabaseSync(output);
  try { await restoreSnapshot(parsed.tables, database); }
  finally { database.close(); }
  console.log('Verified source SHA-256: ' + createHash('sha256').update(bytes).digest('hex'));
  console.log('Verified isolated restore: ' + output);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run(process.argv[2], process.argv[3]);
