// Generates content/products-import.csv (Shopify product CSV, 16 products × 2 variants = 32 rows)
// from content/designs/designs.json plus the custom artwork product ("wlasny-projekt").
// Run: node scripts/gen-products-csv.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const designs = JSON.parse(fs.readFileSync(path.join(root, 'content/designs/designs.json'), 'utf8'));

const HEADER = [
  'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Product Category', 'Type', 'Tags', 'Published',
  'Option1 Name', 'Option1 Value', 'Option2 Name', 'Option2 Value', 'Option3 Name', 'Option3 Value',
  'Variant SKU', 'Variant Grams', 'Variant Inventory Tracker', 'Variant Inventory Qty',
  'Variant Inventory Policy', 'Variant Fulfillment Service', 'Variant Price', 'Variant Compare At Price',
  'Variant Requires Shipping', 'Variant Taxable', 'Variant Barcode', 'Image Src', 'Image Position',
  'Image Alt Text', 'Gift Card', 'SEO Title', 'SEO Description',
  'Google Shopping / Google Product Category', 'Google Shopping / Gender', 'Google Shopping / Age Group',
  'Google Shopping / MPN', 'Google Shopping / Condition', 'Google Shopping / Custom Product',
  'Google Shopping / Custom Label 0', 'Google Shopping / Custom Label 1', 'Google Shopping / Custom Label 2',
  'Google Shopping / Custom Label 3', 'Google Shopping / Custom Label 4',
  'Variant Image', 'Variant Weight Unit', 'Variant Tax Code', 'Cost per item', 'Status',
];

const FINISHES = [
  ['Połysk', 'GLS'],
  ['Mat', 'MAT'],
];

const CATEGORY = 'Sporting Goods > Outdoor Recreation > Winter Sports & Activities > Skiing & Snowboarding';

