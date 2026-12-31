import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

export function bumpVersion(version, part = 'patch') {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error('Geçersiz sürüm: ' + version);
  if (/^\d+\.\d+\.\d+$/.test(part)) return part;
  const [major, minor, patch] = match.slice(1).map(Number);
  if (part === 'major') return `${major + 1}.0.0`;
  if (part === 'minor') return `${major}.${minor + 1}.0`;
  if (part === 'patch') return `${major}.${minor}.${patch + 1}`;
  throw new Error('Bilinmeyen sürüm parçası: ' + part);
}

function replaceOnce(path, text, pattern, replacement) {
  if (!pattern.test(text)) throw new Error('Sürüm alanı bulunamadı: ' + path);
  return text.replace(pattern, replacement);
}

export function applyVersion(root, version, write = true) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Geçersiz sürüm: ' + version);
  const repoRoot = dirname(root);
  const display = path => relative(repoRoot, path).replaceAll('\\', '/');
  const plans = [];

  const plan = (path, transform) => {
    if (!existsSync(path)) return;
    const current = readFileSync(path, 'utf8');
    plans.push({ path, current, next: transform(current) });
  };

  plan(resolve(root, 'package-lock.json'), text => {
    let count = 0;
    const next = text.replace(/("version"\s*:\s*")[^"]+(")/g, (all, before, after) => {
      count++;
      return count <= 2 ? before + version + after : all;
    });
    if (!count) throw new Error('package-lock.json içinde sürüm alanı bulunamadı.');
    return next;
  });
  plan(resolve(root, 'src-tauri', 'Cargo.toml'), text =>
    replaceOnce('Cargo.toml', text, /^version\s*=\s*"[^"]+"/m, `version = "${version}"`));
  plan(resolve(root, 'src-tauri', 'Cargo.lock'), text =>
    replaceOnce('Cargo.lock', text, /(name = "wingethub-desktop"\r?\nversion = ")[^"]+(")/, `$1${version}$2`));
  plan(resolve(root, 'src-tauri', 'tauri.conf.json'), text =>
    replaceOnce('tauri.conf.json', text, /("version"\s*:\s*")[^"]+(")/, `$1${version}$2`));
  plan(resolve(repoRoot, 'README.md'), text =>
    replaceOnce('README.md', text, /\*\*Windows 10 \/ 11 · x64 · Türkçe · [^*]+ önizleme\*\*/, `**Windows 10 / 11 · x64 · Türkçe · ${version} önizleme**`));
  plan(resolve(root, 'README.md'), text =>
    replaceOnce('rust-app/README.md', text, /^# WinGetHub [^\r\n]+/m, `# WinGetHub ${version}`));

  const changed = [];
  const mismatches = [];
  for (const item of plans) {
    if (item.current === item.next) continue;
    if (write) writeFileSync(item.path, item.next, 'utf8');
    changed.push(display(item.path));
    if (!write) mismatches.push(display(item.path));
  }

  if (write) {
    const generated = resolve(root, 'src', 'generated', 'version.ts');
    const contents = `// Generated from package.json by scripts/version.mjs; do not edit.\nexport const APP_VERSION = "${version}";\n`;
    if (!existsSync(generated) || readFileSync(generated, 'utf8') !== contents) {
      mkdirSync(dirname(generated), { recursive: true });
      writeFileSync(generated, contents, 'utf8');
      changed.push(display(generated));
    }
  }
  return { changed, mismatches };
}
