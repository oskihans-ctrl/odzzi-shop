// Copies the "odzzi" subtree of theme/locales/{pl,en.default,de}.json into prototype/i18n/odzzi.<lang>.json,
// so the prototype configurator and the theme use the exact same strings. Re-run after editing the locales:
//   node scripts/sync-i18n.js          (write)
//   node scripts/sync-i18n.js --check  (exit 1 if prototype/i18n is out of date)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const FILES = { pl: 'pl.json', en: 'en.default.json', de: 'de.json', fr: 'fr.json', it: 'it.json' };
const check = process.argv.includes('--check');
let stale = 0;

fs.mkdirSync(path.join(root, 'prototype/i18n'), { recursive: true });
for (const [lang, file] of Object.entries(FILES)) {
  const src = JSON.parse(fs.readFileSync(path.join(root, 'theme/locales', file), 'utf8')).odzzi;
  if (!src) throw new Error(`${file}: no "odzzi" subtree`);
  const out = path.join(root, `prototype/i18n/odzzi.${lang}.json`);
  const next = JSON.stringify(src, null, 2) + '\n';
  const prev = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (prev === next) continue;
  stale++;
  if (!check) fs.writeFileSync(out, next);
  console.log(`${check ? 'stale' : 'written'}: ${path.relative(root, out)}`);
}
// the three languages must have the same keys (a missing key would silently fall back to Polish)
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
const sets = Object.keys(FILES).map((l) => keys(JSON.parse(fs.readFileSync(path.join(root, `prototype/i18n/odzzi.${l}.json`), 'utf8'))).sort().join());
if (new Set(sets).size > 1 && !check) console.warn('WARNING: odzzi keys differ between languages');
if (check && stale) process.exit(1);
