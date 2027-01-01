/**
 * layout.js — Stream D shared layout behaviour (Wave 2 / 3.1).
 * External file so it complies with the CSP (script-src 'self').
 *  1. Removes the old mobile "Quick Links" bar if an older main.js still injects it.
 *  2. Makes the hamburger open the full menu drawer on every screen size.
 *  3. Adds the homepage quick-action pill bar under the headline if the page lacks one.
 *  4. Fills the footer year on pages that do not load main.js.
 *  5. Keeps the header "Ask Rebate AI" label if a platform snippet rewrites it.
 * It never removes page content.
 */
(function () {
  'use strict';

  // Load the same provider buttons on every page without editing each page.
  if (!document.querySelector('script[src="/assets/js/monetize-slots.js"]')) {
    var providerScript = document.createElement('script');
    providerScript.src = '/assets/js/monetize-slots.js';
    providerScript.defer = true;
    document.head.appendChild(providerScript);
  }

  var toggle = document.getElementById('nav-toggle');
  var drawer = document.getElementById('mobileMenuDrawer');
  var backdrop = document.getElementById('mobileMenuBackdrop');
  var closeBtn = document.getElementById('mobileMenuClose');

  function isOpen() { return !!(drawer && drawer.classList.contains('open')); }

  function setOpen(open) {
    if (!drawer || !backdrop) return;
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var first = drawer.querySelector('a, button');
      if (first) first.focus({ preventScroll: true });
    } else if (toggle && drawer.contains(document.activeElement)) {
      toggle.focus({ preventScroll: true });
    }
  }

  if (toggle && drawer && backdrop) {
    // Capture phase on document: runs before any other click handler on the button,
    // and stopImmediatePropagation keeps older handlers from toggling the drawer twice.
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('#nav-toggle')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(!isOpen());
        return;
      }
      if (t.closest('#mobileMenuClose') || t.closest('#mobileMenuBackdrop')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
        return;
      }
      if (isOpen() && t.closest('#mobileMenuDrawer a')) setOpen(false);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) setOpen(false);
    });
  }

  function enhance() {
    // 1. Old quick-links bar (injected by main.js before Wave 2) pushes the ZIP box down.
    var quick = document.querySelectorAll('.mobile-quick-links');
    for (var i = 0; i < quick.length; i++) quick[i].parentNode.removeChild(quick[i]);

    // 3. Homepage quick-action pills (blueprint 3.1), only if the page does not already have them.
    if (document.body.classList.contains('page-home')) {
      var hero = document.querySelector('.hero');
      if (hero && !hero.querySelector('.quick-actions')) {
        var nav = document.createElement('nav');
        nav.className = 'quick-actions';
        nav.setAttribute('aria-label', 'Quick actions');
        var items = [
          ['#zip-form', 'ZIP Rebate Finder'],
          ['/tools/ami-calculator', 'AMI Income Check'],
          ['/tools/payback-simulator', 'Payback Simulator'],
          ['/blog/homes-hear-program-tracker-2026', 'Live State Tracker']
        ];
        items.forEach(function (it) {
          var a = document.createElement('a');
          a.href = it[0];
          a.textContent = it[1];
          nav.appendChild(a);
        });
        var anchor = hero.querySelector('.lede') || hero.querySelector('h1');
        if (anchor) anchor.insertAdjacentElement('afterend', nav);
        else hero.appendChild(nav);
      }
    }

    // Eyebrow: if the homepage HTML already has the 2027 wording, do not overlay it.
    var eyebrow = document.querySelector('.page-home .hero > .eyebrow');
    if (eyebrow && /2027/.test(eyebrow.textContent)) eyebrow.setAttribute('data-eyebrow-current', 'true');

    // 4. Footer year
    var yearEl = document.getElementById('year');
    if (yearEl && !yearEl.textContent.trim()) yearEl.textContent = String(new Date().getFullYear());

    // 5. Header CTA label
    var cta = document.querySelector('.site-header > .header-ai-cta');
    if (cta && cta.getAttribute('data-label-lock') === 'ask' && cta.textContent.trim() !== 'Ask Rebate AI') {
      cta.textContent = 'Ask Rebate AI';
    }


  // 6. Freshness line on every program card and program table (Stream D).
  var VERIFIED_TEXT = (/^es(?:-|$)/i.test(document.documentElement.lang || '') || /^\/es(?:\/|$)/i.test(location.pathname)) ? 'Edición 2027.' : '2027 Edition.';
  function hasVerified(el) { return /verified|2027 Edition|Edición 2027/i.test(el.textContent || ''); }
  function stamp(after) {
    var p = document.createElement('p');
    p.className = 'verified-line sources-verified';
    p.textContent = VERIFIED_TEXT;
    after.insertAdjacentElement('afterend', p);
  }
  function addFreshness() {
    var cards = document.querySelectorAll('.program-card');
    for (var i = 0; i < cards.length; i++) {
      if (hasVerified(cards[i]) || cards[i].getAttribute('data-verified-line')) continue;
      var line = document.createElement('p');
      line.className = 'verified-line sources-verified';
      line.textContent = VERIFIED_TEXT;
      cards[i].appendChild(line);
      cards[i].setAttribute('data-verified-line', 'true');
    }
    var tables = document.querySelectorAll('main table');
    for (var k = 0; k < tables.length; k++) {
      var tb = tables[k];
      if (tb.getAttribute('data-verified-line')) continue;
      var heads = tb.querySelectorAll('thead th, tr:first-child th');
      var headText = '';
      for (var h = 0; h < heads.length; h++) headText += ' ' + heads[h].textContent;
      var cap = tb.querySelector('caption');
      var capText = cap ? cap.textContent : '';
      var isProgram = /program|rebate|credit|status|incentive|upgrade|combination|installation year|available through/i.test(headText + ' ' + capText);
      if (!isProgram) continue;
      if (/verified|2027 Edition|Edición 2027/i.test(capText)) continue;
      var wrap = tb.closest('.table-scroll') || tb;
      var next = wrap.nextElementSibling;
      if (next && next.classList && next.classList.contains('verified-line')) { tb.setAttribute('data-verified-line', 'true'); continue; }
      stamp(wrap);
      tb.setAttribute('data-verified-line', 'true');
    }
  }

  // 7. Editorial-independence box on category and tool pages.
  function addIndependence() {
    var path = location.pathname;
    if (!/^\/(categories|tools)\//.test(path)) return;
    var main = document.getElementById('main-content');
    if (!main || main.querySelector('.independence-box')) return;
    var box = document.createElement('aside');
    box.className = 'independence-box answer-box';
    box.setAttribute('aria-label', 'How Rebate Atlas verifies data and makes money');
    box.style.marginTop = '22px';
    var topic = (document.querySelector('h1') && document.querySelector('h1').textContent || 'this page').replace(/\s+/g, ' ').trim();
    var safe = topic.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    box.innerHTML = '<h2>How Rebate Atlas verifies data and makes money</h2>' +
      '<p>' + safe + ' is checked by Paul Paradis and the Rebate Atlas editorial team against official sources, including the IRS, the US Department of Energy, the NASEO tracker, HUD and state energy offices, and the check date is shown on this page.</p>' +
      '<p>No company pays to be listed or described in a particular way on ' + safe + ', and Rebate Atlas currently has no active affiliate partnerships. See the <a href="/methodology/" class="inline-link">methodology</a>, the <a href="/editorial-standards/" class="inline-link">editorial standards</a> and the <a href="/affiliate-disclosure" class="inline-link">affiliate disclosure</a> for ' + safe + '.</p>';
    main.appendChild(box);
  }

    addFreshness();
    addIndependence();

    // Platform snippet drawer (injected on deployed pages) duplicates the site drawer; keep it inert.
    var ra = document.querySelectorAll('.ra-drawer, .ra-overlay');
    for (var j = 0; j < ra.length; j++) ra[j].setAttribute('aria-hidden', 'true');
  }


  // Keep every cell's mobile label in sync with its own table, including
  // tables that calculators and lookup tools create after the page loads.
  function labelTables() {
    var tables = document.querySelectorAll('main table');
    Array.prototype.forEach.call(tables, function (table) {
      var head = table.tHead;
      if (!head || !head.rows.length) return;
      var headers = [];
      Array.prototype.forEach.call(head.rows[head.rows.length - 1].cells, function (header) {
        var label = header.textContent.replace(/\s+/g, ' ').trim();
        for (var n = 0; n < (header.colSpan || 1); n++) headers.push(label);
      });
      var cards = headers.length >= 3 && !table.classList.contains('utility-main-table');
      function setRole(el, value) {
        if (cards && !el.hasAttribute('role')) el.setAttribute('role', value);
      }
      if (table.style.minWidth) table.style.removeProperty('min-width');
      setRole(table, 'table');
      setRole(head, 'rowgroup');
      Array.prototype.forEach.call(head.rows, function (row) {
        setRole(row, 'row');
        Array.prototype.forEach.call(row.cells, function (cell) { setRole(cell, cell.tagName === 'TH' ? 'columnheader' : 'cell'); });
      });
      var sections = Array.prototype.slice.call(table.tBodies);
      if (table.tFoot) sections.push(table.tFoot);
      sections.forEach(function (section) {
        setRole(section, 'rowgroup');
        Array.prototype.forEach.call(section.rows, function (row) {
          setRole(row, 'row');
          var index = 0;
          Array.prototype.forEach.call(row.cells, function (cell) {
            if (cell.tagName === 'TD') {
              if (index < headers.length && cell.getAttribute('data-label') !== headers[index]) {
                cell.setAttribute('data-label', headers[index]);
              }
              setRole(cell, 'cell');
            } else {
              setRole(cell, 'rowheader');
            }
            index += cell.colSpan || 1;
          });
        });
      });
    });
  }
  labelTables();
  document.addEventListener('DOMContentLoaded', labelTables);
  window.addEventListener('load', labelTables);
  if (window.MutationObserver) {
    var labelPending = false;
    new MutationObserver(function (mutations) {
      if (labelPending) return;
      var relevant = mutations.some(function (m) {
        var target = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (target && target.closest && target.closest('table')) return true;
        return Array.prototype.some.call(m.addedNodes, function (node) {
          return node.nodeType === 1 && (node.matches('table') || !!node.querySelector('table'));
        });
      });
      if (!relevant) return;
      labelPending = true;
      Promise.resolve().then(function () {
        labelPending = false;
        labelTables();
      });
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }

  // On phones, allow only long URLs and email addresses to wrap when they
  // cannot fit. Ordinary words and all desktop content remain unchanged.
  if (window.matchMedia && window.MutationObserver) {
    var longStringMedia = window.matchMedia('screen and (max-width: 640px)');
    var longStringPending = false;
    var longStringPattern = /\S+/g;

    function isLongAddress(token) {
      if (token.length < 20) return false;
      var value = token.replace(/^[("'“‘\[]+/, '').replace(/[).,;:!?"'”’\]]+$/, '');
      if (/^(?:https?:\/\/|www\.)\S+$/i.test(value)) return true;
      if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}(?:[\/?#]\S*)?$/i.test(value)) return true;
      return /^(?:[a-z0-9-]+\.)+(?:com|org|gov|net|edu|us|ca|io|co|info|energy|mil)(?:[\/?#]\S*)?$/i.test(value);
    }

    function wrapLongStrings() {
      longStringPending = false;
      if (!document.body) return;
      if (!longStringMedia.matches) {
        var parents = [];
        Array.prototype.forEach.call(document.querySelectorAll('span[data-ra-long-string]'), function (span) {
          var parent = span.parentNode;
          Array.prototype.forEach.call(span.querySelectorAll('wbr'), function (br) { br.parentNode.removeChild(br); });
          while (span.firstChild) parent.insertBefore(span.firstChild, span);
          parent.removeChild(span);
          if (parents.indexOf(parent) === -1) parents.push(parent);
        });
        parents.forEach(function (parent) { parent.normalize(); });
        return;
      }

      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) {
        var node = walker.currentNode;
        var parent = node.parentElement;
        if (!parent || node.nodeValue.length < 20) continue;
        if (parent.closest('script,style,noscript,template,svg,textarea,pre,code,select,option,[contenteditable],[data-ra-long-string],header,footer,nav')) continue;
        longStringPattern.lastIndex = 0;
        var match;
        var matches = [];
        while ((match = longStringPattern.exec(node.nodeValue)) !== null) {
          if (isLongAddress(match[0])) matches.push({start:match.index,text:match[0]});
        }
        if (matches.length) nodes.push({node:node,matches:matches});
      }
      nodes.forEach(function (item) {
        var text = item.node.nodeValue;
        var fragment = document.createDocumentFragment();
        var offset = 0;
        item.matches.forEach(function (match) {
          if (match.start > offset) fragment.appendChild(document.createTextNode(text.slice(offset, match.start)));
          var span = document.createElement('span');
          span.setAttribute('data-ra-long-string', '');
          var email = /^([("']?[^\s@]+@)([^\s@]+)$/.exec(match.text);
          if (email && !/^https?:/i.test(match.text)) {
            span.appendChild(document.createTextNode(email[1]));
            span.appendChild(document.createElement('wbr'));
            span.appendChild(document.createTextNode(email[2]));
          } else {
            span.textContent = match.text;
          }
          fragment.appendChild(span);
          offset = match.start + match.text.length;
        });
        if (offset < text.length) fragment.appendChild(document.createTextNode(text.slice(offset)));
        item.node.parentNode.replaceChild(fragment, item.node);
      });
    }

    var longStringObserver = new MutationObserver(function (mutations) {
      if (longStringPending || !longStringMedia.matches) return;
      var changed = mutations.some(function (m) {
        if (m.type === 'characterData') {
          var el = m.target.parentElement;
          return !(el && el.closest('[data-ra-long-string]')) && m.target.nodeValue.length >= 20;
        }
        return Array.prototype.some.call(m.addedNodes, function (node) {
          if (node.nodeType === 3) return node.nodeValue.length >= 20;
          return node.nodeType === 1 && !node.hasAttribute('data-ra-long-string');
        });
      });
      if (!changed) return;
      longStringPending = true;
      Promise.resolve().then(wrapLongStrings);
    });
    longStringObserver.observe(document.documentElement, {childList:true,subtree:true,characterData:true});
    wrapLongStrings();
    document.addEventListener('DOMContentLoaded', wrapLongStrings);
    window.addEventListener('load', wrapLongStrings);
    if (longStringMedia.addEventListener) longStringMedia.addEventListener('change', wrapLongStrings);
    else if (longStringMedia.addListener) longStringMedia.addListener(wrapLongStrings);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enhance);
  else enhance();
  // Run again after late injections.
  window.addEventListener('load', enhance);
})();
