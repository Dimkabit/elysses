// Rebuilds the CSS bundle and copies the shared front-end assets from the
// static build (./assets) into the WordPress theme
// (./wordpress/elysees-dream-beach/assets).
//
// Run after editing CSS, JS or images:  node scripts/sync-assets.mjs
// (If assets/css/critical.css changed, also run: node scripts/inject-critical.mjs)
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// 1. Fresh single-file stylesheet from the modular sources
execFileSync(process.execPath, [join(root, 'scripts', 'build-css.mjs')], { stdio: 'inherit' });

// 2. Copy assets into the theme
const source = join(root, 'assets');
const target = join(root, 'wordpress', 'elysees-dream-beach', 'assets');

for (const dir of ['css', 'js', 'img', 'fonts']) {
  const from = join(source, dir);
  const to = join(target, dir);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  console.log(`synced assets/${dir} → wordpress/elysees-dream-beach/assets/${dir}`);
}
