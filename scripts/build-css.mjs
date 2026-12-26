// Builds assets/css/elysees.bundle.css from assets/css/main.css by inlining
// every local @import (tokens → base → components → sections → rtl).
// One render-friendly file instead of a chain of 17 requests.
//
// Usage: node scripts/build-css.mjs   (then: node scripts/sync-assets.mjs)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cssDir = join(root, 'assets', 'css');
const entry = join(cssDir, 'main.css');
const outFile = join(cssDir, 'elysees.bundle.css');

const IMPORT_RE = /@import\s+url\(\s*["']?([^"')]+)["']?\s*\)\s*;/g;
const URL_RE = /url\(\s*(["']?)([^"')]+)\1\s*\)/g;
const seen = new Set();

// Rebase relative url(...) references from the source file's folder to the bundle's folder (assets/css)
function rebaseUrls(css, fromDir) {
  return css.replace(URL_RE, (match, quote, target) => {
    const clean = target.trim();
    if (/^(data:|https?:|\/\/|\/|#|var\()/i.test(clean)) return match;
    const [pathPart, suffix = ''] = clean.split(/(?=[?#])/);
    const abs = resolve(fromDir, pathPart);
    let rel = relative(cssDir, abs).replace(/\\/g, '/');
    if (!rel.startsWith('.')) rel = `./${rel}`;
    return `url(${quote}${rel}${suffix}${quote})`;
  });
}

function inline(file, depth = 0) {
  const abs = resolve(file);
  if (!existsSync(abs)) {
    throw new Error(`@import not found: ${relative(root, abs)}`);
  }
  if (seen.has(abs)) return '';
  seen.add(abs);

  const pad = '  '.repeat(depth);
  const name = relative(cssDir, abs).replace(/\\/g, '/');
  const source = readFileSync(abs, 'utf8');
  let body = source.replace(IMPORT_RE, (_, target) => {
    const child = resolve(dirname(abs), target);
    return `\n${inline(child, depth + 1)}\n`;
  });
  body = rebaseUrls(body, dirname(abs));
  return `${pad}/* ===== ${name} ===== */\n${body.trim()}\n`;
}

let bundle = inline(entry);
bundle = bundle.replace(IMPORT_RE, '');
const stamp = new Date().toISOString().slice(0, 10);
const header = `/*! Elysees Dream Beach Hotel — bundled stylesheet (built from assets/css/main.css on ${stamp}).\n    Do not edit directly: edit the sources and run \`node scripts/build-css.mjs\`. */\n\n`;
writeFileSync(outFile, header + bundle, 'utf8');

const kb = (Buffer.byteLength(header + bundle, 'utf8') / 1024).toFixed(1);
console.log(`built assets/css/elysees.bundle.css — ${kb} KB, ${seen.size} source files`);
