#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = `Usage: node scripts/check-release.mjs [options]

Check GitHub Release assets, npm package and DSH marketplace sync for one version.

Options:
  --version <ver>      Version to check (default: packages/personalai-dsh/package.json version)
  --repo-root <dir>    Repository root (default: parent of scripts/)
  --github-token <tok> GitHub token for API requests (default: GITHUB_TOKEN, GH_TOKEN or ~/.git-credentials; never printed)
  --base-url <url>     Override GitHub/raw/npm base URLs for local testing (paths: /ghapi, /ghraw, /npm)
  --json               Print a single JSON report
  --strict             Exit 1 when any channel is not fully synced (default: exit 0 for a completed check)
  -h, --help           Show this help
`;

function parseArgs(argv) {
  const opts = { strict: false, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--strict') opts.strict = true;
    else if (a === '--version') opts.version = argv[++i];
    else if (a === '--repo-root') opts.repoRoot = argv[++i];
    else if (a === '--github-token') opts.githubToken = argv[++i];
    else if (a === '--base-url') opts.baseUrl = argv[++i].replace(/\/+$/, '');
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function findFile(root, filename) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const p = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const hit = findFile(p, filename);
      if (hit) return hit;
    } else if (entry.name === filename) {
      return p;
    }
  }
  return null;
}

function extractCoreSha(tgzBytes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pai-relcheck-x-'));
  try {
    const tgzPath = path.join(dir, 'pkg.tgz');
    fs.writeFileSync(tgzPath, tgzBytes);
    execFileSync('tar', ['-xzf', tgzPath, '-C', dir], { stdio: 'pipe' });
    const corePath = findFile(dir, 'personalai-core.exe');
    if (!corePath) throw new Error('personalai-core.exe not found inside tarball');
    return sha256Hex(fs.readFileSync(corePath));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function readGithubToken(explicit) {
  if (explicit) return explicit;
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  const credFile = path.join(os.homedir(), '.git-credentials');
  if (fs.existsSync(credFile)) {
    for (const line of fs.readFileSync(credFile, 'utf-8').split(/\r?\n/)) {
      try {
        const u = new URL(line.trim());
        if (u.hostname.endsWith('github.com') && u.password) return decodeURIComponent(u.password);
      } catch {
        // skip non-URL lines
      }
    }
  }
  return null;
}

async function fetchJson(url, token) {
  const headers = { 'User-Agent': 'personalai-release-check' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GET ${new URL(url).pathname} -> HTTP ${res.status}`);
  return res.json();
}

