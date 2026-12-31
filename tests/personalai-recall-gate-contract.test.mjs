import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRecallQuery } from '../packages/personalai-dsh/index.js';

const user = (content) => ({ type: 'user/message', data: { source: { kind: 'user' }, content } });

test('automatic recall does not turn a bare acknowledgement back into an old topic', () => {
  for (const reply of ['好的', '继续', '晚安', '今天好困']) {
    const result = buildRecallQuery([user('部署脚本在哪里？'), user(reply)]);
    assert.equal(result.query, reply, reply);
    assert.equal(result.expanded, false, reply);
  }
});

test('a short referential follow-up keeps its topic while a self-contained request does not expand', () => {
  const followUp = buildRecallQuery([user('部署脚本在哪里？'), user('那它呢')]);
  assert.equal(followUp.expanded, true);
  assert.match(followUp.query, /部署脚本/);
  const selfContained = buildRecallQuery([user('部署脚本在哪里？'), user('继续刚才的部署安排')]);
  assert.equal(selfContained.expanded, false);
  assert.equal(selfContained.query, '继续刚才的部署安排');
});

test('the host diagnostic reads the new recall schema rather than removed resident-layer counters', () => {
  const source = readFileSync(new URL('../packages/personalai-dsh/index.js', import.meta.url), 'utf8');
  assert.match(source, /max_items:\s*pack\.max_items/);
  assert.match(source, /max_item_chars:\s*pack\.max_item_chars/);
  assert.doesNotMatch(source, /pack\.core_items|pack\.relevant_items/);
  assert.match(source, /cfg\.recallBudget\s*:\s*4000/);
});