// Short playful Polish copy per design (1-2 sentences, no invented specs) + unique 3-letter SKU prefix.
const META = {
  'alpejskie-trasy': {
    sku: 'ALP',
    body: '<p>Znaki tras naklejone byle jak, jeden na drugim — jakby cały sezon został na deskach.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Alpejskie Trasy: nachodzące na siebie znaki tras w kolorach stoku. Druk na wymiar pod Twój model.',
  },
  'czarna-trasa': {
    sku: 'CZA',
    body: '<p>Czarna trasa, czarne krążki i trochę czerwieni na dokładkę.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Czarna Trasa: nachodzące na siebie czarne znaki tras z czerwonym akcentem. Druk na wymiar pod Twój model.',
  },
  'trasa-czerwona': {
    sku: 'TRC',
    body: '<p>Granatowa noc, czerwone i niebieskie znaki tras jak naklejki z całego sezonu.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Trasa Czerwona: ciemne tło i kolorowe znaki tras. Druk na wymiar pod Twój model.',
  },
  'wyciag': {
    sku: 'WYC',
    body: '<p>Rysunek wyciągu: liny, krzesełka i trochę kreski w kolorze.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Wyciąg: czarno-biały rysunek wyciągu krzesełkowego. Druk na wymiar pod Twój model.',
  },
  'rekin': {
    sku: 'REK',
    body: '<p>Blacha z nitami i szczęki rekina — ostrzeż kolegów z wyciągu.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Rekin: nitowana blacha i pasy rekinich zębów. Druk na wymiar pod Twój model.',
  },
  'numer-99': {
    sku: 'NUM',
    body: '<p>Wyścigowe barwy, białe pasy i numer startowy — dwie narty, razem 99.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Numer 99: wyścigowe barwy, pomarańczowe panele i numer startowy. Druk na wymiar pod Twój model.',
  },
  'red-line': {
    sku: 'RED',
    body: '<p>Klasyka, która nie znosi kompromisów: czerwone pasy i zero wymówek na stoku.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Red Line: czerwone pasy w klasycznym stylu. Druk na wymiar pod Twój model — wybierz wykończenie (połysk lub mat).',
  },
  'kropka-nad-o': {
    sku: 'KRO',
    body: '<p>Kropka nad Ö, bo nawet ulubiony znak diakrytyczny zasługuje na zjazd z charakterem.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Kropka nad Ö: granat i rytmiczne kropki widoczne z wyciągu. Druk na wymiar pod Twój model.',
  },
  'lesny-duch': {
    sku: 'LES',
    body: '<p>Geometryczne moro dla tych, którzy między drzewami czują się jak u siebie.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Leśny Duch: geometryczne leśne moro. Druk na wymiar pod Twój model — wybierz wykończenie (połysk lub mat).',
  },
  'szachownica': {
    sku: 'SZA',
    body: '<p>Szachownica z pazurem: pierwszy na starcie, ostatni do zejścia z trasy.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Szachownica: wyścigowa krata z czerwonym akcentem. Druk na wymiar pod Twój model.',
  },
  'apres-sunset': {
    sku: 'APR',
    body: '<p>Zachód słońca w klimacie lat 80., zanim jeszcze zapniesz buty na après-ski.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Après Sunset: retro zachód słońca w mocnych kolorach. Druk na wymiar pod Twój model.',
  },
  'rys-sniezny': {
    sku: 'RYS',
    body: '<p>Dzikie cętki na białym tle — widać Cię z kolejki, zanim w ogóle ruszysz.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Ryś Śnieżny: drapieżny wzór w cętki. Druk na wymiar pod Twój model — wybierz wykończenie (połysk lub mat).',
  },
  'prad-zmienny': {
    sku: 'PRD',
    body: '<p>Tygrysie pasy pod wysokim napięciem — ten wzór nie prosi o uwagę, po prostu ją bierze.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Prąd Zmienny: odważne tygrysie pasy w żółci i czerni. Druk na wymiar pod Twój model.',
  },
  'izohipsa': {
    sku: 'IZO',
    body: '<p>Mapa poziomic dla tych, którzy zamiast kolejek wolą własną linię zjazdu.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Izohipsa: minimalistyczne linie topograficzne. Druk na wymiar pod Twój model.',
  },
  'krysztal-lodu': {
    sku: 'KRY',
    body: '<p>Ostre lodowcowe tafle w chłodnych błękitach — świeżo, czysto i bez zadęcia.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Kryształ Lodu: geometryczne lodowe odłamy. Druk na wymiar pod Twój model — wybierz wykończenie (połysk lub mat).',
  },
  'karbon-hexa': {
    sku: 'KAR',
    body: '<p>Ciemny plaster miodu i czerwony akcent — techniczny wygląd bez grama zbędnego ciężaru.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Karbon Hexa: ciemny karbonowy plaster miodu z czerwonym detalem. Druk na wymiar pod Twój model.',
  },
  'dziki-kwiat': {
    sku: 'DZI',
    body: '<p>Alpejskie kwiaty na głębokim granacie — wiosenna energia nawet w środku stycznia.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Dziki Kwiat: kwiatowy wzór na granatowym tle. Druk na wymiar pod Twój model.',
  },
  'szczyt-formy': {
    sku: 'SZC',
    body: '<p>Górskie szczyty w stylu lat 90. — nostalgia, która najlepiej działa przy dużej prędkości.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Szczyt Formy: abstrakcyjne szczyty w klimacie lat 90. Druk na wymiar pod Twój model.',
  },
  'sloj-deski': {
    sku: 'SLO',
    body: '<p>Ciepły rysunek cedrowego drewna — klasyczny rzemieślniczy styl na każdy zjazd.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Słój Deski: organiczny wzór słojów drewna. Druk na wymiar pod Twój model — wybierz wykończenie (połysk lub mat).',
  },
  'pajecza-siec': {
    sku: 'PAJ',
    body: '<p>Mroźna sieć na ciemnym tle z fioletowym blaskiem — dla fanów mroczniejszego stylu w parku.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Pajęcza Sieć: ciemny wzór z fioletowym akcentem. Druk na wymiar pod Twój model.',
  },
  'fala-puchu': {
    sku: 'FAL',
    body: '<p>Japońska fala zamiast sztruksu — bo głębokim śniegiem po prostu się płynie.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Fala Puchu: japoński motyw fal w granacie i błękicie. Druk na wymiar pod Twój model.',
  },
  'panterka': {
    sku: 'PAN',
    body: '<p>Klasyczna panterka w złocie i czerni — dzikie cętki, które widać z drugiego końca stoku.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Panterka: złote tło i czarne cętki lamparta. Druk na wymiar pod Twój model.',
  },
  'chrom-lustro': {
    sku: 'CHR',
    body: '<p>Chrom jak lustro — srebrne refleksy i ostre odbicia światła na całej długości nart.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Chrom Lustro: lustrzany, chromowany wygląd z refleksami światła. Druk na wymiar pod Twój model.',
  },
  'pizza': {
    sku: 'PIZ',
    body: '<p>Pepperoni, oliwki, bazylia i ciągnący się ser — pizza prosto z pieca, na całej długości nart.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>',
    seo: 'Okleina na narty Pizza: pepperoni, oliwki, bazylia i roztopiony ser. Druk na wymiar pod Twój model.',
  },
};

const CUSTOM_PRODUCT = {
  handle: 'wlasny-projekt',
  title: 'Własny projekt',
  sku: 'WLA',
  body: '<p>Masz w głowie wzór, którego nie ma nikt inny? Wyślij nam swoją grafikę, a przeniesiemy ją na okleinę pod wymiar Twoich nart.</p><p>Wybierz wykończenie (połysk lub mat), a szczegóły projektu ustalimy mailem.</p>',
  seo: 'Własny projekt okleiny na narty: prześlij swoją grafikę, a wydrukujemy ją na wymiar. Wybierz wykończenie (połysk lub mat).',
  tags: ['okleina-na-narty', 'robione-na-zamowienie', 'wlasny-projekt', 'wlasna-grafika', 'custom'],
};

