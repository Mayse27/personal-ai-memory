import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';

import { apply } from '../packages/personalai-dsh/index.js';

function startPlugin(t, { saved, root = mkdtempSync(path.join(os.tmpdir(), 'personalai-defaults-')), config = {}, streamError = '' } = {}) {
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const settingsPath = path.join(root, 'dsh-plugin-settings.json');
  if (saved !== undefined) {
    mkdirSync(root, { recursive: true });
    writeFileSync(settingsPath, JSON.stringify(saved), 'utf8');
  }
  const handlers = new Map();
  const llmCalls = [];
  let webHandler;
  const ctx = {
    logger: { warn() {} },
    on(name, fn) { handlers.set(name, fn); },
    effect(fn) { fn(); },
    get() { return undefined; },
    webServer: { register({ handler }) { webHandler = handler; } },
    llm: {
      async *stream(request) {
        llmCalls.push(request);
        if (streamError) throw new Error(streamError);
        yield { type: 'text-delta', index: 0, text: '[]' };
        yield { type: 'finish', reason: { kind: 'stop' } };
      },
    },
  };
  apply(ctx, {
    corePath: path.join(root, 'missing-core.exe'),
    vaultDir: path.join(root, 'vault'),
    agentToken: 'fixture-agent-token',
    pluginSettingsPath: settingsPath,
    semanticModelDir: path.join(root, 'models'),
    recallHistoryPath: path.join(root, 'history.json'),
    recallFeedbackPath: path.join(root, 'feedback.json'),
    autoRecall: false,
    ...config,
  });

  async function request(method, route, body) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
    req.method = method;
    req.url = `/personalai-dsh${route}`;
    req.headers = { host: '127.0.0.1' };
    let raw = '';
    let status = 0;
    const res = {
      writableEnded: false,
      destroyed: false,
      writeHead(code) { status = code; },
      end(chunk) { raw = String(chunk); this.writableEnded = true; },
    };
    await webHandler(req, res);
    return { status, data: JSON.parse(raw) };
  }

  return {
    root,
    settingsPath,
    llmCalls,
    config,
    async settings() {
      const result = await request('GET', '/settings');
      assert.equal(result.status, 200);
      return result.data;
    },
    async save(patch) {
      return request('POST', '/settings', patch);
    },
    async extractStatus() {
      return (await request('GET', '/extract-status')).data;
    },
    turn() {
      handlers.get('agent/turn-stopping')({
        agent: {
          session: {
            id: 'defaults-contract-session',
            requestHeader: () => ({ config: { provider: 'fixture-provider', model: 'fixture-model' } }),
            snapshotEvents: () => [
              { type: 'user/message', data: { source: { kind: 'user' }, content: '这份部署步骤以后还用过，帮我看看有没有值得留下的线索。' } },
              { type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: '部署前先核对版本与回滚路径，再验证健康检查结果。' }] } } },
            ],
          },
        },
      });
    },
  };
}

async function waitFor(check, label) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail(`timed out waiting for ${label}`);
}

test('fresh install enables extraction and in-chat review without downloading semantic search', async (t) => {
  const plugin = startPlugin(t);
  const state = await plugin.settings();
  assert.deepEqual(state.settings, { semanticEnabled: false, autoExtract: true, autoExtractInChat: true });
  assert.equal(state.capabilities.semanticInstalled, false);
  assert.equal(state.capabilities.autoExtractReady, true);
  assert.equal(state.capabilities.autoExtractInChatReady, true);

  plugin.turn();
  await waitFor(async () => (await plugin.extractStatus()).calls === 1, 'default extraction call');
  assert.equal(plugin.llmCalls.length, 1);
  const status = await plugin.extractStatus();
  await waitFor(async () => (await plugin.extractStatus()).last?.status === 'no_candidates', 'finished extraction');
  assert.equal(status.enabled, true);
  assert.equal(status.in_chat, true);
  assert.equal(status.failures, 0);
  const snapshot = await plugin.settings();
  assert.equal(snapshot.extract.calls, 1);
  assert.equal(snapshot.extract.proposed, 0);
  assert.equal(snapshot.extract.failures, 0);
  assert.equal(snapshot.extract.last.status, 'no_candidates');
});

