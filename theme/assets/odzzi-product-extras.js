// Places the prototype-only product-page pieces (snippets/odzzi-product-extras.liquid) around the configurator
(function () {
  function init() {
    const cfg = document.querySelector('odzzi-ski-config');
    if (!cfg || cfg.dataset.extrasReady) return;
    cfg.dataset.extrasReady = '1';

    // equipment switch: under the preview in the media column (desktop); on phones the prototype shows
    // switch + preview above the title, so both move to the top of the info column (the configurator's own
    // placePreview() runs first on every viewport change, this listener is registered after it)
    const extras = document.querySelector('[data-odzzi-media-extras]');
    const slot = document.querySelector('.odzzi-media-slot');
    const info = document.querySelector('.product__info-container');
    const mq = window.matchMedia('(max-width: 899px)');
    const layout = () => {
      const pw = document.querySelector('.odzzi-config__preview-wrap');
      if (!extras || !pw) return;
      if (mq.matches && info) { info.prepend(pw); info.prepend(extras); }
      else if (slot) { if (pw.parentElement !== slot) slot.prepend(pw); slot.append(extras); }
      extras.hidden = false;
    };
    layout();
    mq.addEventListener('change', layout);

    // sticky bottom bar on phones (prototype .mobile-cta); body-level so Dawn's transformed columns can't trap it
    const mcta = document.querySelector('[data-odzzi-mcta]');
    if (mcta) {
      document.body.append(mcta);
      mcta.hidden = false;
      mcta.querySelector('[data-mcta-btn]').addEventListener('click', () => document.querySelector('.product-form__submit')?.click());
    }

    // design picker first inside the configurator, with the Wrap Studio button on its header row
    const designs = document.querySelector('[data-odzzi-designs]');
    if (designs) {
      cfg.prepend(designs);
      const bar = cfg.querySelector('.odzzi-wstudio-bar');
      const slot = designs.querySelector('[data-studio-slot]');
      if (bar && slot) slot.append(bar);
    }

    // finish (Dawn variant picker) becomes configurator step 2, right after colours, like the prototype
    const vs = document.querySelector('variant-selects');
    const colours = cfg.querySelector('[data-step="colours"]');
    if (vs && colours && !cfg.querySelector('[data-step="finish"]')) {
      const legend = vs.querySelector('legend, .form__label');
      const step = document.createElement('details');
      step.className = 'odzzi-step is-done odzzi-step--finish';
      step.dataset.step = 'finish';
      step.open = true;
      step.innerHTML = '<summary class="odzzi-step__head"><span class="odzzi-step__title"></span><span class="odzzi-step__val"></span><span class="odzzi-step__chev" aria-hidden="true"></span></summary><div class="odzzi-step__body"></div>';
      step.querySelector('.odzzi-step__title').textContent = legend ? legend.textContent.trim() : '';
      step.querySelector('.odzzi-step__body').append(vs);
      colours.after(step);
      const val = step.querySelector('.odzzi-step__val');
      const syncVal = () => {
        const on = vs.querySelector('input:checked');
        val.textContent = on ? on.value : '';
      };
      syncVal();
      vs.addEventListener('change', syncVal);
    }

    // gear placeholders (Atomic / Bent 100 / 2024)
    const ph = document.querySelector('[data-odzzi-gear-ph]');
    if (ph) ['brand', 'model', 'year'].forEach((k) => { const i = cfg.querySelector('[data-i="' + k + '"]'); if (i && !i.placeholder) i.placeholder = ph.dataset[k]; });

    // chosen finish in the sticky bar
    const sub = mcta && mcta.querySelector('[data-mcta-sub]');
    if (sub) {
      const update = () => { const fin = document.querySelector('variant-selects input:checked'); sub.textContent = fin ? fin.value : ''; };
      update();
      document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('variant-selects')) update(); });
    }

    // switching design keeps the current configuration (the configurator restores its state from the query)
    document.querySelectorAll('[data-keep-query]').forEach((a) => a.addEventListener('click', () => {
      const u = new URL(a.href, location.href);
      new URLSearchParams(location.search).forEach((v, k) => { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
      a.href = u.pathname + u.search;
    }));
  }
  // run only after the configurator has initialised (it looks its preview up inside itself on connect)
  const start = () => customElements.whenDefined('odzzi-ski-config').then(() => setTimeout(init, 0));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  document.addEventListener('shopify:section:load', start);
})();
