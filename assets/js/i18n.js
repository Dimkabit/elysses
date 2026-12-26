/* ==========================================================================
   Elysees Dream Beach Hotel — i18n.js
   Language switcher order and automatic local language.

   Rule: the switcher ALWAYS starts with English, then Arabic. The visitor's
   local language (from geolocation / browser locale / time zone) is inserted
   as the third item when a translation exists — e.g. opened from Poland:
   EN · AR · PL; from Russia: EN · AR · RU.

   Auto-substitution: on the default (English) page, if the visitor has not
   chosen a language manually, the page redirects to the local-language
   version when one exists (Poland → index-pl.html).
   Manual choice (clicking a switcher link or ?lang=xx) is remembered in
   localStorage and disables auto-substitution. ?lang=auto resets the choice
   and runs detection again; ?lang=en forces English.

   Page contract (on <html>):
     data-lang="en"                  current page language
     data-lang-url="index-{lang}.html"  URL pattern for languages not in the DOM
     data-langs="en,ar,ru,pl"        available translations
     data-default-lang="en"          default page that may auto-redirect
   ========================================================================== */

(() => {
  'use strict';

  const html = document.documentElement;
  const AVAILABLE = (html.dataset.langs || 'en,ar').split(',').map((s) => s.trim()).filter(Boolean);
  const BASE = ['en', 'ar']; // fixed order: English, then Arabic
  const CURRENT = (html.dataset.lang || (html.lang || 'en')).slice(0, 2).toLowerCase();
  const DEFAULT_LANG = (html.dataset.defaultLang || 'en').toLowerCase();
  const URL_PATTERN = html.dataset.langUrl || '';
  const CHOICE_KEY = 'elysees_lang_choice';
  const GEO_KEY = 'elysees_geo_country';

  // Native names for tooltips
  const NAMES = {
    en: 'English', ar: 'العربية', ru: 'Русский', pl: 'Polski', de: 'Deutsch', fr: 'Français',
    es: 'Español', it: 'Italiano', pt: 'Português', nl: 'Nederlands', cs: 'Čeština', sk: 'Slovenčina',
    uk: 'Українська', tr: 'Türkçe', kk: 'Қазақша', sv: 'Svenska', ro: 'Română', hu: 'Magyar', el: 'Ελληνικά',
  };

  // Country (ISO 3166-1 alpha-2) → preferred local language
  const COUNTRY_LANG = {
    PL: 'pl',
    RU: 'ru', BY: 'ru', KZ: 'ru', KG: 'ru',
    UA: 'uk',
    DE: 'de', AT: 'de', CH: 'de',
    FR: 'fr', MC: 'fr', BE: 'fr',
    IT: 'it', SM: 'it',
    ES: 'es', PT: 'pt', BR: 'pt',
    NL: 'nl', CZ: 'cs', SK: 'sk', TR: 'tr',
    EG: 'ar', SA: 'ar', AE: 'ar', QA: 'ar', KW: 'ar', BH: 'ar', OM: 'ar', JO: 'ar', LB: 'ar', MA: 'ar', DZ: 'ar', TN: 'ar', IQ: 'ar',
    GB: 'en', US: 'en', CA: 'en', AU: 'en', NZ: 'en', IE: 'en',
  };

  // Time zone → local language (offline fallback when IP lookup is unavailable)
  const TZ_LANG = {
    'Europe/Warsaw': 'pl',
    'Europe/Moscow': 'ru', 'Europe/Kaliningrad': 'ru', 'Europe/Samara': 'ru', 'Europe/Volgograd': 'ru',
    'Europe/Saratov': 'ru', 'Europe/Ulyanovsk': 'ru', 'Europe/Astrakhan': 'ru', 'Europe/Kirov': 'ru',
    'Europe/Minsk': 'ru', 'Asia/Almaty': 'ru', 'Asia/Bishkek': 'ru',
    'Asia/Yekaterinburg': 'ru', 'Asia/Omsk': 'ru', 'Asia/Novosibirsk': 'ru', 'Asia/Barnaul': 'ru', 'Asia/Tomsk': 'ru',
    'Asia/Novokuznetsk': 'ru', 'Asia/Krasnoyarsk': 'ru', 'Asia/Irkutsk': 'ru', 'Asia/Chita': 'ru', 'Asia/Yakutsk': 'ru',
    'Asia/Khandyga': 'ru', 'Asia/Vladivostok': 'ru', 'Asia/Ust-Nera': 'ru', 'Asia/Magadan': 'ru', 'Asia/Sakhalin': 'ru',
    'Asia/Srednekolymsk': 'ru', 'Asia/Kamchatka': 'ru', 'Asia/Anadyr': 'ru',
    'Europe/Berlin': 'de', 'Europe/Vienna': 'de', 'Europe/Zurich': 'de',
    'Europe/Paris': 'fr', 'Europe/Monaco': 'fr', 'Europe/Brussels': 'fr',
    'Europe/Rome': 'it', 'Europe/Madrid': 'es', 'Atlantic/Canary': 'es', 'Europe/Lisbon': 'pt',
    'Europe/Amsterdam': 'nl', 'Europe/Prague': 'cs', 'Europe/Bratislava': 'sk', 'Europe/Istanbul': 'tr',
    'Europe/Kyiv': 'uk', 'Europe/Kiev': 'uk', 'Europe/Simferopol': 'uk',
    'Europe/London': 'en', 'America/New_York': 'en', 'America/Chicago': 'en', 'America/Los_Angeles': 'en',
    'Africa/Cairo': 'ar', 'Asia/Riyadh': 'ar', 'Asia/Dubai': 'ar',
  };

  const isThird = (code) => !!code && AVAILABLE.includes(code) && !BASE.includes(code);

  /* ---------- Storage helpers ---------- */

  const readChoice = () => {
    try { return localStorage.getItem(CHOICE_KEY); } catch (e) { return null; }
  };
  const writeChoice = (code) => {
    try { localStorage.setItem(CHOICE_KEY, code); } catch (e) { /* private mode */ }
  };
  const clearChoice = () => {
    try { localStorage.removeItem(CHOICE_KEY); } catch (e) { /* private mode */ }
  };

  /* ---------- URLs ---------- */

  // Remember hrefs that are already in the markup (works for static files and WordPress)
  const domHrefs = {};
  document.querySelectorAll('.lang a[hreflang], .mobile-menu__lang a[hreflang]').forEach((link) => {
    const code = (link.getAttribute('hreflang') || '').toLowerCase();
    if (code && !domHrefs[code]) domHrefs[code] = link.getAttribute('href');
  });

  const urlFor = (code) => {
    if (domHrefs[code]) return domHrefs[code];
    if (!URL_PATTERN) return '';
    // Static file pattern "index-{lang}.html": English lives in index.html
    if (code === 'en' && /^index-\{lang\}\.html/.test(URL_PATTERN)) return 'index.html';
    const raw = URL_PATTERN.replace('{lang}', code);
    return /^[a-z]+:|^\/|^\.\.?\//i.test(raw) ? raw : raw;
  };

  /* ---------- Local language detection ---------- */

  const languageFromCountry = (country) => {
    if (!country) return '';
    const code = COUNTRY_LANG[String(country).toUpperCase()];
    return isThird(code) ? code : '';
  };

  const languageFromLocales = () => {
    const locales = (navigator.languages && navigator.languages.length)
      ? Array.from(navigator.languages)
      : [navigator.language || ''];
    // 1) region of the browser locale (en-PL → PL → pl)
    for (const locale of locales) {
      const match = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(locale);
      const code = match ? languageFromCountry(match[1]) : '';
      if (code) return code;
    }
    // 2) time zone (a Pole with an English browser in Warsaw → Europe/Warsaw → pl)
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const code = TZ_LANG[tz];
      if (isThird(code)) return code;
    } catch (e) { /* very old engines */ }
    // 3) language subtag itself (pl-PL / pl → pl)
    for (const locale of locales) {
      const code = String(locale).toLowerCase().split(/[-_]/)[0];
      if (isThird(code)) return code;
    }
    return '';
  };

  // IP geolocation (cached per browser session, short timeout, fails silently)
  const fetchCountry = async (url, pick) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) return '';
      const data = await response.json();
      const code = String(pick(data) || '').toUpperCase();
      return /^[A-Z]{2}$/.test(code) ? code : '';
    } catch (e) {
      return '';
    } finally {
      clearTimeout(timer);
    }
  };

  const geoCountry = async () => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(GEO_KEY) || 'null');
      if (cached && cached.code && Date.now() - cached.ts < 12 * 60 * 60 * 1000) return cached.code;
    } catch (e) { /* ignore */ }

    let code = await fetchCountry('https://get.geojs.io/v1/ip/country.json', (d) => d.country_code || d.country);
    if (!code) code = await fetchCountry('https://ipwho.is/?fields=country_code', (d) => d.country_code);
    if (code) {
      try { sessionStorage.setItem(GEO_KEY, JSON.stringify({ code, ts: Date.now() })); } catch (e) { /* ignore */ }
    }
    return code;
  };

  const detectLocalLanguage = async () => {
    const fromGeo = languageFromCountry(await geoCountry());
    if (fromGeo) return fromGeo;
    return languageFromLocales();
  };

  /* ---------- Switcher rendering ---------- */

  const labelFor = (code) => code.toUpperCase();

  function renderSwitchers(localCode) {
    const order = [...BASE];
    if (localCode && !order.includes(localCode)) order.push(localCode);
    if (CURRENT && !order.includes(CURRENT)) order.push(CURRENT);

    const containers = [
      { root: document.querySelector('.lang'), itemClass: 'lang__item' },
      { root: document.querySelector('.mobile-menu__lang'), itemClass: '' },
    ];

    containers.forEach(({ root, itemClass }) => {
      if (!root) return;
      root.textContent = '';
      order.forEach((code) => {
        const link = document.createElement('a');
        if (itemClass) link.className = itemClass;
        const href = urlFor(code);
        if (href) link.setAttribute('href', href);
        link.setAttribute('hreflang', code);
        link.setAttribute('lang', code);
        if (NAMES[code]) link.setAttribute('title', NAMES[code]);
        if (code === CURRENT) link.setAttribute('aria-current', 'true');
        link.textContent = labelFor(code);
        link.addEventListener('click', () => writeChoice(code));
        root.appendChild(link);
      });
    });
  }

  /* ---------- Boot ---------- */

  (async () => {
    const params = new URL(location.href).searchParams;
    const paramLang = (params.get('lang') || '').trim().toLowerCase();

    // Manual choice via URL: ?lang=xx remembers it; ?lang=auto forgets it
    if (paramLang === 'auto') {
      clearChoice();
    } else if (paramLang && AVAILABLE.includes(paramLang)) {
      writeChoice(paramLang);
    }
    if (paramLang) {
      params.delete('lang');
      const query = params.toString();
      try {
        history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`);
      } catch (e) { /* file:// in some browsers */ }
    }

    const localCode = await detectLocalLanguage();
    renderSwitchers(localCode);

    // Auto-substitution: only from the default page, only without a manual choice
    const choice = readChoice();
    const isDefaultPage = CURRENT === DEFAULT_LANG;
    if (!choice && isDefaultPage && localCode && localCode !== CURRENT) {
      const target = urlFor(localCode);
      if (target) {
        const guardKey = `elysees_auto_${localCode}`;
        let redirected = false;
        try { redirected = sessionStorage.getItem(guardKey) === '1'; } catch (e) { /* ignore */ }
        if (!redirected) {
          try { sessionStorage.setItem(guardKey, '1'); } catch (e) { /* ignore */ }
          location.replace(target);
        }
      }
    }
  })();
})();
