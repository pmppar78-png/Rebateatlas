/* Tier 1 monetization slots inside tool results (blueprint section 5).
   Reads /data/tools/monetize-slots.json. Every slot is hidden unless its enabled flag is true and its url is set.
   Turning a slot on needs only that data file: enabled = true plus the approved link. No template edits. */
(function () {
  'use strict';
  var configPromise = null;
  function loadConfig() {
    if (!configPromise) {
      configPromise = fetch('/data/tools/monetize-slots.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }
    return configPromise;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toolFor(el) {
    if (el.getAttribute('data-embedded') === '1') return 'embedded-zip';
    var map = { 'stacker-results': 'zip-stacker', 'ami-results': 'ami-calculator', 'payback-results': 'payback-simulator', 'checklist-results': 'contractor-checklist' };
    return map[el.id] || null;
  }
  function solarSelected(tool) {
    if (tool === 'zip-stacker') {
      var cb = document.querySelector('#stacker-form input[type="checkbox"][value="solar"]');
      return !!(cb && cb.checked);
    }
    if (tool === 'payback-simulator') {
      var sel = document.getElementById('payback-upgrade');
      return !!(sel && sel.value === 'solar');
    }
    return false;
  }
  function hasResults(el) {
    var t = (el.textContent || '').trim();
    if (!t || el.hidden) return false;
    if (el.querySelector('[role="alert"]')) return false;
    if (/^Looking up/.test(t)) return false;
    return true;
  }
  function render(el, cfg) {
    var tool = toolFor(el);
    if (!tool || !cfg || !cfg.slots) return;
    var old = el.querySelector(':scope > .tier1-slots');
    if (old) old.remove();
    if (!hasResults(el)) return;
    var wrap = document.createElement('div');
    wrap.className = 'tier1-slots';
    wrap.setAttribute('data-tier1-tool', tool);
    var visible = 0;
    Object.keys(cfg.slots).forEach(function (key) {
      var s = cfg.slots[key];
      if (!s || !s.tools || s.tools.indexOf(tool) === -1) return;
      if (s.kind === 'solar-battery-quote' && !solarSelected(tool)) return;
      var on = s.enabled === true && typeof s.url === 'string' && /^https:\/\//.test(s.url);
      var slot = document.createElement('div');
      slot.className = 'monetize-slot quote-card tier1-slot';
      slot.setAttribute('data-tier1-slot', key);
      slot.setAttribute('data-partner', s.partner || '');
      if (on) {
        slot.innerHTML = '<p><a class="tool-partner" href="' + esc(s.url) + '" target="_blank" rel="sponsored noopener noreferrer">' + esc(s.label || s.partner) + '</a></p>' +
          '<p class="tool-note">Partner link. See our <a href="/affiliate-disclosure">affiliate disclosure</a>.</p>';
        visible++;
      } else {
        slot.hidden = true;
        slot.setAttribute('aria-hidden', 'true');
      }
      wrap.appendChild(slot);
    });
    if (visible === 0) { wrap.hidden = true; wrap.setAttribute('aria-hidden', 'true'); }
    el.appendChild(wrap);
  }
  function scan(cfg) {
    var list = document.querySelectorAll('.tool-results');
    for (var i = 0; i < list.length; i++) render(list[i], cfg);
  }
  document.addEventListener('DOMContentLoaded', function () {
    loadConfig().then(function (cfg) {
      if (!cfg) return;
      var pending = false;
      var observer = new MutationObserver(function (muts) {
        var relevant = muts.some(function (m) {
          var n = m.target.nodeType === 1 ? m.target : m.target.parentNode;
          if (n && n.classList && n.classList.contains('tier1-slots')) return false;
          if (n && n.closest && n.closest('.tier1-slots')) return false;
          return true;
        });
        if (!relevant || pending) return;
        pending = true;
        setTimeout(function () { pending = false; scan(cfg); }, 50);
      });
      var list = document.querySelectorAll('.tool-results');
      for (var i = 0; i < list.length; i++) observer.observe(list[i], { childList: true, subtree: true });
      // Embedded ZIP results are created after submit, so watch the document for new result boxes.
      var docObs = new MutationObserver(function () {
        var boxes = document.querySelectorAll('.tool-results[data-embedded="1"]');
        for (var j = 0; j < boxes.length; j++) {
          if (!boxes[j].getAttribute('data-tier1-observed')) {
            boxes[j].setAttribute('data-tier1-observed', '1');
            observer.observe(boxes[j], { childList: true, subtree: true });
            render(boxes[j], cfg);
          }
        }
      });
      docObs.observe(document.body, { childList: true, subtree: true });
      scan(cfg);
    });
  });
})();
