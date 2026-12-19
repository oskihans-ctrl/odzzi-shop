# Ödzzi theme notes (Dawn port of `prototype/`)

Base: Shopify Dawn (shallow clone, `.git` removed). Nothing here was run against a real store yet.

## What was added / changed

| File | What |
|---|---|
| `assets/odzzi-design-<id>.svg`, `snippets/odzzi-design-data.liquid`, `snippets/odzzi-design-bg.liquid`, `locales/*` → `odzzi.designs.<id>`, the `design_id` select options | **Generated** by `node scripts/build-theme-designs.js` from `content/designs/` (see "Wrap designs"). Do not edit by hand. |
| `config/settings_data.json` | Palette (schemes 1–5: white, alt `#f6f5f5`, dark `#252525`, accent `#be0405`, accent button), fonts `montserrat_n4` (body) / `montserrat_n7` (headings), 4px button/input radius. |
| `sections/header-group.json` | Announcement bar text (Polish) on the dark scheme. |
| `sections/odzzi-hero.liquid` | Hero: heading, 2 lines (inline richtext), button, optional bg image + overlay, colour scheme. |
| `sections/odzzi-category-tiles.liquid` | Tiles grid; blocks `tile` = image, title, subtitle, link. CSS-pattern placeholder when no image. |
| `sections/odzzi-pattern-banners.liquid` | Full-width ~2.4:1 banners with radial dark overlay; blocks `banner` = image, title, button label, link; "see all" button in section settings. |
| `templates/index.json` | Hero + tiles + banners with the prototype content. |
| `sections/main-product.liquid` | New block type `odzzi_ski_config` (render + schema). Only addition to Dawn code. |
| `templates/product.ski.json`, `templates/product.snowboard.json` | Alternate product templates (same blocks, `equipment` = ski / snowboard): title, price, variant picker, configurator, buy buttons (dynamic checkout off), description, 4 collapsible tabs (3 with empty page pickers, "Zwroty" with a rich text). |
| `snippets/odzzi-ski-config.liquid` | Configurator markup (fields attached to the product form with `form="{{ product_form_id }}"`). |
| `assets/odzzi-ski-config.js` | `<odzzi-ski-config>` custom element: SVG preview, per-field validation, `console.assert` self-checks (pure block between `// <pure>` and `// </pure>`). |
| `assets/odzzi.css` | All styles for the above (prefixed `odzzi-`). |
| `locales/pl.json`, `locales/en.default.json`, `locales/de.json` | `odzzi.*` keys (PL/EN/DE, du-Form). Flat PL list: `content/strings-pl.json`. |

## How it works