test('version 1 saved off choices survive upgrade and restart without being rewritten', async (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'personalai-defaults-v1-'));
  const legacy = { semanticEnabled: false, autoExtract: false, autoExtractInChat: false };
  const first = startPlugin(t, { root, saved: legacy });
  let state = await first.settings();
  assert.deepEqual(state.settings, { semanticEnabled: false, autoExtract: false, autoExtractInChat: false });
  first.turn();
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(first.llmCalls.length, 0, 'an off choice from a v1 save must not trigger a hidden model request');

  const on = await first.save({ autoExtract: true, autoExtractInChat: true });
  assert.equal(on.status, 200);
  assert.deepEqual(on.data.settings, { semanticEnabled: false, autoExtract: true, autoExtractInChat: true });
  assert.equal(on.data.capabilities.autoExtractReady, true);
  assert.equal(on.data.capabilities.autoExtractInChatReady, true);
  const saved = JSON.parse(readFileSync(first.settingsPath, 'utf8'));
  assert.deepEqual(saved, { settingsVersion: 2, semanticEnabled: false, autoExtract: true, autoExtractInChat: true });

  const restarted = startPlugin(t, { root });
  state = await restarted.settings();
  assert.deepEqual(state.settings, { semanticEnabled: false, autoExtract: true, autoExtractInChat: true });
  restarted.turn();
  await waitFor(async () => (await restarted.extractStatus()).calls === 1, 'explicitly re-enabled extraction');
});

test('version 2 keeps the in-chat reminder choice separate from the master switch', async (t) => {
  const plugin = startPlugin(t, {
    saved: { settingsVersion: 2, semanticEnabled: false, autoExtract: true, autoExtractInChat: false },
  });
  let state = await plugin.settings();
  assert.deepEqual(state.settings, { semanticEnabled: false, autoExtract: true, autoExtractInChat: false });
  assert.equal(state.capabilities.autoExtractReady, true);
  assert.equal(state.capabilities.autoExtractInChatReady, false);

  const on = await plugin.save({ autoExtractInChat: true });
  assert.equal(on.status, 200);
  assert.equal(on.data.settings.autoExtractInChat, true);
  assert.equal(on.data.capabilities.autoExtractInChatReady, true);
  const alone = await plugin.save({ autoExtract: false });
  assert.equal(alone.data.settings.autoExtractInChat, false);
});

test('explicit plugin config false stays off even when the saved settings turn extraction on', async (t) => {
  const plugin = startPlugin(t, {
    saved: { settingsVersion: 2, semanticEnabled: false, autoExtract: true, autoExtractInChat: true },
    config: { autoExtract: false, autoExtractInChat: false },
  });
  const state = await plugin.settings();
  assert.deepEqual(state.settings, { semanticEnabled: false, autoExtract: false, autoExtractInChat: false });
  assert.equal(state.capabilities.autoExtractReady, false);
  const blocked = await plugin.save({ autoExtract: true, autoExtractInChat: true });
  assert.equal(blocked.status, 200);
  assert.deepEqual(blocked.data.settings, { semanticEnabled: false, autoExtract: false, autoExtractInChat: false });
  assert.deepEqual(blocked.data.locked, { semanticEnabled: false, autoExtract: true, autoExtractInChat: true });
  assert.equal(blocked.data.capabilities.autoExtractReady, false);
  assert.equal(blocked.data.capabilities.autoExtractInChatReady, false);
});

test('an explicit config true is only a default and does not reopen switches the owner saved off', async (t) => {
  const plugin = startPlugin(t, {
    saved: { settingsVersion: 2, semanticEnabled: false, autoExtract: false, autoExtractInChat: false },
    config: { autoExtract: true, autoExtractInChat: true },
  });
  const state = await plugin.settings();
  assert.deepEqual(state.settings, { semanticEnabled: false, autoExtract: false, autoExtractInChat: false });
  plugin.turn();
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(plugin.llmCalls.length, 0);
});

test('the settings snapshot reports the latest extraction failure instead of only incrementing a counter', async (t) => {
  const plugin = startPlugin(t, { streamError: 'fixture model unavailable' });
  plugin.turn();
  await waitFor(async () => (await plugin.extractStatus()).failures === 1, 'failed extraction call');
  const snapshot = await plugin.settings();
  assert.equal(snapshot.extract.calls, 1);
  assert.equal(snapshot.extract.failures, 1);
  assert.equal(snapshot.extract.last.status, 'failed');
  assert.match(snapshot.extract.last.error, /fixture model unavailable/);
});
