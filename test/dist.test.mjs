// Guards the shipped store packages against drifting from current source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PY = process.env.QUIET_LINK_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
function zipMember(archive, member) {
  return execFileSync(PY, ['-c',
    'import zipfile,sys;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]))',
    archive, member]);
}
function zipNames(archive) {
  return JSON.parse(execFileSync(PY, ['-c',
    'import json,zipfile,sys;print(json.dumps(zipfile.ZipFile(sys.argv[1]).namelist()))',
    archive], { encoding: 'utf8' }));
}
const CHROME_FILES = [
  'manifest.json', 'background.js', 'popup.html', 'popup.js',
  'core/link.js', 'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png', 'LICENSE',
];
test('Chrome Web Store ZIP matches current source', () => {
  assert.deepEqual(zipNames('dist/quiet-link-1.0.0.zip').sort(), [...CHROME_FILES].sort(),
    'Chrome ZIP must contain exactly the reviewed payload');
  for (const f of CHROME_FILES) {
    assert.deepEqual(zipMember('dist/quiet-link-1.0.0.zip', f), readFileSync(f), f + ' stale in ZIP');
  }
});
const FX_FILES = CHROME_FILES.filter(f => f !== 'manifest.json');
test('Firefox XPI payload matches current source', () => {
  assert.deepEqual(zipNames('dist/quiet-link-1.0.0-fx.xpi').sort(), [...CHROME_FILES].sort(),
    'Firefox XPI must contain exactly the reviewed payload');
  for (const f of FX_FILES) {
    assert.deepEqual(zipMember('dist/quiet-link-1.0.0-fx.xpi', f), readFileSync(f), f + ' stale in XPI');
  }
});
test('Firefox XPI manifest is the reviewed MV3 manifest (semantic equality)', () => {
  const packed = JSON.parse(zipMember('dist/quiet-link-1.0.0-fx.xpi', 'manifest.json').toString());
  const source = JSON.parse(readFileSync('firefox_manifest.json', 'utf8'));
  assert.deepEqual(packed, source);
  assert.equal(packed.manifest_version, 3);
});