- **Material / Finish** are real product options. Create them on the product (Option 1 = Material, Option 2 = Finish) and assign `product.ski` as its template. The block's settings say which option number is material / finish (default 1 / 2). The preview reads the selected variant from the snippet on load and from Dawn's `variantChange` pubsub event afterwards. Matching is by keyword in the value (`chrome`, `holo`, `gold`, `glitter`, `^mat`), so new values like "Silver Chrome" work without code changes.
- **Line item properties:** type (property `Typ`/`Type`, value = the type's **Polish** name from `TYPES[].pl`, e.g. `Race (SL/GS)`, in every storefront language), brand, model, year, length, tip/waist/tail, "send later", photo, colour mode and 3 colour zones. Property *names* are translated with the storefront language (orders placed in EN show "Brand", in PL "Marka"). Zone inputs and dimensions are `disabled` (not submitted) when not applicable.
- **Type picker:** cards (outline icon from the type's real proportions, short name, ≤4-word description, 1–2 example models). Skis: Race, Trasa/Carving, All-mountain, Park/Twin tip, Freeride, Puch (Powder), Skitour, Junior, Nie wiem. Snowboards: Twin, Directional twin, Directional, Swallowtail, Splitboard, Nie wiem. Data (tp/wp/ap, tip/tail kinds, typical dims) lives in `TYPES` in `odzzi-ski-config.js` (from `content/ski-shapes.json`); names/descriptions in `odzzi.config.types.<id>.name|desc`. Icons share one mm scale per equipment, widths ×1.8 for legibility. Splitboard = two closed halves with a centre gap. "Nie wiem" = neutral outline, photo mandatory (no "email later" checkbox).
- **Validation** (skis: length 70–200 cm, widths 60–160 mm; snowboard: 90–190 cm, 180–350 mm; tip and tail > waist is a hard error except for Puch and "Nie wiem", where it is only a warning under the dimensions; dimensions empty until typed or "send later"; year optional, 4 digits 1980–next year; type required; photo required (image file ≤ 10 MB) unless "send by email" is ticked, and never optional for "Nie wiem") runs in a capturing `submit` listener on `document`, so it runs before Dawn's `product-form` handler and blocks add-to-cart. Error texts with ranges are hard-coded in the locales: change them together with `LIMITS`. Entered dimensions override the type's widths/length in the preview; until then the preview draws the type's typical model (badge "Przykład").
- **Ids:** every id/for/aria-* in the snippet is prefixed with `odzzi-<section id>` (`data-uid`), the script looks fields up with `data-i`/`data-e`, SVG defs use the same uid. Quick-add replaces the section id inside the whole HTML, so a modal copy never clashes.
- **Self-check:** the pure block (between the `<pure>` comment markers) is identical in `prototype/ski-config.js` and `assets/odzzi-ski-config.js`; run it with node (190 asserts): extract the block and `new Function(block)()`.

## Wrap designs

Source: `content/designs/designs.json` + 15 seamless SVG tiles (they paint with `var(--c1)` base, `var(--c2)` accent, `var(--c3)` pattern; the root `style` holds the default palette). After changing them run:

```
node scripts/build-theme-designs.js      # --check = exit 1 if the theme is stale
node scripts/sync-i18n.js                # prototype/i18n copy of the locales
node scripts/check-pure.js               # self-checks of both configurators + pure blocks identical
```

- **Configurator:** the design is the product's: `product.handle == design id` (products are imported with these handles). If the handle is not a design id, the block setting "Design" is used, then Red Line. The snippet prints the design as JSON (`<script data-design-data>`: id, palette, tile size, SVG markup; ≈5–14 KB) and the script turns the tile into an SVG `<pattern>` (`designPattern`, recoloured by replacing the three variables) that fills the skis/board. "Original colours" = the design palette; "Custom colours" = the 3 pickers, prefilled with the palette. Line item property `Wzór` / `Design` (name from `odzzi.config.props.design`) = `<id> · <Polish name>`, rendered server-side as a hidden input. No design switcher in the theme: another design is another product.
- **Home sections:** blocks of `odzzi-pattern-banners` and `odzzi-category-tiles` have a "Design" select (generated list). Without a picked image the design tile (default palette) is the background (`.odzzi-bg`, size = tile px × `--tk`). Without a design the old CSS placeholder is used. Banner title empty = design name in the shop language (`odzzi.designs.<id>`); banner link empty = `/products/<design id>`. `templates/index.json`: 6 banners (Red Line, Kropka nad Ö, Leśny Duch, Szachownica, Après Sunset, Prąd Zmienny; the old "Twój projekt" banner is gone, the "Własny projekt" tile stays), tiles use Red Line / Fala Puchu / Szczyt Formy / Karbon Hexa. Banners are ≈2.4:1 (max height 560 px).
- Names: `odzzi.designs.<id>` in all three locales (PL/EN/DE from designs.json). Prototype: `prototype/wzory.html`, `produkt.html?wzor=<id>[&typ=snowboard]`, design switcher (thumbnails) on the product page; it reads `content/designs/` directly.
- Not done: filter chips on the collection page (every design has its own "theme", chips would be one per card); a theme collection template (the theme uses Dawn's collections: put the products in a collection); design switcher in the theme.

## Photo upload (limitation)

The photo can be replaced by the "Wyślę zdjęcie mailem po zamówieniu" checkbox: it is the same line item property ("Zdjęcie" / "Photo"), with the text value instead of a file; the file input is disabled while it is ticked.

Dawn's `product-form.js` posts `new FormData(form)` with `fetch` to `/cart/add`. `FormData` does include file inputs attached with the `form` attribute, but Shopify's AJAX cart endpoint is not documented to store files as line item properties. So:
- **With a photo file attached** the configurator stops Dawn's AJAX handler and lets the browser post the form natively (`enctype="multipart/form-data"`): the customer lands on `/cart` instead of seeing the cart drawer. **Not tested on a live store.** Check on the first dev store that the file URL shows up as a property in the cart/order. If it does not, the fallback is an upload to the Shopify Files API / an app proxy and a URL property.
- **Without a file** ("I'll email the photo", file input disabled) the event reaches Dawn untouched: AJAX add-to-cart, cart drawer/notification, quick-add modal.
- "Buy it now" dynamic checkout is turned off in `product.ski.json` because it would skip the validation and the file.

## Other limitations / decisions

- Text colour: scheme text is `#252525`, not `#4d4d4d`. Dawn renders body copy at 75% of the text colour, which gives ≈`#5c5c5c`; `#4d4d4d` would render ≈`#767676` (contrast barely 4.5:1). Change it in the colour schemes if you want a lighter look.
- Borders (`#ebebeb`) are not a Dawn setting (Dawn derives them from text colour + opacity); `odzzi.css` uses `#ebebeb` only inside the configurator and tiles. Accent `#be0405` is also defined in `odzzi.css` (`--odzzi-accent`) as well as in schemes 4/5.
- Montserrat 800 from the prototype is 700 here (Dawn loads the heading weight you pick plus body bold).
- Editable content in sections/templates (hero text, banner titles, announcement bar) is plain Polish in settings, not locale keys; translate via Translate & Adapt. Storefront strings (configurator labels/errors/info) use `t` keys. Schema labels are English.
- The preview sits inside the product info column (the block), not in the media gallery.
- Shape guide link and "how to apply" link are block settings; the hint and the trust-block links are hidden when empty.
- The error summary and trust block (payment icons from `shop.enabled_payment_types`, lead time, links) are rendered at the end of the configurator snippet and moved by the script to just below Dawn's buy buttons (`product-form` parent). If the buy buttons are not found they stay where they are. Lead time is the block text setting (default `[czas realizacji]`).
- Errors show per field only after the field was left (or after a failed add-to-cart), so the preview does not flash errors while typing. Until usable dimensions are typed the preview draws a sample board labelled "Przykład".
- Not done on purpose: pair-vs-single price display, real collections for the home tiles, mobile menu (Dawn has one).
- Header nav, language selector and cart are Dawn's own (menu `main-menu`, language selector needs ≥2 languages enabled in Shopify). Footer is untouched.
- Files edited by script may have mixed CRLF/LF line endings (Dawn was cloned with CRLF); harmless.
- PL, EN and DE strings exist. IT and FR are still to do: add `odzzi.*` to `locales/it.json`, `fr.json` from `content/strings-pl.json`.
- The "Zwroty" tab text is a rich text setting in the two product templates (Polish; translate via Translate & Adapt or replace by a page).

## Changelog

- **Type picker + theme fixes:**
  - Shape picker replaced by a type picker (see above); `halfOutline` knows tip kinds round/tapered/twin/blunt and tail kinds round/twin/flat/blunt/pin/notched/swallow (the skin-clip notch is tail-only, tips have no notch); splitboard preview = two halves with a centre gap. Property `Kształt` renamed `Typ`; its value is the Polish type name. Limits: ski length 70–200 cm, board width up to 350 mm; Puch and "Nie wiem" only warn when tip/tail ≤ waist; "Nie wiem" requires a photo.
  - Review fixes (WAŻNE): `variantChange` ignored unless it is for this `product-info` section; `stopPropagation` only when a photo file is attached (otherwise Dawn's AJAX cart runs); all ids, `for`, `aria-*` and SVG defs unique per instance.
  - Review fixes (DROBNE): listeners removed on disconnect and types not rebuilt on re-connect; muted text `#6b6b6b`; alerts rewritten only on change; photo must be an image ≤ 10 MB; `escape` on link/lead-time settings and on type labels; preview `aria-label` follows the note.
  - Fixed on the way: the script stored the moved buy-box in `this.after`, which is `Element.after()` (a method), so `connectedCallback` threw `querySelector is not a function` on a real page; now `this.afterBuy`.
  - Year label shows "(opcj.)" / "(optional)" / "(optional)"; 4th tab "Zwroty" in both product templates; PL/EN/DE locales rewritten for the new keys.
  - Not done: whole-number check for dimensions (catalogue widths like 127.5 mm are valid, so decimals stay allowed), `quantity_selector` block (one set per order is a product decision), IT/FR.

- **Review fixes (UX + code review):** dimensions start empty (placeholders only); photo-by-email checkbox; failed add-to-cart scrolls to and focuses the first invalid field and shows a `role=alert` summary under the button; `aria-invalid` only on offending fields, `aria-describedby` to each field's error (`role=alert`), shape group is a `radiogroup`; year validated (optional, 1980–next year); snowboard mode (`equipment` block setting, single board preview, 4 shapes, 90–190 cm / 180–320 mm) + `product.snowboard.json`; trust block under the button; three collapsible tabs ("Co w paczce", "Jak nakleić", "Wysyłka i płatności") with empty page pickers; preview fill now covers a tail wider than the tip. New keys listed in `content/strings-new-for-de.txt` (DE not translated yet). Self-check: run the `<pure>` block of `assets/odzzi-ski-config.js` in node (now 190 asserts, see above).
- Skipped (already solved in the theme or out of scope): `properties[...]` for material/colours, hidden colour zones, SVG ids, pricing, categories, mobile menu, junior skis < 100 cm, colour swatches.

- **Wrap designs:** 15 designs integrated in the prototype (home banners/tiles, `wzory.html`, design switcher, `?wzor=`) and the theme (see "Wrap designs"). `node scripts/check-pure.js`: 424 asserts, pure blocks identical. New `<pure>` functions: `designTile`, `designPattern`, `TILE_SCALE` (.6: preview units per tile unit; the skis are only ~22 px thick on screen).

## Upload later

```
cd theme
shopify theme push --unpublished --store <store>.myshopify.com   # new unpublished theme
# or: shopify theme dev --store <store>.myshopify.com            # live preview
```
Then in admin: create the product options, set the product's template to `product.ski` or `product.snowboard`, pick images in the three home sections, set the shape-guide and how-to links and the lead time in the configurator block, pick the pages in the three collapsible tabs, and enable Polish (and other languages) under Settings → Languages.

`shopify theme check --path theme`: 0 errors, 27 warnings, all pre-existing Dawn (none in Ödzzi files). Tip: `theme check` flags a translation key built inline (`'odzzi.designs.' | append: x | t`); assign the key to a variable first.

## Store

- Store: vrzkr9-kp.myshopify.com, unpublished theme id 206131462527 ("Odzzi").
- Re-upload: `shopify theme push --path theme --store vrzkr9-kp.myshopify.com --theme 206131462527`
- Gotcha: block/section schema `name` max 25 chars. `theme check` does not catch it, only the upload does.
