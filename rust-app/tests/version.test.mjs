import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyVersion, bumpVersion } from '../scripts/version-lib.mjs';

test('bumpVersion supports patch, minor, major and explicit versions', () => {
  assert.equal(bumpVersion('0.6.13'), '0.6.14');
  assert.equal(bumpVersion('0.6.13', 'patch'), '0.6.14');
  assert.equal(bumpVersion('0.6.13', 'minor'), '0.7.0');
  assert.equal(bumpVersion('0.6.13', 'major'), '1.0.0');
  assert.equal(bumpVersion('0.6.13', '2.5.0'), '2.5.0');
  assert.throws(() => bumpVersion('0.6', 'patch'));
  assert.throws(() => bumpVersion('0.6.13', 'beta'));
});

test('applyVersion syncs tracked files and generated APP_VERSION, check reports drift', () => {
  const repo = mkdtempSync(join(tmpdir(), 'wingethub-version-'));
  try {
    const app = join(repo, 'rust-app');
    mkdirSync(join(app, 'src-tauri'), { recursive: true });
    writeFileSync(join(repo, 'README.md'), '**Windows 10 / 11 · x64 · Türkçe · 1.0.0 önizleme**\n');
    writeFileSync(join(app, 'README.md'), '# WinGetHub 1.0.0\n');
    writeFileSync(join(app, 'package-lock.json'), JSON.stringify({
      name: 'x', version: '1.0.0', lockfileVersion: 3,
      packages: { '': { name: 'x', version: '1.0.0' }, 'node_modules/x': { version: '9.9.9' } }
    }, null, 2) + '\n');
    writeFileSync(join(app, 'src-tauri', 'Cargo.toml'), '[package]\nname = "x"\nversion = "1.0.0"\n');
    writeFileSync(join(app, 'src-tauri', 'Cargo.lock'), '[[package]]\nname = "wingethub-desktop"\nversion = "1.0.0"\n\n[[package]]\nname = "other"\nversion = "1.0.0"\n');
    writeFileSync(join(app, 'src-tauri', 'tauri.conf.json'), '{\n  "productName": "x",\n  "version": "1.0.0"\n}\n');

    const synced = applyVersion(app, '1.2.3', true);
    assert.equal(synced.mismatches.length, 0);
    assert.equal(synced.changed.length, 7);
    assert.ok(synced.changed.includes('README.md'));
    assert.ok(synced.changed.includes('rust-app/README.md'));
    assert.match(readFileSync(join(repo, 'README.md'), 'utf8'), /1\.2\.3 önizleme/);
    assert.equal(readFileSync(join(app, 'README.md'), 'utf8'), '# WinGetHub 1.2.3\n');
    const lock = JSON.parse(readFileSync(join(app, 'package-lock.json'), 'utf8'));
    assert.equal(lock.version, '1.2.3');
    assert.equal(lock.packages[''].version, '1.2.3');
    assert.equal(lock.packages['node_modules/x'].version, '9.9.9');
    assert.match(readFileSync(join(app, 'src-tauri', 'Cargo.toml'), 'utf8'), /^version = "1\.2\.3"$/m);
    const cargoLock = readFileSync(join(app, 'src-tauri', 'Cargo.lock'), 'utf8');
    assert.match(cargoLock, /name = "wingethub-desktop"\nversion = "1\.2\.3"/);
    assert.match(cargoLock, /name = "other"\nversion = "1\.0\.0"/);
    assert.match(readFileSync(join(app, 'src-tauri', 'tauri.conf.json'), 'utf8'), /"version": "1\.2\.3"/);
    assert.match(readFileSync(join(app, 'src', 'generated', 'version.ts'), 'utf8'), /APP_VERSION = "1\.2\.3"/);

    assert.deepEqual(applyVersion(app, '1.2.3', false).mismatches, []);
    assert.equal(applyVersion(app, '1.2.4', false).mismatches.length, 6);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
