import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const server = readFileSync(fileURLToPath(new URL('../packages/personalai-dsh/index.js', import.meta.url)), 'utf8');
const client = readFileSync(fileURLToPath(new URL('../packages/personalai-dsh/client.js', import.meta.url)), 'utf8');

test('cleanup scan and proposal routes are explicit, bounded and owner-confirmed', () => {
  assert.match(server, /'\/cleanup-scan'/);
  assert.match(server, /'\/cleanup-propose'/);
  assert.match(server, /const CLEANUP_LONG_CHARS = 1200;/);
  assert.match(server, /const CLEANUP_RECENT_DAYS = 30;/);
  assert.match(server, /一次最多处理 50 条/);
  assert.match(server, /x\.action === 'forget'/);
  assert.match(server, /\['propose', vaultDir\]/);
  assert.match(server, /kind: 'forget',\s*target_id/);
  assert.match(server, /suggests_only: true/);
});

test('cleanup only suggests three deterministic kinds and never edits records directly', () => {
  for (const kind of ["kind: 'duplicate'", "kind: 'stale_recent'", "kind: 'long'"]) assert.ok(server.includes(kind), kind);
  const start = server.indexOf('function cleanupSuggestions(data)');
  const end = server.indexOf('async function proposeCleanup(body)', start);
  assert.ok(start > 0 && end > start);
  const body = server.slice(start, end);
  assert.ok(!/owner-update|owner-trash|owner-purge|runCore|fetch\(/.test(body));
  assert.match(body, /pendingTargets\.has\(r\.id\)/);
  assert.match(body, /r\.superseded_by/);
  assert.match(client, /扫一遍小本本/);
  assert.match(client, /待你确认/);
});
