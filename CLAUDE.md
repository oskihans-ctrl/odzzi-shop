# Ödzzi — rules for every session and agent

## Shopify must always match Vercel
- `prototype/` (Vercel, https://odzzi.vercel.app) and `theme/` (Shopify) must look and work **identically** on desktop and phone.
- Every change to `prototype/` must be mirrored in `theme/` in the same piece of work, and vice versa.
- After changing `theme/`, run `cd theme && shopify theme check --fail-level error` (set `NODE_OPTIONS=--max-old-space-size=4096`) and upload the changed files to the shared Shopify theme **"Odzzi" #206131462527**:
  `shopify theme push --theme 206131462527 --store vrzkr9-kp.myshopify.com --only <files>`
  Never push to the live theme (Horizon) or publish anything.
- Before committing also run `node scripts/check-pure.js`, `node scripts/sync-i18n.js --check` and `node scripts/build-vercel.js`.

## Theme structure (Ödzzi parts on top of Dawn)
- Chrome: `sections/odzzi-header.liquid`, `sections/odzzi-footer.liquid`, `assets/odzzi-chrome.css` (global, loaded in `layout/theme.liquid` after `odzzi.css`).
- Product page: `templates/product.ski.json` (also `product.json`), `product.snowboard.json` = `?view=snowboard`; prototype-only pieces in `snippets/odzzi-product-extras.liquid` + `assets/odzzi-product-extras.{css,js}`; configurator in `snippets/odzzi-ski-config.liquid` + `assets/odzzi-ski-config.js` (pure block shared with `prototype/ski-config.js`).
- Catalog `sections/odzzi-catalog.liquid`, cart `sections/odzzi-cart.liquid`, content pages `sections/odzzi-page.liquid`; their text comes from `content/pages-html/*.html` via `scripts/sync-i18n.js` (editing those pages in the Shopify admin has no effect).
- Product handle = design id; every design in `content/designs/designs.json` must exist as a product (import order = designs.json order).
- Dawn traps already hit: `div:empty{display:none}` hides empty layers; `form.id` is clobbered by `<input name="id">` (use `getAttribute('id')`); `data-x-3d` maps to `dataset['x-3d']`; Dawn header loaded `cart-notification.js`.

## Working notes
- Do not edit theme files with `sed -i` while `shopify theme dev` is running (its temp files get uploaded).
- Other sessions work in this repo at the same time: stage only your own files (`git add <paths>`), never `git add -A` blindly over someone else's uncommitted work.
