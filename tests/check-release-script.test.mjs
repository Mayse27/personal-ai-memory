import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = path.join(repoRoot, 'scripts', 'check-release.mjs');
const SECRET_TOKEN = 'test-secret-token-should-never-appear';

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function makeCoreTgz(tmpDir, name, coreBytes) {
  const srcDir = path.join(tmpDir, `${name}-src`);
  fs.mkdirSync(path.join(srcDir, 'package', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(srcDir, 'package', 'bin', 'personalai-core.exe'), coreBytes);
  fs.writeFileSync(path.join(srcDir, 'package', 'package.json'), JSON.stringify({ name: 'personalai-dsh', version: '1.2.1' }));
  const tgzPath = path.join(tmpDir, `${name}.tgz`);
  execFileSync('tar', ['-czf', tgzPath, '-C', path.join(srcDir, 'package'), 'package.json', 'bin'], { stdio: 'pipe' });
  return fs.readFileSync(tgzPath);
}

async function startMockServer(mode) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pai-relcheck-'));
  const coreBytes = Buffer.from(`core-binary-${mode}-payload`);
  const npmCoreBytes = mode === 'core-mismatch' ? Buffer.from('tampered-core-binary') : coreBytes;
  const ghTgz = makeCoreTgz(tmpDir, 'gh', coreBytes);
  const npmTgz = makeCoreTgz(tmpDir, 'npm', npmCoreBytes);
  const setupBytes = Buffer.from('fake-installer-binary');
  const sums = `${sha256(ghTgz)}  personalai-dsh.tgz\n${sha256(setupBytes)}  PersonalAI-Setup-1.2.1.exe\n`;

  const files = {
    'personalai-dsh.tgz': ghTgz,
    'personalai-dsh.tgz.sha256': Buffer.from(`${sha256(ghTgz)}  personalai-dsh.tgz\n`),
    'PersonalAI-Setup-1.2.1.exe': setupBytes,
    'PersonalAI-Setup-1.2.1.exe.sha256': Buffer.from(`${sha256(setupBytes)}  PersonalAI-Setup-1.2.1.exe\n`),
    'SHA256SUMS.txt': Buffer.from(sums),
  };

  let origin = '';
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, origin);
    const sendJson = (obj, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    if (u.pathname.startsWith('/ghapi/repos/Mayse27/personal-ai-memory/releases/tags/')) {
      const tag = u.pathname.split('/').pop();
      const names = Object.keys(files);
      sendJson({
        tag_name: tag,
        html_url: `https://github.com/Mayse27/personal-ai-memory/releases/tag/${tag}`,
        assets: names.map((n) => ({
          name: n,
          size: files[n].length,
          digest: `sha256:${sha256(files[n])}`,
          browser_download_url: `${origin}/dl/${encodeURIComponent(n)}`,
        })),
      });
      return;
    }
    if (u.pathname.startsWith('/dl/')) {
      const name = decodeURIComponent(u.pathname.slice('/dl/'.length));
      if (!files[name]) {
        sendJson({ message: 'not found' }, 404);
        return;
      }
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      res.end(files[name]);
      return;
    }
    if (u.pathname.startsWith('/ghraw/awesome-dsh-plugin/awesome-dsh-plugin/')) {
      const tarball = mode === 'market-pending'
        ? 'https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.0/personalai-dsh.tgz'
        : 'https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.1/personalai-dsh.tgz';
      res.writeHead(200, { 'content-type': 'text/yaml' });
      res.end(`name: Mayse27/personal-ai-memory#personalai-dsh\nversion: 1.2.1\ntarball: ${tarball}\n`);
      return;
    }
    if (u.pathname === '/ghapi/repos/awesome-dsh-plugin/awesome-dsh-plugin/pulls') {
      if (mode === 'market-pending') {
        sendJson([
          {
            number: 28854,
            state: 'open',
            title: 'chore: bump personal-ai-memory to v1.2.1',
            body: 'personal-ai-memory update',
            html_url: 'https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/28854',
            head: { ref: 'update-personalai-v1.2.1', label: 'Mayse27:update-personalai-v1.2.1' },
            pull_request: { merged_at: null },
          },
        ]);
      } else {
        sendJson([
          {
            number: 28854,
            state: 'closed',
            title: 'chore: bump personal-ai-memory to v1.2.1',
            body: 'personal-ai-memory update',
            html_url: 'https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/28854',
            head: { ref: 'update-personalai-v1.2.1', label: 'Mayse27:update-personalai-v1.2.1' },
            pull_request: { merged_at: '2027-01-01T10:00:00Z' },
          },
        ]);
      }
      return;
    }
    if (u.pathname === '/npm/personalai-dsh') {
      sendJson({
        name: 'personalai-dsh',
        'dist-tags': { latest: '1.2.1' },
        versions: {
          '1.2.1': {
            version: '1.2.1',
            dist: { tarball: `${origin}/npm-tgz/personalai-dsh-1.2.1.tgz` },
          },
        },
      });
      return;
    }
    if (u.pathname === '/npm-tgz/personalai-dsh-1.2.1.tgz') {
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      res.end(npmTgz);
      return;
    }
    sendJson({ message: `unhandled ${u.pathname}` }, 404);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;

  return {
    origin,
    close: () => new Promise((resolve) => {
      server.close(() => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        resolve();
      });
      server.closeAllConnections();
    }),
  };
}