const asciiTag = (s) => String(s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');

const products = [
  ...designs.map((d) => {
    const m = META[d.id] || (d.theme === 'flags' ? {
      sku: `FL${d.id.replace(/^flaga-/, '').toUpperCase()}`,
      body: `<p>Barwy narodowe ${d.name.pl} w wyścigowym stylu — pełnowymiarowy wzór flagi od dziobu po piętkę.</p><p>Druk na wymiar pod Twoje narty — wybierasz wykończenie (połysk lub mat), resztę dopasujemy.</p>`,
      seo: `Okleina na narty ${d.name.pl}: flaga narodowa na całą długość nart. Druk na wymiar pod Twój model.`,
    } : null);
    if (!m) throw new Error(`Missing META for design: ${d.id}`);
    const tagSet = new Set(['okleina-na-narty', 'robione-na-zamowienie', asciiTag(d.id), asciiTag(d.theme), ...d.tags.map(asciiTag)].filter(Boolean));
    return {
      handle: d.id,
      title: d.name.pl,
      sku: m.sku,
      body: m.body,
      seoTitle: `${d.name.pl} – okleina na narty na zamówienie | Ödzzi`,
      seo: m.seo,
      tags: [...tagSet],
    };
  }),
  {
    ...CUSTOM_PRODUCT,
    seoTitle: 'Własny projekt – okleina na narty na zamówienie | Ödzzi',
  },
];

function csvCell(val) {
  const s = val == null ? '' : String(val);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const rows = [HEADER.map(csvCell).join(',')];

for (const p of products) {
  let first = true;
  for (const [finName, finCode] of FINISHES) {
    const sku = `ODZ-${p.sku}-${finCode}`;
    const row = first
      ? [
        p.handle, p.title, p.body, 'Ödzzi', CATEGORY, 'Okleina na narty', p.tags.join(', '), 'FALSE',
        'Wykończenie', finName, '', '', '', '',
        sku, '300', '', '', 'continue', 'manual', '0.00', '', 'TRUE', 'TRUE', '', '', '', '',
        'FALSE', p.seoTitle, p.seo,
        '', '', '', '', '', '', '', '', '', '', '',
        '', 'g', '', '', 'draft',
      ]
      : [
        p.handle, '', '', '', '', '', '', '',
        '', finName, '', '', '', '',
        sku, '300', '', '', 'continue', 'manual', '0.00', '', 'TRUE', 'TRUE', '', '', '', '',
        '', '', '',
        '', '', '', '', '', '', '', '', '', '', '',
        '', 'g', '', '', '',
      ];
    if (row.length !== HEADER.length) throw new Error(`Column mismatch on ${sku}: ${row.length}`);
    rows.push(row.map(csvCell).join(','));
    first = false;
  }
}

const outPath = path.join(root, 'content/products-import.csv');
fs.writeFileSync(outPath, rows.join('\n') + '\n', 'utf8');

// ---- RFC 4180 self-verification ----
function parseCsv(text) {
  const res = [];
  let row = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\n') {
      row.push(cell); res.push(row); row = []; cell = '';
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell); res.push(row); }
  return res;
}

const raw = fs.readFileSync(outPath);
if (raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) throw new Error('BOM detected');
const parsed = parseCsv(raw.toString('utf8'));
const [hdr, ...data] = parsed;
const colOk = parsed.every((r) => r.length === HEADER.length);
const skus = new Set(data.map((r) => r[14]));
const handles = [...new Set(data.map((r) => r[0]))];
const combos = new Set(data.map((r) => `${r[0]}|${r[9]}`));
const expectedHandles = [...designs.map((d) => d.id), 'wlasny-projekt'];
const expectedCount = expectedHandles.length * FINISHES.length;

if (!colOk) throw new Error('Column count mismatch');
if (data.length !== expectedCount) throw new Error(`Expected ${expectedCount} variant rows, got ${data.length}`);
if (skus.size !== expectedCount) throw new Error(`Duplicate SKUs: ${skus.size}/${expectedCount}`);
if (combos.size !== expectedCount) throw new Error(`Duplicate combos: ${combos.size}/${expectedCount}`);
if (JSON.stringify(handles) !== JSON.stringify(expectedHandles)) throw new Error('Handles do not match designs.json + wlasny-projekt');
for (const p of products) {
  if (p.seoTitle.length > 70) throw new Error(`SEO Title too long (${p.seoTitle.length}): ${p.handle}`);
  if (p.seo.length > 320) throw new Error(`SEO Description too long (${p.seo.length}): ${p.handle}`);
}

console.log(`ok: ${outPath} (${handles.length} products × ${FINISHES.length} = ${data.length} variants, ${skus.size} unique SKUs, ${hdr.length} cols, UTF-8 no BOM)`);
