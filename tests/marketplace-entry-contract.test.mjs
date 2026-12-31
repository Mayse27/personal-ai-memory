import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const entryPath = new URL('../docs/marketplace/personalai-dsh-entry.yml', import.meta.url);
const packagePath = new URL('../packages/personalai-dsh/package.json', import.meta.url);
const entry = readFileSync(fileURLToPath(entryPath), 'utf8');
const plugin = JSON.parse(readFileSync(fileURLToPath(packagePath), 'utf8'));

test('marketplace entry installs an immutable tarball for the package version', () => {
  const tarball = entry.match(/^tarball:\s*["']?([^"'\s]+)["']?\s*$/m)?.[1];
  assert.ok(tarball, 'marketplace entry must declare a tarball URL');
  const pinned = tarball.match(
    /^https:\/\/github\.com\/Mayse27\/personal-ai-memory\/releases\/download\/v(\d+\.\d+\.\d+)\/personalai-dsh\.tgz$/,
  );
  assert.ok(pinned, 'tarball must use the immutable versioned GitHub Release asset URL');
  assert.doesNotMatch(tarball, /\/releases\/(?:latest|download\/latest)\//);
  assert.equal(pinned[1], plugin.version, 'marketplace tarball version must match the plugin version');
});

test('marketplace metadata has no mutable latest-release download link', () => {
  assert.doesNotMatch(entry, /\/releases\/(?:latest\/download|download\/latest)\//);
});
