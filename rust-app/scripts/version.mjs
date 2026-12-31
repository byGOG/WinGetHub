#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyVersion, bumpVersion } from './version-lib.mjs';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packagePath = resolve(appRoot, 'package.json');
const command = process.argv[2] ?? 'sync';

function packageVersion() {
  return JSON.parse(readFileSync(packagePath, 'utf8')).version;
}

function writePackageVersion(version) {
  const raw = readFileSync(packagePath, 'utf8');
  const pattern = /("version"\s*:\s*")[^"]+(")/;
  if (!pattern.test(raw)) throw new Error('package.json içinde sürüm alanı bulunamadı.');
  writeFileSync(packagePath, raw.replace(pattern, `$1${version}$2`), 'utf8');
}

try {
  if (command === 'bump') {
    const current = packageVersion();
    const next = bumpVersion(current, process.argv[3] ?? 'patch');
    writePackageVersion(next);
    const result = applyVersion(appRoot, next, true);
    console.log(`Version bumped ${current} -> ${next}`);
    for (const file of result.changed) console.log('updated: ' + file);
  } else if (command === 'sync' || command === 'check') {
    const version = packageVersion();
    if (command === 'check') {
      const result = applyVersion(appRoot, version, false);
      if (result.mismatches.length) {
        console.error(`Version mismatch (${version}): ${result.mismatches.join(', ')}`);
        process.exitCode = 1;
      } else {
        console.log(`Version ${version} is in sync.`);
      }
    } else {
      const result = applyVersion(appRoot, version, true);
      console.log(`Version ${version} synced.`);
      for (const file of result.changed) console.log('updated: ' + file);
    }
  } else {
    console.error('Kullanım: node scripts/version.mjs [sync|check|bump [patch|minor|major|x.y.z]]');
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
