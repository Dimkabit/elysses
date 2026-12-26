// Inlines assets/css/critical.css into the <head> of every static page and
// switches the full stylesheet to the single async bundle
// (assets/css/elysees.bundle.css, built by scripts/build-css.mjs).
//
// Usage: node scripts/build-css.mjs && node scripts/inject-critical.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const criticalFile = join(root, 'assets', 'css', 'critical.css');
const pages = ['index.html', 'index2.html', 'index-ar.html', 'index-pl.html', 'index-ru.html'];

// Compact CSS for inlining: drop comments, collapse whitespace
const compact = (css) => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s*([{}:;,>])\s*/g, '$1')
  .replace(/;}/g, '}')
  .replace(/\s+/g, ' ')
  .trim();

// @font-face rules come first so the first paint uses the self-hosted fonts:
// fonts.css lives in assets/css/ (url("../fonts/...")), inline <style> lives in
// the page at the site root → rewrite to url("assets/fonts/...").
const fontsCss = readFileSync(join(root, 'assets', 'css', 'fonts.css'), 'utf8');
const fontsInline = compact(fontsCss).replace(/\.\.\/fonts\//g, 'assets/fonts/');

let critical = compact(readFileSync(criticalFile, 'utf8'));
critical = critical.replace(/\{\{IMG\}\}/g, 'assets/img/');
critical = `${fontsInline}${critical}`;
if (critical.includes('</style')) throw new Error('critical css must not contain </style>');

const styleTag = `<style id="elysees-critical">${critical}</style>`;

const block = `  <!-- Critical first-screen styles (header + hero): inlined for instant first paint,
       including the hero background and the backdrop-filter glass.
       Source: assets/css/critical.css — rebuild: node scripts/inject-critical.mjs -->
  <!-- critical:start -->
  ${styleTag}
  <!-- critical:end -->

  <!-- Full stylesheet: one bundle built from tokens → base → components → sections → rtl
       (node scripts/build-css.mjs). Loaded without blocking the first paint; <noscript> fallback. -->
  <link rel="preload" href="assets/css/elysees.bundle.css" as="style" onload="this.onload=null;this.rel='stylesheet'">
  <noscript><link rel="stylesheet" href="assets/css/elysees.bundle.css"></noscript>
`;

const legacy = /[ \t]*<!-- Styles:[^\n]*-->\r?\n[ \t]*<link rel="stylesheet" href="assets\/css\/main\.css">\r?\n/;
const marked = /[ \t]*<!-- critical:start -->[\s\S]*?<\/noscript>\r?\n/;

for (const page of pages) {
  const file = join(root, page);
  if (!existsSync(file)) { console.log('skip (missing)', page); continue; }
  let html = readFileSync(file, 'utf8');
  if (marked.test(html)) {
    html = html.replace(marked, block);
  } else if (legacy.test(html)) {
    html = html.replace(legacy, block);
  } else {
    console.log('NO ANCHOR in', page);
    continue;
  }
  writeFileSync(file, html, 'utf8');
  console.log('critical inlined →', page, `(${styleTag.length} chars)`);
}
