// Downloads the site fonts from Google Fonts and self-hosts them:
//   assets/fonts/*.woff2  — font files (unique per family / weight / subset)
//   assets/css/fonts.css  — @font-face rules with local ../fonts/... URLs and unicode-range
//
// Families: Funnel Display 400, Funnel Sans 400/500, Manrope 600/700,
//           IBM Plex Sans Arabic 400/500/600/700 (RTL / Arabic pages).
// Run: node scripts/fetch-fonts.mjs
// After it: node scripts/build-css.mjs / inject-critical.mjs / sync-assets.mjs.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontsDir = join(root, 'assets', 'fonts');
const cssFile = join(root, 'assets', 'css', 'fonts.css');

const GF_URL = 'https://fonts.googleapis.com/css2?family=Funnel+Display:wght@400&family=Funnel+Sans:wght@400;500&family=Manrope:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const res = await fetch(GF_URL, { headers: { 'User-Agent': UA } });
if (!res.ok) throw new Error(`Google Fonts CSS request failed: ${res.status}`);
const css = await res.text();

// Parse: /* subset */ @font-face { ... }
const faces = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g)].map((m) => {
  const body = m[2];
  const get = (prop) => (body.match(new RegExp(`${prop}:\\s*([^;]+);`)) || [])[1]?.trim();
  return {
    subset: m[1],
    family: (get('font-family') || '').replace(/['"]/g, ''),
    weight: get('font-weight'),
    style: get('font-style') || 'normal',
    display: get('font-display') || 'swap',
    url: (get('src') || '').match(/url\(([^)]+)\)/)?.[1],
    range: get('unicode-range'),
  };
});
if (!faces.length) throw new Error('No @font-face blocks parsed');

// Shared variable files: one URL may serve several weights (e.g. Funnel Sans 400/500)
const urlGroups = new Map(); // family|subset -> Set(urls)
for (const f of faces) {
  const key = `${f.family}|${f.subset}`;
  if (!urlGroups.has(key)) urlGroups.set(key, new Set());
  urlGroups.get(key).add(f.url);
}

mkdirSync(fontsDir, { recursive: true });
const urlToFile = new Map();
for (const f of faces) {
  if (urlToFile.has(f.url)) continue;
  const key = `${f.family}|${f.subset}`;
  const multiWeight = urlGroups.get(key).size > 1;
  const name = `${slug(f.family)}${multiWeight ? `-${f.weight}` : ''}-${f.subset}.woff2`;
  urlToFile.set(f.url, name);
  const file = join(fontsDir, name);
  const r = await fetch(f.url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`Font download failed (${r.status}): ${f.url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`Not a woff2 file: ${name}`);
  writeFileSync(file, buf);
  console.log(`downloaded ${name} — ${(buf.length / 1024).toFixed(1)} KB`);
}

// Write assets/css/fonts.css (one rule per line)
// font-display: block — the text waits for the (preloaded, self-hosted) font instead of
// flashing a fallback first, so glyphs never visibly "jump" on language versions that
// actually use the web fonts (EN / PL / AR). After the 3s block period the metric-matched
// fallback below takes over, keeping the layout stable even if a font fails to load.
const DISPLAY = 'block';
const lines = faces.map((f) => {
  const file = urlToFile.get(f.url);
  return `@font-face{font-family:"${f.family}";font-style:${f.style};font-weight:${f.weight};font-display:${DISPLAY};src:url("../fonts/${file}") format("woff2");unicode-range:${f.range};}`;
});

/* ---------- Metric-matched local fallbacks ----------
   While a web font loads (font-display: swap) the browser renders these local
   fallbacks instead. size-adjust + ascent/descent overrides make the fallback's
   glyph widths and line box match the web font, so text does not visibly jump
   on pages that actually use Funnel / Manrope / IBM Plex (EN, PL, AR, and the
   Latin bits of RU). Metrics were measured in Chromium at 100px against Arial
   (scripts: font metrics -> target width / fallback width = size-adjust).
   Latin-only ranges keep Cyrillic on system-ui, exactly as before. */
const unionRange = (subsets) => [...new Set(
  faces.filter((f) => subsets.includes(f.subset)).flatMap((f) => f.range.split(',').map((s) => s.trim()))
)].join(',');

const LATIN = unionRange(['latin', 'latin-ext']);
const ARABIC = unionRange(['arabic']);
const SANS_FALLBACKS = 'local("Arial"),local("Helvetica Neue"),local("Liberation Sans"),local("Roboto")';
const ARABIC_FALLBACKS = 'local("Arial"),local("Helvetica Neue"),local("Liberation Sans")';
const ARABIC_ONLY = 'local("Arial"),local("Helvetica Neue")';

const fallbacks = [
  // [family, weight, size-adjust, ascent-override, descent-override, unicode-range, src]
  ['Funnel Display Fallback', 400, '103.79%', '96.35%', '24.09%', LATIN, SANS_FALLBACKS],
  ['Funnel Sans Fallback', 400, '98.34%', '101.69%', '25.42%', LATIN, SANS_FALLBACKS],
  ['Funnel Sans Fallback', 500, '99.23%', '100.77%', '25.19%', LATIN, SANS_FALLBACKS],
  ['Manrope Fallback', 600, '103.20%', '103.69%', '29.07%', LATIN, SANS_FALLBACKS],
  ['Manrope Fallback', 700, '104.87%', '102.03%', '28.61%', LATIN, SANS_FALLBACKS],
  // IBM Plex Sans Arabic: Arabic script is much narrower than Arial Arabic, Latin is close to Arial
  ['IBM Plex Sans Arabic Fallback', 400, '113.56%', '95.98%', '36.98%', ARABIC, ARABIC_ONLY],
  ['IBM Plex Sans Arabic Fallback', 400, '99.30%', '109.77%', '42.30%', LATIN, ARABIC_FALLBACKS],
  ['IBM Plex Sans Arabic Fallback', 500, '116.52%', '93.54%', '36.04%', ARABIC, ARABIC_ONLY],
  ['IBM Plex Sans Arabic Fallback', 500, '101.29%', '107.61%', '41.46%', LATIN, ARABIC_FALLBACKS],
  ['IBM Plex Sans Arabic Fallback', 600, '118.42%', '92.04%', '35.47%', ARABIC, ARABIC_ONLY],
  ['IBM Plex Sans Arabic Fallback', 600, '102.52%', '106.32%', '40.97%', LATIN, ARABIC_FALLBACKS],
].map(([family, weight, adjust, ascent, descent, range, src]) =>
  `@font-face{font-family:"${family}";src:${src};font-weight:${weight};font-style:normal;size-adjust:${adjust};ascent-override:${ascent};descent-override:${descent};line-gap-override:0%;unicode-range:${range};}`);

const out = `/* ==========================================================================
   Self-hosted fonts (no requests to Google Fonts at runtime).
   Generated by scripts/fetch-fonts.mjs from Google Fonts (SIL Open Font License 1.1):
   Funnel Display 400 · Funnel Sans 400/500 · Manrope 600/700 · IBM Plex Sans Arabic 400–700.
   Font files live in assets/fonts/. Re-run the script to update.
   font-display: block — self-hosted + preloaded fonts arrive before first paint, so text
   appears directly in the final font; the metric-matched fallbacks below cover slow links.
   ========================================================================== */
${lines.join('\n')}

/* ---------- Metric-matched local fallbacks (stable layout while web fonts load) ---------- */
${fallbacks.join('\n')}
`;
writeFileSync(cssFile, out, 'utf8');
console.log(`\nwrote assets/css/fonts.css — ${lines.length} @font-face rules + ${fallbacks.length} metric-matched fallbacks, ${urlToFile.size} files`);
