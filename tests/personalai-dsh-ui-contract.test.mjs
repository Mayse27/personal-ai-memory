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
    const window = { __ModuleLoader__: { load(value) { definition = value; } } };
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

function makeRecord(index, trust = 'user_confirmed') {
  const confirmed = trust === 'user_confirmed';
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
  assert.doesNotMatch(source, /待核验|未核验|待你核验/);
});

test('AI-recorded provenance is labeled without turning into waiting proposals; real pending proposals are counted separately', () => {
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
  assert.equal(recordTexts.filter((text) => /AI 自记/.test(text)).length, 2);
  assert.equal(recordTexts.filter((text) => /标为已确认/.test(text)).length, 2);
  assert.ok(recordTexts.every((text) => !/待你确认|待核验|未核验/.test(text)), 'source trust is not an approval state');
});

test('data view uses the same totals and names AI provenance only as a source', () => {
  const data = makeOverview({ confirmed: 57, aiRecorded: 6, pending: 0 });
  const tree = mountFixture({ data, tab: 'data' });
  const text = compact(textOf(tree));
  assert.match(text, /当前有 63 条已记住的记忆可导出（其中 6 条由 AI 自记）（回收站里的不导出）/);
  assert.doesNotMatch(text, /待核验|未核验|待你核验|6 条.*(等|待).*确认/);
});

test('the client does not fall back to precomputed totals', () => {
  assert.match(source, /rememberedCount\s*:\s*records\.length/);
  assert.match(source, /awaitingConfirmationCount\s*:\s*pending\.length/);
  assert.doesNotMatch(source, /data\.counts\b/);
});
