import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

// Load the real DSH client factory without a browser. The small React stand-in
// renders the initial state with hooks; effects never run, so no request leaves
// this test. Fixture values are synthetic and never touch a vault.
const clientPath = fileURLToPath(new URL('../packages/personalai-dsh/client.js', import.meta.url));
const source = readFileSync(clientPath, 'utf8');

function createRenderer(fixtures) {
  const Fragment = Symbol('Fragment');
  const frames = [];
  let hookFrame = null;

  function createElement(type, props, ...children) {
    const next = props ? { ...props } : {};
    if (children.length === 1) next.children = children[0];
    else if (children.length > 1) next.children = children;
    return { type, props: next };
  }

  const React = {
    Fragment,
    createElement,
    useState(initial) {
      if (!hookFrame) throw new Error('hook outside a component render');
      const index = hookFrame.stateIndex++;
      const value = Object.prototype.hasOwnProperty.call(hookFrame.overrides, index)
        ? hookFrame.overrides[index]
        : (typeof initial === 'function' ? initial() : initial);
      return [value, () => {}];
    },
    useEffect() {},
    useRef(initial) { return { current: initial }; },
    useCallback(fn) { return fn; },
    useMemo(compute) { return compute(); },
  };

  function expand(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(expand);
    if (typeof node.type === 'function') {
      const overrides = fixtures.get(node.type)?.overrides ?? {};
      const frame = { stateIndex: 0, overrides };
      frames.push(hookFrame);
      hookFrame = frame;
      let result;
      try { result = node.type(node.props); } finally { hookFrame = frames.pop(); }
      return expand(result);
    }
    return { type: node.type, props: { ...node.props, children: expand(node.props?.children) } };
  }

  function mount(options = {}) {
    let definition;
    const window = { __ModuleLoader__: { load(value) { definition = value; } }, localStorage: options.storage };
    vm.runInNewContext(source, { window }, { filename: clientPath });
    assert.equal(definition.id, 'personalai-dsh');
    const plugin = definition.factory((id) => {
      assert.equal(id, 'react');
      return React;
    });
    const components = new Map();
    plugin.apply({
      slots: {
        inject(_name, callback) { return callback(); },
        register(meta, component) { components.set(`${meta.name}:${meta.id}`, component); return () => {}; },
      },
    });
    const App = components.get('settings.section:personalai-notebook');
    assert.equal(typeof App, 'function');
    const state = {};
    if (options.data) state[0] = options.data;
    if (options.tab) state[4] = options.tab;
    if (options.settings) state[24] = options.settings;
    fixtures.set(App, { overrides: state });
    return expand(createElement(App, {}));
  }

  return { mount };
}

function mountFixture(options) {
  const fixtures = new Map();
  return createRenderer(fixtures).mount(options);
}

function nodeList(tree) {
  const result = [];
  function walk(node) {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    result.push(node);
    walk(node.props?.children);
  }
  walk(tree);
  return result;
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  return textOf(node.props?.children);
}

