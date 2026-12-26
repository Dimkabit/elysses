Self-hosted fonts for Elysees Dream Beach Hotel
================================================

All font files in this folder are redistributed under the SIL Open Font License 1.1 (OFL-1.1):
https://openfontlicense.org

Families and weights used on the site (downloaded from Google Fonts by scripts/fetch-fonts.mjs):

  Funnel Display        400            funnel-display-<subset>.woff2
  Funnel Sans           400, 500       funnel-sans-<subset>.woff2   (variable weight file)
  Manrope               600, 700       manrope-<subset>.woff2       (variable weight file)
  IBM Plex Sans Arabic   400–700        ibm-plex-sans-arabic-<weight>-<subset>.woff2   (Arabic / RTL pages)

Subsets: latin, latin-ext, cyrillic, cyrillic-ext, greek, vietnamese, arabic — only the subsets
declared in assets/css/fonts.css are fetched by the browser (unicode-range), and only for the
characters actually used on the page.

Sources:
  https://fonts.google.com/specimen/Funnel+Display
  https://fonts.google.com/specimen/Funnel+Sans
  https://fonts.google.com/specimen/Manrope
  https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic

To update the fonts run:  node scripts/fetch-fonts.mjs