function runScript(args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const cleanEnv = { ...process.env };
    for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) delete cleanEnv[k];
    const child = spawn(process.execPath, [scriptPath, ...args], {
      timeout: 60000,
      env: { ...cleanEnv, NO_PROXY: '127.0.0.1,localhost', ...extraEnv },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf-8').on('data', (d) => { stdout += d; });
    child.stderr.setEncoding('utf-8').on('data', (d) => { stderr += d; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ status: code, stdout, stderr }));
  });
}

test('check-release.mjs --help documents --json, --strict and --version', async () => {
  const r = await runScript(['--help']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /--json/);
  assert.match(r.stdout, /--strict/);
  assert.match(r.stdout, /--version/);
});

test('reports all three channels ok when GitHub, npm and marketplace match the version', async (t) => {
  const mock = await startMockServer('ok');
  t.after(() => mock.close());
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pai-reporoot-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tmpRoot, 'packages', 'personalai-dsh'), { recursive: true });
  fs.mkdirSync(path.join(tmpRoot, 'docs', 'marketplace'), { recursive: true });
  fs.writeFileSync(path.join(tmpRoot, 'packages', 'personalai-dsh', 'package.json'), JSON.stringify({ name: 'personalai-dsh', version: '1.2.1' }));
  fs.writeFileSync(path.join(tmpRoot, 'docs', 'marketplace', 'personalai-dsh-entry.yml'), 'tarball: https://github.com/Mayse27/personal-ai-memory/releases/download/v1.2.1/personalai-dsh.tgz\n');

  const r = await runScript([
    '--json', '--strict', '--version', '1.2.1',
    '--base-url', mock.origin, '--repo-root', tmpRoot,
    '--github-token', SECRET_TOKEN,
  ]);
  assert.ok(!r.stdout.includes(SECRET_TOKEN), 'token must not appear in output');
  assert.ok(!r.stderr.includes(SECRET_TOKEN), 'token must not appear in stderr');
  assert.equal(r.status, 0, `stdout=${r.stdout}\nstderr=${r.stderr}`);
  const data = JSON.parse(r.stdout);
  assert.equal(data.ok, true);
  assert.equal(data.version, '1.2.1');
  assert.equal(data.github.ok, true);
  assert.equal(data.npm.ok, true);
  assert.equal(data.market.ok, true);
});

test('surfaces pending marketplace merge without failing non-strict, fails strict run', async (t) => {
  const mock = await startMockServer('market-pending');
  t.after(() => mock.close());
  const baseArgs = ['--json', '--version', '1.2.1', '--base-url', mock.origin, '--repo-root', repoRoot];

  const nonStrict = await runScript(baseArgs);
  assert.equal(nonStrict.status, 0, nonStrict.stderr);
  const d1 = JSON.parse(nonStrict.stdout);
  assert.equal(d1.github.ok, true);
  assert.equal(d1.npm.ok, true);
  assert.equal(d1.market.ok, false);
  assert.equal(d1.market.upstreamPr.state, 'open');

  const strict = await runScript([...baseArgs, '--strict']);
  assert.equal(strict.status, 1);
  const d2 = JSON.parse(strict.stdout);
  assert.equal(d2.ok, false);
  assert.equal(d2.market.ok, false);
});

test('flags npm tarball whose bundled core differs from GitHub release tarball', async (t) => {
  const mock = await startMockServer('core-mismatch');
  t.after(() => mock.close());
  const r = await runScript(['--json', '--version', '1.2.1', '--base-url', mock.origin, '--repo-root', repoRoot]);
  assert.equal(r.status, 0, r.stderr);
  const data = JSON.parse(r.stdout);
  assert.equal(data.github.ok, true);
  assert.equal(data.npm.ok, false);
  assert.equal(data.npm.coreMatchesRelease, false);
});