function compact(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function hasClass(node, name) {
  return typeof node.props?.className === 'string' && node.props.className.split(/\s+/).includes(name);
}

function overviewStats(tree) {
  const section = nodeList(tree).find((node) => node.type === 'section' && node.props?.['aria-label'] === '记忆库概览');
  assert.ok(section, 'overview stats section should render');
  const stats = nodeList(section).filter((node) => node.type === 'div' && hasClass(node, 'pai-stat'));
  assert.equal(stats.length, 4);
  return stats.map((node) => ({ text: compact(textOf(node)), warm: hasClass(node, 'pai-stat-warm') }));
}

function overviewTabs(tree) {
  return nodeList(tree).filter((node) => node.type === 'button' && hasClass(node, 'pai-tab'))
    .map((node) => compact(textOf(node)));
}

function makeRecord(index, trust = 'owner_confirmed') {
  const confirmed = trust === 'owner_confirmed';
  return {
    id: `rec-fixture-${index}`, version: 1, sensitivity: 'work', status: 'active', trust,
    proposed_by: confirmed ? 'owner' : 'dsh', recorded_at: '2026-12-31T00:00:00Z', updated_at: '2026-12-31T00:00:00Z',
    title: `样例记录 ${index}`, body: '仅用于界面测试的合成正文。', project: '', tags: [], category: 'work_experience',
  };
}

function makeProposal(index) {
  return {
    id: `prop-fixture-${index}`, kind: 'new', agent_id: 'dsh', created_at: '2026-12-31T00:00:00Z',
    reason: '界面测试提案', title: `样例建议 ${index}`, body: '还在等待处理的合成提议。', project: '', tags: [],
    sensitivity: 'work', category: 'work_experience',
  };
}

function makeOverview({ confirmed, aiRecorded, pending }) {
  const records = [
    ...Array.from({ length: confirmed }, (_, i) => makeRecord(i)),
    ...Array.from({ length: aiRecorded }, (_, i) => makeRecord(confirmed + i, 'unverified')),
  ];
  const proposals = Array.from({ length: pending }, (_, i) => makeProposal(i));
  return {
    ok: true, vault_dir: 'C:\\fixture\\vault', files_bytes: 695400, state_epoch: 'epoch-fixture',
    integrity: { ok: true, audit_entries: 12 },
    // Deliberately stale on purpose: visible counts must follow the actual
    // records and waiting proposals, not precomputed totals from an old API.
    counts: { records: 999, pending: 999, agents: 0, trashed: 999 },
    records, pending: proposals, trashed: [],
  };
}

test('v1.0.2 regression: 57 confirmed + 6 AI-recorded + 0 waiting shows 63 remembered and 0 waiting', () => {
  const data = makeOverview({ confirmed: 57, aiRecorded: 6, pending: 0 });
  const tree = mountFixture({ data });
  const stats = overviewStats(tree);
  assert.equal(stats[0].text, '0 待你确认');
  assert.equal(stats[0].warm, false, 'no waiting proposals means no attention styling');
  assert.equal(stats[1].text, '63 已记住');
  assert.deepEqual(overviewTabs(tree).slice(0, 2), ['待你确认', '已记住 63']);
  assert.match(compact(textOf(tree)), /现在没有等你拍板的提议/);
  assert.match(source, /label: '尚未确认'/);
  assert.doesNotMatch(source, /AI 自记 · 未核验|待核验|待你核验/);
});

test('only unverified notes stand out for confirmation without turning into waiting proposals', () => {
  const data = makeOverview({ confirmed: 3, aiRecorded: 2, pending: 2 });
  const tree = mountFixture({ data });
  const stats = overviewStats(tree);
  assert.equal(stats[0].text, '2 待你确认');
  assert.equal(stats[0].warm, true);
  assert.equal(stats[1].text, '5 已记住');
  assert.deepEqual(overviewTabs(tree).slice(0, 2), ['待你确认 2', '已记住 5']);
  const pendingPane = nodeList(tree).find((node) => node.props?.['aria-label'] === '待你确认' && node.props?.role === 'tabpanel');
  assert.ok(pendingPane);
  assert.match(compact(textOf(pendingPane)), /有 2 件事，等你点头/);

  const recordsTree = mountFixture({ data, tab: 'records' });
  const recordTexts = nodeList(recordsTree).filter((node) => hasClass(node, 'pai-record')).map((node) => compact(textOf(node)));
  assert.equal(recordTexts.length, 5);
  assert.equal(recordTexts.filter((text) => /尚未确认/.test(text)).length, 2);
  assert.equal(recordTexts.filter((text) => /确认采用/.test(text)).length, 2);
  assert.equal(recordTexts.filter((text) => /主人确认|按指令代写|旧版已确认|标为已确认|未核验/.test(text)).length, 0);
  assert.ok(recordTexts.every((text) => !/待你确认/.test(text)), 'a note record is not a waiting-for-approval proposal');
});

test('trusted records from every supported source share one quiet presentation', () => {
  const data = makeOverview({ confirmed: 2, aiRecorded: 0, pending: 0 });
  data.records[0].trust = 'owner_directed';
  data.records[0].proposed_by = 'dsh';
  data.records.push({ ...makeRecord(99, 'user_confirmed'), proposed_by: 'dsh' });
  data.records.push({ ...makeRecord(98, 'unverified'), proposed_by: 'dsh' });

  const recordsTree = mountFixture({ data, tab: 'records' });
  const recordTexts = nodeList(recordsTree).filter((node) => hasClass(node, 'pai-record')).map((node) => compact(textOf(node)));
  assert.equal(recordTexts.length, 4);
  const recordText = (index) => recordTexts.find((text) => text.includes(`样例记录 ${index} `));
  for (const index of [0, 1, 99]) {
    assert.doesNotMatch(recordText(index), /主人确认|按指令代写|旧版已确认|尚未确认|确认采用|标为已确认/);
  }
  assert.match(recordText(98), /尚未确认/);
  assert.match(recordText(98), /确认采用/);

  const dataTree = mountFixture({ data, tab: 'data' });
  const text = compact(textOf(dataTree));
  assert.match(text, /当前有 4 条已记住的记忆可导出（含 1 条尚未确认）；回收站里的不导出/);
  assert.doesNotMatch(text, /owner_confirmed|owner_directed|user_confirmed|按指令代写|旧版已确认|AI 自记|未核验/);
});

test('data view uses the same totals and mentions only notes that still need confirmation', () => {
  const data = makeOverview({ confirmed: 57, aiRecorded: 6, pending: 0 });
  const tree = mountFixture({ data, tab: 'data' });
  const text = compact(textOf(tree));
  assert.match(text, /当前有 63 条已记住的记忆可导出（含 6 条尚未确认）；回收站里的不导出/);
  assert.doesNotMatch(text, /待核验|未核验|待你核验|AI 自记|按指令代写|旧版已确认|主人确认/);
});

test('the client does not fall back to precomputed totals', () => {
  assert.match(source, /rememberedCount\s*:\s*records\.length/);
  assert.match(source, /awaitingConfirmationCount\s*:\s*pending\.length/);
  assert.doesNotMatch(source, /data\.counts\b/);
});

function makeSettings({ autoExtract = true, autoExtractInChat = true, ready = true, llmAvailable = true, extract, locked = {} } = {}) {
  return {
    ok: true,
    settings: { semanticEnabled: false, autoExtract, autoExtractInChat },
    locked,
    capabilities: {
      semanticInstalled: false, semanticReady: false, llmAvailable,
      autoExtractReady: ready && llmAvailable && autoExtract,
      autoExtractInChatReady: ready && llmAvailable && autoExtract && autoExtractInChat,
    },
    model: { active: false, received_bytes: 0, installed_bytes: 0, total_bytes: 75657974, error: null },
    ...(extract ? { extract } : {}),
  };
}

test('an empty notebook explains direct writes, default proposals and how to opt out', () => {
  const tree = mountFixture({ data: makeOverview({ confirmed: 0, aiRecorded: 0, pending: 0 }), settings: makeSettings() });
  const guide = nodeList(tree).find((node) => hasClass(node, 'pai-guide'));
  assert.ok(guide, 'first-run guide should replace the plain empty state');
  const text = compact(textOf(guide));
  assert.match(text, /第一次用？先看这三步/);
  assert.match(text, /直接说「记住：……」，AI 会替你记下来；也可以点右上角「记一条」自己写。记好的都在「已记住」里。/);
  assert.doesNotMatch(text, /owner_directed|owner_confirmed|可信层|界面审批|按指令代写/);
  assert.match(text, /新装默认开启：每轮回复后，后台会用当前模型读这轮对话，最多挑 2 条可复用的线索放进「待你确认」。你同意才会写入；每轮会多一次模型请求，可能产生费用。/);
  assert.match(text, /记忆加密保存在这台电脑；自动提炼时，这轮对话会交给当前模型处理。/);
  assert.match(text, /提取开关、对话内提醒和离线语义模型，都能在「设置与开关」分别调整。/);
  assert.match(text, /查看设置/);
  assert.match(text, /亲手记一条/);
  assert.match(text, /看过了，收起/);
});

test('the first-run guide follows saved choices and reports an unavailable model channel', () => {
  const data = makeOverview({ confirmed: 0, aiRecorded: 0, pending: 0 });
  let guide = nodeList(mountFixture({ data, settings: makeSettings({ autoExtract: false, autoExtractInChat: false, ready: false }) }))
    .find((node) => hasClass(node, 'pai-guide'));
  assert.match(compact(textOf(guide)), /现在已关闭。可以在「设置与开关」重新打开/);
  assert.match(compact(textOf(guide)), /可能产生费用/);
  assert.doesNotMatch(compact(textOf(guide)), /暂时不会运行/);

  guide = nodeList(mountFixture({ data, settings: makeSettings({ ready: false }) }))
    .find((node) => hasClass(node, 'pai-guide'));
  assert.match(compact(textOf(guide)), /开关是开的，但当前模型通道不可用，暂时不会运行/);
});

test('the guide stays visible beside waiting proposals and stays dismissed until reopened', () => {
  const data = makeOverview({ confirmed: 2, aiRecorded: 0, pending: 1 });
  const memory = new Map();
  const storage = {
    getItem(key) { return memory.has(key) ? memory.get(key) : null; },
    setItem(key, value) { memory.set(key, String(value)); },
    removeItem(key) { memory.delete(key); },
  };
  let tree = mountFixture({ data, settings: makeSettings(), storage });
  assert.match(compact(textOf(nodeList(tree).find((node) => hasClass(node, 'pai-guide')))), /先看这三步/);
  assert.match(compact(textOf(tree)), /有 1 件事，等你点头/);
  const dismiss = nodeList(tree).find((node) => node.type === 'button' && node.props?.['aria-label'] === '收起新手指引');
  assert.ok(dismiss, 'the guide needs a persistent dismiss control');
  dismiss.props.onClick();
  assert.equal(memory.get('personalai-dsh:first-run-guide-dismissed:v1'), '1');

  tree = mountFixture({ data, settings: makeSettings(), storage });
  assert.equal(nodeList(tree).find((node) => hasClass(node, 'pai-guide')), undefined);
  assert.match(compact(textOf(tree)), /有 1 件事，等你点头/);

  const settingsTree = mountFixture({ data, tab: 'settings', settings: makeSettings(), storage });
  const reopen = nodeList(settingsTree).find((node) => node.type === 'button' && compact(textOf(node)) === '再看一次新手指引');
  assert.ok(reopen, 'settings should let the owner bring the guide back');
  reopen.props.onClick();
  assert.equal(memory.has('personalai-dsh:first-run-guide-dismissed:v1'), false);
  tree = mountFixture({ data, settings: makeSettings(), storage });
  assert.ok(nodeList(tree).find((node) => hasClass(node, 'pai-guide')));
});

test('the settings panel states the new defaults and effective capability, not just toggle positions', () => {
  const data = makeOverview({ confirmed: 0, aiRecorded: 0, pending: 0 });
  let tree = mountFixture({ data, tab: 'settings', settings: makeSettings() });
  let text = compact(textOf(tree));
  assert.match(text, /新装默认开启自动召回和自动提炼；已经保存的开关按你的选择保留，明确关掉的不会因为升级被改回去/);
  assert.match(text, /开启后，每轮回复结束会用当前模型在后台读一遍这轮对话，挑最多 2 条可复用的工作线索。每轮会多一次后台模型请求，可能产生费用，计费以你的账号账单为准；结果只进「待你确认」，你同意才会写入。/);
  assert.match(text, /记忆加密存在本机；自动提炼时，这轮对话会交给当前模型处理/);
  assert.match(text, /已开启/);
  assert.match(text, /对话里提醒/);

  tree = mountFixture({
    data,
    tab: 'settings',
    settings: makeSettings({ autoExtract: false, autoExtractInChat: false, ready: false }),
  });
  text = compact(textOf(tree));
  assert.match(text, /已关闭/);
  assert.match(text, /先开自动提炼/);
  tree = mountFixture({ data, tab: 'settings', settings: makeSettings({ ready: false }) });
  text = compact(textOf(tree));
  assert.match(text, /通道不可用/);

  tree = mountFixture({
    data, tab: 'settings',
    settings: makeSettings({
      autoExtract: false, autoExtractInChat: false, ready: false,
      locked: { autoExtract: true, autoExtractInChat: true },
    }),
  });
  const lockedText = compact(textOf(tree));
  assert.match(lockedText, /插件配置已关闭/);
  const lockedSwitches = nodeList(tree).filter((node) => node.props?.role === 'switch' && node.props?.['aria-label']?.includes('自动提炼'));
  assert.equal(lockedSwitches.length, 2);
  assert.ok(lockedSwitches.every((node) => node.props.disabled === true));
});

test('settings show extraction attempts, outcomes, last failure and the limits of cost reporting', () => {
  const data = makeOverview({ confirmed: 0, aiRecorded: 0, pending: 0 });
  let tree = mountFixture({
    data, tab: 'settings',
    settings: makeSettings({ extract: { enabled: true, in_chat: true, calls: 3, proposed: 1, skipped: 1, failures: 1, last: { status: 'failed', error: 'fixture rate limited' } } }),
  });
  let text = compact(textOf(tree));
  assert.match(text, /自动提炼运行情况/);
  assert.match(text, /本次 DSH 启动后：尝试 3 次 · 提交候选 1 条 · 失败 1 次/);
  assert.match(text, /最近一次：提炼失败，fixture rate limited/);
  assert.match(text, /不读取账号账单，也不估算 token 或费用/);

  tree = mountFixture({
    data, tab: 'settings',
    settings: makeSettings({ extract: { enabled: true, in_chat: true, calls: 2, proposed: 2, skipped: 0, failures: 0, last: { status: 'proposed', ok: true, proposed: 2 } } }),
  });
  text = compact(textOf(tree));
  assert.match(text, /最近一次：已运行，提交了 2 条线索，正在「待你确认」等你决定/);
});
