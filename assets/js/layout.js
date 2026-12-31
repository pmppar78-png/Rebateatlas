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

    // Platform snippet drawer (injected on deployed pages) duplicates the site drawer; keep it inert.
    var ra = document.querySelectorAll('.ra-drawer, .ra-overlay');
    for (var j = 0; j < ra.length; j++) ra[j].setAttribute('aria-hidden', 'true');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enhance);
  else enhance();
  // Run again after late injections.
  window.addEventListener('load', enhance);
})();