async function fetchBytes(url, token) {
  const headers = { 'User-Agent': 'personalai-release-check' };
  if (token && url.includes('api.github.com')) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GET download -> HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function parseTarballFromYaml(text) {
  const m = /^[ \t]*tarball:[ \t]*(\S+)[ \t]*$/m.exec(text);
  return m ? m[1].replace(/^['"]|['"]$/g, '') : null;
}

async function checkGithub(ghApi, version, token) {
  const rel = await fetchJson(`${ghApi}/repos/Mayse27/personal-ai-memory/releases/tags/v${version}`, token);
  const byName = new Map((rel.assets || []).map((a) => [a.name, a]));
  const expectedNames = [
    'personalai-dsh.tgz',
    'personalai-dsh.tgz.sha256',
    `PersonalAI-Setup-${version}.exe`,
    `PersonalAI-Setup-${version}.exe.sha256`,
    'SHA256SUMS.txt',
  ];
  const missingAssets = expectedNames.filter((n) => !byName.has(n));
  const tgzAsset = byName.get('personalai-dsh.tgz');
  const sumAsset = byName.get('personalai-dsh.tgz.sha256');
  let tgzSha256 = null;
  let tgzSha256MatchesFile = false;
  let coreSha256 = null;
  if (tgzAsset) {
    const tgzBytes = await fetchBytes(tgzAsset.browser_download_url, token);
    tgzSha256 = sha256Hex(tgzBytes);
    if (tgzAsset.digest) {
      tgzSha256MatchesFile = tgzAsset.digest.replace(/^sha256:/, '') === tgzSha256;
    }
    if (sumAsset) {
      const sumText = (await fetchBytes(sumAsset.browser_download_url, token)).toString('utf-8');
      const m = /^([0-9a-fA-F]{64})\s+/m.exec(sumText);
      if (m) {
        const sumOk = m[1].toLowerCase() === tgzSha256;
        tgzSha256MatchesFile = tgzSha256MatchesFile && sumOk;
      } else {
        tgzSha256MatchesFile = false;
      }
    }
    coreSha256 = extractCoreSha(tgzBytes);
  }
  const ok = missingAssets.length === 0 && tgzSha256MatchesFile && Boolean(coreSha256);
  return {
    ok,
    tag: rel.tag_name,
    url: rel.html_url,
    assetCount: (rel.assets || []).length,
    missingAssets,
    tarballSha256: tgzSha256,
    tarballDigestMatches: tgzSha256MatchesFile,
    coreSha256,
  };
}

async function checkNpm(npmBase, version, expectedCoreSha) {
  const packument = await fetchJson(`${npmBase}/personalai-dsh`, null);
  const verMeta = packument.versions ? packument.versions[version] : null;
  const latest = packument['dist-tags'] ? packument['dist-tags'].latest : null;
  if (!verMeta || !verMeta.dist || !verMeta.dist.tarball) {
    return { ok: false, published: false, latest, latestMatches: latest === version, coreMatchesRelease: false, error: 'version missing on npm' };
  }
  const tgzBytes = await fetchBytes(verMeta.dist.tarball, null);
  const coreSha = extractCoreSha(tgzBytes);
  const coreMatchesRelease = Boolean(expectedCoreSha) && coreSha === expectedCoreSha;
  const latestMatches = latest === version;
  return {
    ok: coreMatchesRelease && latestMatches,
    published: true,
    version,
    latest,
    latestMatches,
    coreSha256: coreSha,
    coreMatchesRelease,
  };
}

async function checkMarket(ghRaw, ghApi, repoRoot, version, token) {
  const expectedFragment = `/releases/download/v${version}/personalai-dsh.tgz`;
  const localYmlPath = path.join(repoRoot, 'docs', 'marketplace', 'personalai-dsh-entry.yml');
  let localTarball = null;
  if (fs.existsSync(localYmlPath)) {
    localTarball = parseTarballFromYaml(fs.readFileSync(localYmlPath, 'utf-8'));
  }
  const localTarballMatches = Boolean(localTarball && localTarball.includes(expectedFragment));

  let upstreamTarball = null;
  let upstreamTarballMatches = false;
  try {
    const rawRes = await fetch(`${ghRaw}/awesome-dsh-plugin/awesome-dsh-plugin/main/data/plugins/Mayse27__personal-ai-memory--packages-personalai-dsh.yml`, { signal: AbortSignal.timeout(15000) });
    if (!rawRes.ok) throw new Error(`HTTP ${rawRes.status}`);
    const rawText = await rawRes.text();
    upstreamTarball = parseTarballFromYaml(rawText);
    upstreamTarballMatches = Boolean(upstreamTarball && upstreamTarball.includes(expectedFragment));
  } catch (err) {
    upstreamTarball = `fetch-error: ${err.message}`;
  }

  let upstreamPr = null;
  try {
    const prs = await fetchJson(`${ghApi}/repos/awesome-dsh-plugin/awesome-dsh-plugin/pulls?state=all&per_page=30`, token);
    const matched = (prs || [])
      .filter((p) => ((p.title || '').includes('personal-ai-memory') || (p.body || '').includes('personal-ai-memory')))
      .sort((a, b) => b.number - a.number);
    const pr = matched[0];
    if (pr) {
      upstreamPr = {
        number: pr.number,
        state: pr.state,
        mergedAt: (pr.pull_request && pr.pull_request.merged_at) || null,
        url: pr.html_url,
      };
    }
  } catch (err) {
    upstreamPr = { error: err.message };
  }

  const ok = localTarballMatches && upstreamTarballMatches;
  return {
    ok,
    localTarball,
    localTarballMatches,
    upstreamTarball,
    upstreamTarballMatches,
    upstreamPr,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP);
    return 0;
  }
  const scriptRepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const repoRoot = path.resolve(opts.repoRoot || scriptRepoRoot);
  const pkgPath = path.join(repoRoot, 'packages', 'personalai-dsh', 'package.json');
  const version = opts.version || JSON.parse(fs.readFileSync(pkgPath, 'utf-8')).version;
  const ghApi = opts.baseUrl ? `${opts.baseUrl}/ghapi` : 'https://api.github.com';
  const ghRaw = opts.baseUrl ? `${opts.baseUrl}/ghraw` : 'https://raw.githubusercontent.com';
  const npmBase = opts.baseUrl ? `${opts.baseUrl}/npm` : 'https://registry.npmjs.org';
  const token = readGithubToken(opts.githubToken);

  try {
    const github = await checkGithub(ghApi, version, token);
    const npm = await checkNpm(npmBase, version, github.coreSha256);
    const market = await checkMarket(ghRaw, ghApi, repoRoot, version, token);
    const allOk = github.ok && npm.ok && market.ok;
    const report = { ok: allOk, version, github, npm, market };

    if (opts.json) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      const mark = (b) => (b ? 'OK' : 'PENDING/FAIL');
      process.stdout.write(`Release check for ${version}\n`);
      process.stdout.write(`  GitHub:      ${mark(github.ok)} (assets=${github.assetCount}, missing=${github.missingAssets.length}, digestMatch=${github.tarballDigestMatches})\n`);
      process.stdout.write(`  npm:         ${mark(npm.ok)} (published=${npm.published}, latest=${npm.latest}, coreMatch=${npm.coreMatchesRelease})\n`);
      process.stdout.write(`  Marketplace: ${mark(market.ok)} (upstreamTarball=${market.upstreamTarballMatches}, PR=${market.upstreamPr ? `${market.upstreamPr.number || '?'} ${market.upstreamPr.state || ''}` : 'none'})\n`);
      if (market.upstreamPr && market.upstreamPr.url) process.stdout.write(`    PR: ${market.upstreamPr.url}\n`);
    }
    return opts.strict && !allOk ? 1 : 0;
  } catch (err) {
    const report = { ok: false, version, error: String(err && err.message ? err.message : err) };
    if (opts.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    else process.stderr.write(`Release check failed: ${report.error}\n`);
    return 2;
  }
}

main().then((code) => {
  process.exitCode = code;
});
