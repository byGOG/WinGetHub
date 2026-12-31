import test from 'node:test';
import assert from 'node:assert/strict';
import { isNewerVersion, latestRelease, parseVersion } from '../src/update.ts';

test('update version comparison is numeric and ignores invalid tags', () => {
  assert.deepEqual(parseVersion('v0.6.15'), [0, 6, 15]);
  assert.equal(parseVersion('latest'), null);
  assert.equal(isNewerVersion('v0.6.15', '0.6.14'), true);
  assert.equal(isNewerVersion('0.7.0', '0.6.14'), true);
  assert.equal(isNewerVersion('1.0.0', '0.6.14'), true);
  assert.equal(isNewerVersion('0.6.9', '0.6.14'), false);
  assert.equal(isNewerVersion('0.6.14', '0.6.14'), false);
  assert.equal(isNewerVersion('0.6.13', '0.6.14'), false);
  assert.equal(isNewerVersion('v0.6.15', 'not-a-version'), false);
});

test('latestRelease validates GitHub release payload', () => {
  assert.deepEqual(latestRelease({
    tag_name: 'v0.6.15',
    html_url: 'https://github.com/byGOG/WinGetHub/releases/tag/v0.6.15',
    draft: false,
    prerelease: false
  }), { version: '0.6.15', url: 'https://github.com/byGOG/WinGetHub/releases/tag/v0.6.15' });
  assert.equal(latestRelease({ tag_name: 'bad-tag' }), null);
  assert.equal(latestRelease({ tag_name: 'v0.6.15', draft: true }), null);
  assert.equal(latestRelease(null), null);
  assert.equal(latestRelease({ tag_name: 'v0.6.15', html_url: 'https://example.org/x' }).url,
    'https://github.com/byGOG/WinGetHub/releases/latest');
});
