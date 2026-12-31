/* Rebate Atlas tools (blueprint 3.3). Stream B.
   All results render on the page. No inline scripts, no eval, CSP-safe.
   Data: /data/rebates-2027.json (state + utility programs),
         /data/tools/ami-fy2026.json (HUD FY2026 income limits by ZIP),
         /data/tools/energy-prices.json (EIA prices),
         /data/tools/unresolved-program-links.json (program URLs that returned 404/500 on Dec 31, 2026). */
(function () {
  'use strict';

  var cache = {};
  function loadJSON(url) {
    if (!cache[url]) {
      cache[url] = fetch(url).then(function (r) {
        if (!r.ok) throw new Error('load ' + url);
        return r.json();
      });
    }
    return cache[url];
  }
  function loadDead() {
    return loadJSON('/data/tools/unresolved-program-links.json').catch(function () { return []; });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (typeof n !== 'number' || !isFinite(n)) return 'not available';
    var r = Math.round(n);
    return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US');
  }
  function round50(n) { return Math.round(n / 50) * 50; }
  function num(el) {
    if (!el) return null;
    var v = String(el.value == null ? '' : el.value).replace(/[$,\s]/g, '');
    if (v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function $(id) { return document.getElementById(id); }

  var FACTORS = [0.7, 0.8, 0.9, 1.0, 1.08, 1.16, 1.24, 1.32];

  function stateByCode(data, code) {
    for (var i = 0; i < data.states.length; i++) if (data.states[i].code === code) return data.states[i];
    return null;
  }

  function linkOrNote(url, dead, label) {
    if (!url) return '';
    if (dead.indexOf(url) !== -1) {
      return ' <span class="tool-note">(The program link on file did not open on December 31, 2026. Search the program name on the administrator\'s website.)</span>';
    }
    return ' <a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label || 'Official program page') + '</a>';
  }

  /* ---------------- AMI math ---------------- */
  // area record: [state, area_name, hud_area_name, median4, l80_1..l80_8]
  function amiLines(area, size) {
    var i = Math.max(1, Math.min(8, size)) - 1;
    var mfi = area[3] * FACTORS[i];
    return {
      ami80: round50(mfi * 0.8),
      ami150: round50(mfi * 1.5),
      hud80: area[4 + i],
      mfi: round50(mfi)
    };
  }
  function tierFor(income, lines) {
    if (income < lines.ami80) return 'below80';
    if (income <= lines.ami150) return 'mid';
    return 'above';
  }
  function tierText(tier) {
    if (tier === 'below80') return 'Below 80% of area median income. Where the state HEAR program is open to your household, this tier can receive up to 100% of eligible project costs, within the per-appliance caps and the $14,000 household maximum.';
    if (tier === 'mid') return 'From 80% to 150% of area median income. Where the state HEAR program is open to your household, this tier can receive up to 50% of eligible project costs, within the per-appliance caps and the $14,000 household maximum.';
    return 'Above 150% of area median income. HEAR rebates are only for households at or below 150% AMI. HOMES whole-home rebates are open to all income levels where a state runs HOMES, with larger amounts for households under 80% AMI, and many utility rebates have no income test.';
  }

  var FPL = {
    contiguous: [15960, 21640, 27320, 33000, 38680, 44360, 50040, 55720],
    AK: [19950, 27050, 34150, 41250, 48350, 55450, 62550, 69650],
    HI: [18360, 24890, 31420, 37950, 44480, 51010, 57540, 64070]
  };
  function fplFor(state, size) {
    var t = state === 'AK' ? FPL.AK : state === 'HI' ? FPL.HI : FPL.contiguous;
    return t[Math.max(1, Math.min(8, size)) - 1];
  }

  /* ---------------- ZIP stacker ---------------- */
  var UPGRADE_MATCH = {
    'heat pump': ['heat pump', 'hvac', 'heating', 'cooling', 'mini-split', 'ductless'],
    'heat pump water heater': ['water heater'],
    'insulation': ['insulation', 'weather', 'air seal', 'audit', 'assessment'],
    'smart thermostat': ['thermostat'],
    'electrical': ['panel', 'wiring', 'electrical', 'service upgrade', 'load service'],
    'solar': ['solar', 'battery', 'storage', 'photovoltaic'],
    'ev charger': ['ev ', 'ev)', 'charger', 'electric vehicle']
  };
  function matchesUpgrade(p, upgrades) {
    if (!upgrades || !upgrades.length) return true;
    var hay = (' ' + (p.name || '') + ' ' + (p.eligible_items || '') + ' ').toLowerCase();
    return upgrades.some(function (up) {
      var keys = UPGRADE_MATCH[up] || [up];
      return keys.some(function (k) {
        if (up === 'heat pump' && k === 'heat pump') {
          // "heat pump water heater" alone should not count as a space-heating heat pump
          var stripped = hay.split('heat pump water heater').join('');
          return stripped.indexOf('heat pump') !== -1;
        }
        return hay.indexOf(k) !== -1;
      });
    });
  }

  function statusItem(label, st, kind) {
    var lab = st[kind + '_label'] || '';
    var note = st[kind + '_note'] ? ' (' + st[kind + '_note'] + ')' : '';
    return '<li><strong>' + label + ':</strong> ' + esc(lab + note) + '</li>';
  }

  function programList(programs, dead) {
    return '<ul>' + programs.map(function (p) {
      return '<li><strong>' + esc(p.name) + ':</strong> ' + esc(p.amount || 'Amount varies') +
        (p.eligible_items ? '. Covers: ' + esc(p.eligible_items) : '') + '.' + linkOrNote(p.url, dead, 'Official program page') + '</li>';
    }).join('') + '</ul>';
  }

  function partnerCTA(upgrades) {
    var solar = upgrades && upgrades.length && upgrades.every(function (u) { return u === 'solar'; });
    var html = '<div class="tool-cta"><p><strong>Getting quotes?</strong> Compare written quotes before you sign, and confirm rebate pre-approval first.</p><p>';
    if (upgrades && upgrades.indexOf('solar') !== -1) {
      html += '<a href="https://www.energysage.com/" target="_blank" rel="noopener noreferrer">Compare solar and battery quotes on EnergySage</a> ';
    }
    if (!solar) {
      html += '<a href="https://modernize.com" target="_blank" rel="noopener noreferrer">Find local contractors on Modernize</a> ';
      if (upgrades && upgrades.indexOf('smart thermostat') !== -1) {
        html += '<a href="https://www.ecobee.com/" target="_blank" rel="noopener noreferrer">Shop Ecobee thermostats</a> ';
      }
    }
    html += '</p>';
    if (html.indexOf('tool-partner') !== -1) {
      html += '<p class="tool-note">Partner links may earn Rebate Atlas a commission. They do not change the rebate information above. <a href="/affiliate-disclosure">Affiliate disclosure</a>.</p>';
    }
    html += '</div>';
    return html;
  }

  function homeTypeNote(home) {
    if (home === 'rental') return '<p><strong>Renters:</strong> HEAR allows rebates for renters as well as owners, but the state program decides who applies, and weatherization work in a rental usually needs the landlord\'s written permission. See the <a href="/guides/renter-vs-homeowner-rebates">renter and homeowner rebate guide</a>.</p>';
    if (home === 'manufactured') return '<p><strong>Manufactured or mobile homes:</strong> some state programs run separate offers for manufactured homes, and equipment eligibility can differ. Check the <a href="/guides/manufactured-home-rebates">manufactured home rebate guide</a> and ask the program.</p>';
    if (home === 'multi_unit') return '<p><strong>Condos and multi-unit buildings:</strong> rebates for shared equipment or the building envelope may go through the owner or association, and some state HOMES launches started with multifamily buildings. Ask the program which applicant it accepts.</p>';
    return '';
  }

  function renderStack(zip, opts, target) {
    opts = opts || {};
    target.hidden = false;
    if (!/^\d{5}$/.test(zip)) {
      target.innerHTML = '<p role="alert">Please enter a valid 5-digit ZIP code.</p>';
      return;
    }
    target.innerHTML = '<p>Looking up ' + esc(zip) + '&hellip;</p>';
    Promise.all([loadJSON('/data/rebates-2027.json'), loadDead(), loadJSON('/data/tools/ami-fy2026.json').catch(function () { return null; })]).then(function (res) {
      var data = res[0], dead = res[1], ami = res[2];
      if (ami && !ami.zip[zip]) {
        target.innerHTML = '<p role="alert">ZIP not found: ' + esc(zip) + ' is not a ZIP code in our list. Check the five digits, or <a href="/states/">browse all states</a>.</p>';
        return;
      }
      var code = data.zip3_to_state[zip.slice(0, 3)];
      if (!code && ami && ami.zip[zip] && ami.areas[ami.zip[zip][0]]) code = ami.areas[ami.zip[zip][0]][0];
      var st = code ? stateByCode(data, code) : null;
      if (!st) {
        target.innerHTML = '<p role="alert">We could not match ZIP code ' + esc(zip) + ' to a state. Check the five digits, or <a href="/states/">browse all states</a>.</p>';
        return;
      }
      var upgrades = opts.upgrades || [];
      var html = '<h2>Rebate stack for ' + esc(zip) + ' (' + esc(st.name) + ')</h2>';
      html += '<p>HOMES and HEAR status checked December 31, 2026 against the <a href="https://www.naseo.org/topics/home-energy-rebates" target="_blank" rel="noopener">NASEO Home Energy Rebates tracker</a>. <a href="/states/' + esc(st.slug) + '/">Open the full ' + esc(st.name) + ' rebate page</a>.</p>';
      html += '<ul>' + statusItem('HOMES whole-home rebates', st, 'homes') + statusItem('HEAR electrification rebates', st, 'hear') + '</ul>';
      html += homeTypeNote(opts.home);
      html += '<p><strong>Federal tax credits:</strong> The IRS says the 25C credit applies only to property placed in service through December 31, 2025, and the 25D credit "is not available for any property placed in service after December 31, 2025" (<a href="https://www.irs.gov/credits-deductions/energy-efficient-home-improvement-credit" target="_blank" rel="noopener">IRS 25C</a>, <a href="https://www.irs.gov/credits-deductions/residential-clean-energy-credit" target="_blank" rel="noopener">IRS 25D</a>). Neither belongs in a 2027 stack for new work.</p>';

      // Income lines from HUD FY2026 by ZIP
      if (ami && ami.zip[zip]) {
        var ids = ami.zip[zip];
        var size = opts.size || 4;
        html += '<h3>Income lines for this ZIP (HUD FY2026)</h3><div class="table-scroll"><table><caption>Area median income lines for a household of ' + esc(size) + '</caption><thead><tr><th scope="col">Area</th><th scope="col">80% AMI</th><th scope="col">150% AMI</th></tr></thead><tbody>';
        ids.forEach(function (id) {
          var a = ami.areas[id];
          var L = amiLines(a, size);
          html += '<tr><th scope="row">' + esc(a[1]) + ', ' + esc(a[0]) + '</th><td>' + money(L.ami80) + '</td><td>' + money(L.ami150) + '</td></tr>';
        });
        html += '</tbody></table></div>';
        if (ids.length > 1) html += '<p class="tool-note">This ZIP crosses more than one income-limit area. Use the area where your home is.</p>';
        if (opts.income !== null && opts.income !== undefined && isFinite(opts.income)) {
          var L0 = amiLines(ami.areas[ids[0]], size);
          html += '<p><strong>Your income tier' + (ids.length > 1 ? ' (using ' + esc(ami.areas[ids[0]][1]) + ')' : '') + ':</strong> ' + esc(tierText(tierFor(opts.income, L0))) + '</p>';
        }
        html += '<p class="tool-note">Source: <a href="https://www.huduser.gov/portal/datasets/il.html" target="_blank" rel="noopener">HUD FY2026 Income Limits</a>. Check your exact figures in the <a href="/tools/ami-calculator">AMI income calculator</a>.</p>';
      } else if (ami) {
        html += '<p>HUD income-limit areas could not be matched to this ZIP automatically. Use the <a href="/tools/ami-calculator">AMI income calculator</a> and pick your county.</p>';
      }

      if (st.state_programs && st.state_programs.length) {
        var sp = st.state_programs.filter(function (p) { return matchesUpgrade(p, upgrades); });
        html += '<h3>State programs listed for ' + esc(st.name) + '</h3>';
        if (sp.length) html += programList(sp, dead);
        else html += '<p>None of the listed state programs mention the upgrades you picked. <a href="/states/' + esc(st.slug) + '/">See all ' + esc(st.name) + ' programs</a>.</p>';
      }

      html += '<h3>Utility programs listed for ' + esc(st.name) + '</h3>';
      html += '<p>Utility service territories do not follow ZIP boundaries, so pick your utility from your bill. Amounts are the figures recorded in the Rebate Atlas state dataset; confirm the current amount on the utility\'s own page before you apply.</p>';
      var utils = st.utilities || [];
      if (opts.utility) utils = utils.filter(function (u) { return u.name === opts.utility; });
      var shown = 0;
      utils.forEach(function (u) {
        var progs = (u.programs || []).filter(function (p) { return matchesUpgrade(p, upgrades); });
        if (!progs.length) return;
        shown++;
        html += '<h4>' + esc(u.name) + '</h4>' + programList(progs, dead);
      });
      if (!shown) html += '<p>No listed utility program matched those upgrades' + (opts.utility ? ' for ' + esc(opts.utility) : '') + '. <a href="/states/' + esc(st.slug) + '/">See the full ' + esc(st.name) + ' utility list</a>.</p>';

      html += '<h3>Stacking rules to check</h3><ul>'
        + '<li>Ask for written pre-approval before equipment is bought or installed when the program requires it. HEAR and HOMES programs generally do.</li>'
        + '<li>A rebate that pays part of an invoice usually lowers the cost another program will pay on. Ask each program how it treats other rebates.</li>'
        + '<li>HEAR maximums per household: heat pump $8,000, heat pump water heater $1,750, insulation and air sealing $1,600, electrical panel $4,000, wiring $2,500, and $14,000 combined (<a href="https://www.energystar.gov/partner-resources/state-and-tribal-rebate-programs/hear-program" target="_blank" rel="noopener">ENERGY STAR HEAR program page</a>).</li>'
        + '</ul>';
      html += partnerCTA(upgrades);
      html += '<p><a href="/tools/contractor-checklist">Check a contractor quote before you sign</a> &middot; <a href="/tools/payback-simulator?zip=' + esc(zip) + '">Estimate payback</a> &middot; <a href="/chat?zip=' + esc(zip) + '">Ask Rebate AI about this ZIP</a></p>';
      target.innerHTML = html;
    }).catch(function () {
      target.innerHTML = '<p role="alert">The rebate data could not be loaded. <a href="/states/">Browse states</a> instead.</p>';
    });
  }

  function fillUtilityChoices(zip) {
    var sel = $('stacker-utility');
    if (!sel) return;
    loadJSON('/data/rebates-2027.json').then(function (data) {
      var code = data.zip3_to_state[zip.slice(0, 3)];
      var st = code ? stateByCode(data, code) : null;
      sel.innerHTML = '<option value="">All listed utilities in my state</option>';
      if (!st) return;
      (st.utilities || []).forEach(function (u) {
        var o = document.createElement('option');
        o.value = u.name; o.textContent = u.name;
        sel.appendChild(o);
      });
    }).catch(function () {});
  }

  /* Embedded ZIP forms on the homepage and state pages: show results on the page. */
  function setupEmbedded() {
    document.addEventListener('submit', function (e) {
      var form = e.target;
      if (!form || !form.classList || !form.classList.contains('zip-form')) return;
      var isHome = form.id === 'zip-form';
      var isState = !!form.getAttribute('data-state');
      if (!isHome && !isState) return;
      var input = form.querySelector('input[type="text"]');
      if (!input) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var zip = input.value.trim();
      var box = form.parentNode.querySelector('.tool-results[data-embedded="1"]');
      if (!box) {
        box = document.createElement('div');
        box.className = 'tool-results';
        box.setAttribute('data-embedded', '1');
        box.setAttribute('aria-live', 'polite');
        form.insertAdjacentElement('afterend', box);
      }
      box.hidden = false;
      if (!/^\d{5}$/.test(zip)) {
        box.innerHTML = '<p role="alert">Please enter a valid 5-digit ZIP code.</p>';
        input.focus();
        return;
      }
      var homeSel = form.querySelector('#home-type');
      renderStack(zip, { home: homeSel ? homeSel.value : '', size: 4 }, box);
    }, true);
  }

  function setupStacker() {
    var form = $('stacker-form');
    if (!form) return;
    var zipEl = $('stacker-zip');
    var params = new URLSearchParams(window.location.search);
    if (/^\d{5}$/.test(params.get('zip') || '')) zipEl.value = params.get('zip');
    zipEl.addEventListener('change', function () { fillUtilityChoices(zipEl.value.trim()); });
    if (zipEl.value) fillUtilityChoices(zipEl.value.trim());
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var upgrades = Array.prototype.map.call(form.querySelectorAll('input[type="checkbox"]:checked'), function (c) { return c.value; });
      var util = $('stacker-utility');
      renderStack(zipEl.value.trim(), {
        size: parseInt($('stacker-size').value, 10) || 4,
        income: num($('stacker-income')),
        home: $('stacker-home') ? $('stacker-home').value : '',
        utility: util ? util.value : '',
        upgrades: upgrades
      }, $('stacker-results'));
    });
    if (/^\d{5}$/.test(params.get('zip') || '')) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  /* ---------------- AMI calculator ---------------- */
  function setupAMI() {
    var form = $('ami-form');
    if (!form) return;
    var zipEl = $('ami-zip'), stateEl = $('ami-state'), areaEl = $('ami-area');
    var amiData = null;
    var zipNotFound = '';

    function fillStates() {
      var codes = Object.keys(amiData.states).sort(function (a, b) {
        return stateName(a).localeCompare(stateName(b));
      });
      codes.forEach(function (c) {
        var o = document.createElement('option');
        o.value = c; o.textContent = stateName(c);
        stateEl.appendChild(o);
      });
    }
    function fillAreas(code, selected) {
      areaEl.innerHTML = '';
      (amiData.states[code] || []).forEach(function (id) {
        var o = document.createElement('option');
        o.value = String(id);
        o.textContent = amiData.areas[id][1];
        areaEl.appendChild(o);
      });
      if (selected !== undefined) areaEl.value = String(selected);
    }
    function lookupZip() {
      var zip = zipEl.value.trim();
      var note = $('ami-zip-note');
      if (!/^\d{5}$/.test(zip)) { note.textContent = ''; zipNotFound = ''; if (!areaEl.options.length) fillAreas(stateEl.value); return; }
      var ids = amiData.zip[zip];
      if (!ids || !ids.length) {
        note.textContent = 'ZIP not found: ' + zip + ' is not in the HUD income-limit ZIP list (some PO Box ZIP codes are not). Choose your state and county below, or check the ZIP code.';
        areaEl.innerHTML = '<option value="">Choose a county or area</option>';
        $('ami-results').innerHTML = '';
        zipNotFound = zip;
        return;
      }
      zipNotFound = '';
      var a = amiData.areas[ids[0]];
      stateEl.value = a[0];
      fillAreas(a[0], ids[0]);
      if (ids.length > 1) {
        note.textContent = 'This ZIP crosses ' + ids.length + ' income-limit areas: ' + ids.map(function (id) { return amiData.areas[id][1]; }).join('; ') + '. The first is selected; change the area if your home is in another one.';
      } else {
        note.textContent = 'Matched to ' + a[1] + ', ' + a[0] + ' (' + a[2] + ').';
      }
    }

    loadJSON('/data/tools/ami-fy2026.json').then(function (d) {
      amiData = d;
      fillStates();
      stateEl.value = 'PA';
      fillAreas('PA');
      stateEl.addEventListener('change', function () { fillAreas(stateEl.value); zipNotFound = ''; });
      areaEl.addEventListener('change', function () { if (areaEl.value) zipNotFound = ''; });
      zipEl.addEventListener('change', lookupZip);
      var params = new URLSearchParams(window.location.search);
      if (/^\d{5}$/.test(params.get('zip') || '')) { zipEl.value = params.get('zip'); lookupZip(); }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var out = $('ami-results');
        var income = num($('ami-income'));
        var size = parseInt($('ami-size').value, 10) || 4;
        var id = parseInt(areaEl.value, 10);
        var typedZip = zipEl.value.trim();
        if (/^\d{5}$/.test(typedZip) && (!amiData.zip[typedZip] || !amiData.zip[typedZip].length) && (!areaEl.value || typedZip === zipNotFound)) {
          out.innerHTML = '<p role="alert">ZIP not found: ' + esc(typedZip) + ' is not in the HUD income-limit ZIP list. Check the ZIP code, or clear it and choose your state and county.</p>';
          return;
        }
        if (typedZip && !/^\d{5}$/.test(typedZip)) {
          out.innerHTML = '<p role="alert">ZIP not found: enter a 5-digit ZIP code, or clear the ZIP field and choose your state and county.</p>';
          return;
        }
        if (income === null || income < 0 || !isFinite(id) || !amiData.areas[id]) {
          out.innerHTML = '<p role="alert">Choose an area and enter your annual household income.</p>';
          return;
        }
        var a = amiData.areas[id];
        var L = amiLines(a, size);
        var tier = tierFor(income, L);
        var fpl = fplFor(a[0], size);
        var wap = fpl * 2;
        var zip = zipEl.value.trim();
        var html = '<h2>Result for ' + esc(a[1]) + ', ' + esc(a[0]) + '</h2>';
        html += '<div class="table-scroll"><table><caption>HUD FY2026 income lines for a household of ' + esc(size) + ' in ' + esc(a[2]) + '</caption>'
          + '<thead><tr><th scope="col">Line</th><th scope="col">Annual household income</th></tr></thead><tbody>'
          + '<tr><th scope="row">Area median income (100% AMI)</th><td>' + money(L.mfi) + '</td></tr>'
          + '<tr><th scope="row">80% AMI (HEAR: up to 100% of costs)</th><td>' + money(L.ami80) + '</td></tr>'
          + '<tr><th scope="row">150% AMI (HEAR: up to 50% of costs)</th><td>' + money(L.ami150) + '</td></tr>'
          + '<tr><th scope="row">HUD published low-income (80%) limit</th><td>' + money(L.hud80) + '</td></tr>'
          + '<tr><th scope="row">Your income</th><td>' + money(income) + '</td></tr>'
          + '</tbody></table></div>';
        html += '<p><strong>HEAR income tier:</strong> ' + esc(tierText(tier)) + '</p>';
        html += '<p><strong>HOMES:</strong> HOMES whole-home rebates are available at all income levels where a state runs the program. DOE notes that grantees may increase HOMES rebates for households with income less than 80% of the area median (<a href="https://www.energy.gov/scep/home-energy-rebates-program" target="_blank" rel="noopener">DOE Home Energy Rebates</a>).' + (income < L.ami80 ? ' Your income is below 80% AMI, so ask whether the higher low-income HOMES amount applies.' : '') + '</p>';
        html += '<p><strong>Weatherization Assistance Program:</strong> DOE says households at or below 200% of the poverty income guidelines, or that receive Supplemental Security Income, are considered eligible under DOE guidelines (<a href="https://www.energy.gov/scep/wap/how-apply-weatherization-assistance" target="_blank" rel="noopener">DOE WAP</a>). For a household of ' + esc(size) + ', 200% of the 2026 guideline is ' + money(wap) + ' (guideline ' + money(fpl) + ', <a href="https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm" target="_blank" rel="noopener">HHS, January 15, 2026</a>). ';
        html += income <= wap ? 'Your income is at or below that line.' : 'Your income is above that line, unless someone in the household receives SSI.';
        html += ' States may also use LIHEAP income rules, so confirm with your state weatherization office.</p>';
        if (L.hud80 !== L.ami80) {
          html += '<p class="tool-note">HUD\'s published 80% low-income limit (' + money(L.hud80) + ') differs from 80% of AMI here because HUD adjusts some limits for high housing costs, state medians or floors. Rebate programs decide which figure they use, so confirm with the program.</p>';
        }
        html += '<p class="tool-note">Source: <a href="https://www.huduser.gov/portal/datasets/il/il26/Section8-FY26.xlsx" target="_blank" rel="noopener">HUD FY2026 Income Limits file</a>, effective May 1, 2026. 80% and 150% AMI are the area median family income adjusted for household size with HUD\'s factors (70%, 80%, 90%, 100%, then 8 percentage points more per person above 4), rounded to the nearest $50. This is a planning estimate, not an eligibility decision.</p>';
        if (/^\d{5}$/.test(zip)) html += '<p><a href="/tools/zip-stacker?zip=' + esc(zip) + '">See rebates for ZIP ' + esc(zip) + '</a></p>';
        out.innerHTML = html;
      });
    }).catch(function () {
      $('ami-results').innerHTML = '<p role="alert">The income-limit data could not be loaded. Look up your county in the <a href="https://www.huduser.gov/portal/datasets/il.html" target="_blank" rel="noopener">HUD income limits</a>.</p>';
    });
  }

  var STATE_NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  function stateName(c) { return STATE_NAMES[c] || c; }

  /* ---------------- Payback simulator ---------------- */
  var BTU = { gas: 1036000, oil: 138500, propane: 91452, kwh: 3412 }; // per Mcf, gallon, gallon, kWh
  var OLD_EFF = { gas: 0.80, oil: 0.80, propane: 0.80, electric: 1.0 };
  var HP_COP = 2.5;
  var HPWH_UEF = 3.3, ERWH_UEF = 0.92;

  function setupPayback() {
    var form = $('payback-form');
    if (!form) return;
    var prices = null, reb = null;
    var stateEl = $('payback-state'), zipEl = $('payback-zip'), upEl = $('payback-upgrade'), fuelEl = $('payback-fuel');

    function fuelPrice(st, fuel) {
      var p = prices.states[st];
      if (!p) return null;
      if (fuel === 'gas') return p.gas_usd_mcf;
      if (fuel === 'oil') return p.oil_usd_gal;
      if (fuel === 'propane') return p.propane_usd_gal;
      return null;
    }
    function fuelUnit(fuel) {
      return fuel === 'gas' ? 'per Mcf (thousand cubic feet)' : 'per gallon';
    }
    function refreshPrices() {
      if (!prices) return;
      var st = stateEl.value;
      var p = prices.states[st];
      if (!p) return;
      $('payback-rate').value = p.elec_cents_kwh.toFixed(2);
      var fuel = fuelEl.value;
      var fp = fuelPrice(st, fuel);
      $('payback-fuel-price').value = fp === null ? '' : fp.toFixed(3);
      $('payback-fuel-unit').textContent = fuel === 'electric' ? '' : fuelUnit(fuel);
      updateFieldVisibility();
    }
    function updateFieldVisibility() {
      var up = upEl.value;
      var heating = up === 'heatpump' || up === 'insulation';
      show('row-fuel', heating || up === 'hpwh');
      show('row-usage', heating || up === 'hpwh');
      var uField = $('payback-usage'); if (uField && uField.parentNode) uField.parentNode.hidden = up === 'hpwh';
      show('row-usage-pct', up === 'insulation');
      show('row-solar', up === 'solar');
      show('row-ev', up === 'ev');
      show('row-manual', up === 'panel');
      var fuel = fuelEl.value;
      show('row-fuel-price', (heating || up === 'hpwh') && fuel !== 'electric');
      var usageLabel = $('payback-usage-label');
      if (usageLabel) {
        usageLabel.textContent = up === 'hpwh' ? 'Not used for water heaters; enter the yearly water-heating cost instead' : 'Yearly heating fuel use (optional, Mcf, gallons or kWh)';
      }
    }
    function show(id, on) { var el = $(id); if (el) el.hidden = !on; }

    Promise.all([loadJSON('/data/tools/energy-prices.json'), loadJSON('/data/rebates-2027.json')]).then(function (r) {
      prices = r[0]; reb = r[1];
      Object.keys(STATE_NAMES).sort(function (a, b) { return STATE_NAMES[a].localeCompare(STATE_NAMES[b]); }).forEach(function (c) {
        var o = document.createElement('option'); o.value = c; o.textContent = STATE_NAMES[c]; stateEl.appendChild(o);
      });
      stateEl.value = 'PA';
      var params = new URLSearchParams(window.location.search);
      var zip = params.get('zip') || '';
      if (/^\d{5}$/.test(zip)) { zipEl.value = zip; applyZip(); }
      refreshPrices();
    }).catch(function () {
      $('payback-results').innerHTML = '<p role="alert">Price data could not be loaded. Enter your own electricity rate and fuel price.</p>';
    });

    function applyZip() {
      var zip = zipEl.value.trim();
      var note = $('payback-zip-note');
      if (!reb || !/^\d{5}$/.test(zip)) { note.textContent = ''; return; }
      var code = reb.zip3_to_state[zip.slice(0, 3)];
      if (code && STATE_NAMES[code]) {
        stateEl.value = code;
        note.textContent = 'ZIP ' + zip + ' is in ' + STATE_NAMES[code] + '.';
        refreshPrices();
      } else {
        note.textContent = 'That ZIP code could not be matched to a state. Pick your state.';
      }
    }
    zipEl.addEventListener('change', applyZip);
    stateEl.addEventListener('change', refreshPrices);
    fuelEl.addEventListener('change', refreshPrices);
    upEl.addEventListener('change', updateFieldVisibility);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var out = $('payback-results');
      var cost = num($('payback-cost'));
      var rebates = num($('payback-rebates')) || 0;
      if (cost === null || cost < 0) { out.innerHTML = '<p role="alert">Enter the upfront quote.</p>'; return; }
      if (rebates < 0) rebates = 0;
      var net = Math.max(0, cost - rebates);
      var rate = num($('payback-rate'));
      if ((rate === null || rate <= 0) && prices) rate = prices.states[stateEl.value].elec_cents_kwh;
      var kwhPrice = rate / 100;
      var up = upEl.value, fuel = fuelEl.value;
      var st = stateEl.value;
      var savings = null, basis = '', warn = '', panelNoSavings = false;
      var manual = num($('payback-savings'));

      if (up === 'panel') {
        savings = manual !== null ? manual : 0;
        basis = manual !== null ? 'the yearly savings you entered' : 'no direct bill savings, because a panel upgrade is enabling equipment. Enter a figure only if your contractor gave one';
        panelNoSavings = manual === null;
      } else if (manual !== null && up !== 'solar' && up !== 'ev' && $('row-manual-any') === null && false) {
        savings = manual;
      } else if (up === 'solar') {
        var kw = num($('payback-kw'));
        var prod = num($('payback-production'));
        if (prod === null && kw !== null) { prod = kw * 1400; }
        if (prod === null) { prod = 7 * 1400; warn = 'No system size entered, so a 7 kW system was assumed. '; }
        var selfUse = num($('payback-selfuse'));
        if (selfUse === null) selfUse = 100;
        selfUse = Math.max(0, Math.min(100, selfUse)) / 100;
        savings = prod * selfUse * kwhPrice;
        basis = warn + Math.round(prod).toLocaleString('en-US') + ' kWh of yearly production, ' + Math.round(selfUse * 100) + '% valued at ' + rate.toFixed(2) + ' cents per kWh. Production defaults to 1,400 kWh per kW per year when you do not enter your installer\'s estimate. Export credit rules differ by state, so use your installer\'s production and your utility\'s export rate for a firm number';
      } else if (up === 'ev') {
        var miles = num($('payback-miles')); if (miles === null) miles = 12000;
        var mpg = num($('payback-mpg')); if (mpg === null || mpg <= 0) mpg = 25;
        var gasPrice = num($('payback-gasprice'));
        var miPerKwh = num($('payback-mikwh')); if (miPerKwh === null || miPerKwh <= 0) miPerKwh = 3;
        if (gasPrice === null) {
          savings = null;
          basis = '';
          out.innerHTML = '<p role="alert">Enter the gasoline price you pay, in dollars per gallon, to compare fuel costs.</p>';
          return;
        }
        var gasCost = miles / mpg * gasPrice;
        var evCost = miles / miPerKwh * kwhPrice;
        savings = gasCost - evCost;
        basis = Math.round(miles).toLocaleString('en-US') + ' miles a year: gasoline ' + money(gasCost) + ' versus home charging ' + money(evCost) + '. The charger itself does not save money; the savings come from driving on electricity instead of gasoline. Defaults are 25 mpg and 3 miles per kWh';
      } else {
        // heating upgrades and water heater
        var fp = num($('payback-fuel-price'));
        if (fuel !== 'electric' && (fp === null || fp <= 0) && prices) fp = fuelPrice(st, fuel);
        var usage = num($('payback-usage'));
        var bill = num($('payback-bill'));
        var oldCost, usedDefault = false;
        if (up === 'hpwh') {
          // yearly water-heating cost estimate
          if (bill !== null) oldCost = bill;
          else {
            usedDefault = true;
            if (fuel === 'electric') oldCost = 3000 / ERWH_UEF * kwhPrice;
            else oldCost = (20 / OLD_EFF[fuel]) * 1000000 / BTU[fuel] * fp; // about 20 MMBtu delivered? see note
          }
          var newCost;
          if (fuel === 'electric') newCost = oldCost * ERWH_UEF / HPWH_UEF;
          else {
            // delivered heat from old cost
            var deliveredMMBtu = fuel === 'electric' ? 0 : oldCost / fp * BTU[fuel] / 1000000 * OLD_EFF[fuel];
            newCost = deliveredMMBtu * 1000000 / (HPWH_UEF * BTU.kwh) * kwhPrice;
          }
          savings = oldCost - newCost;
          basis = (usedDefault ? 'a default yearly water-heating use (about 3,000 kWh for an electric tank, or about 20 MMBtu of delivered heat for a fuel-fired tank), because no yearly cost was entered. ' : 'the yearly water-heating cost you entered. ')
            + 'Current water heating cost ' + money(oldCost) + ', estimated heat pump water heater cost ' + money(newCost) + ', using UEF 0.92 for an electric resistance tank, 80% efficiency for fuel-fired tanks and UEF 3.3 for the heat pump water heater';
        } else {
          if (usage !== null && fuel !== 'electric') oldCost = usage * fp;
          else if (usage !== null && fuel === 'electric') oldCost = usage * kwhPrice;
          else if (bill !== null) oldCost = bill;
          else {
            usedDefault = true;
            var defMMBtu = 50; // delivered heat default
            if (fuel === 'electric') oldCost = defMMBtu * 1000000 / BTU.kwh * kwhPrice;
            else oldCost = defMMBtu / OLD_EFF[fuel] * 1000000 / BTU[fuel] * fp;
          }
          if (up === 'insulation') {
            var pct = num($('payback-pct')); if (pct === null) pct = 15;
            pct = Math.max(0, Math.min(60, pct)) / 100;
            savings = oldCost * pct;
            basis = (usedDefault ? 'a default of 50 MMBtu of delivered heat per year, because no usage or bill was entered. ' : '') + Math.round(pct * 100) + '% of a current yearly heating cost of ' + money(oldCost);
          } else {
            var delivered;
            if (fuel === 'electric') delivered = oldCost / kwhPrice * BTU.kwh / 1000000;
            else delivered = oldCost / fp * BTU[fuel] / 1000000 * OLD_EFF[fuel];
            var hpKwh = delivered * 1000000 / (HP_COP * BTU.kwh);
            var hpCost = hpKwh * kwhPrice;
            savings = oldCost - hpCost;
            basis = (usedDefault ? 'a default of 50 MMBtu of delivered heat per year, because no usage or bill was entered. ' : '')
              + 'Current yearly heating cost ' + money(oldCost) + ', estimated heat pump heating cost ' + money(hpCost) + ' at a seasonal COP of ' + HP_COP + '. Existing equipment is assumed to be 80% efficient for gas, oil or propane, or electric resistance';
          }
        }
      }

      if (savings !== null && !isFinite(savings)) savings = null;
      var payback = savings !== null && savings > 0 ? net / savings : null;
      var ten = savings !== null ? savings * 10 - net : null;
      var html = '<h2>Payback result for ' + esc(STATE_NAMES[st] || st) + '</h2><div class="table-scroll"><table><tbody>'
        + '<tr><th scope="row">Upfront quote</th><td>' + money(cost) + '</td></tr>'
        + '<tr><th scope="row">Expected rebates</th><td>' + money(rebates) + '</td></tr>'
        + '<tr><th scope="row">Net out-of-pocket</th><td>' + money(net) + '</td></tr>'
        + '<tr><th scope="row">Estimated yearly savings</th><td>' + (savings === null ? 'not available' : money(savings)) + '</td></tr>'
        + '<tr><th scope="row">Simple payback</th><td>' + (payback === null ? 'Not applicable' : (Math.round(payback * 10) / 10).toLocaleString('en-US') + ' years') + '</td></tr>'
        + '<tr><th scope="row">10-year net savings</th><td>' + (ten === null ? 'not available' : money(ten)) + '</td></tr>'
        + '</tbody></table></div>';
      if (rebates > cost) html += '<p>The rebates you entered are larger than the quote, so net cost is shown as $0.</p>';
      if (savings !== null && savings <= 0 && !panelNoSavings) html += '<p>At these prices the upgrade does not lower yearly energy costs, so there is no payback from bill savings alone. Comfort, equipment age or other benefits may still matter.</p>';
      if (basis) html += '<p>Yearly savings use ' + esc(basis) + '.</p>';
      html += '<p class="tool-note">Electricity price: ' + (rate !== null ? rate.toFixed(2) : '') + ' cents per kWh. State averages come from <a href="https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a" target="_blank" rel="noopener">EIA Electric Power Monthly, Table 5.6.A (October 2026)</a>; gas prices from <a href="https://www.eia.gov/dnav/ng/ng_pri_sum_a_EPG0_PRS_DMcf_a.htm" target="_blank" rel="noopener">EIA 2025 annual residential gas prices</a>; oil and propane from the <a href="https://www.eia.gov/petroleum/heatingoilpropane/" target="_blank" rel="noopener">EIA Heating Oil and Propane Update for December 28, 2026</a>. Federal 25C and 25D credits ended for property placed in service after December 31, 2025, so they are not subtracted.</p>';
      var zip = zipEl.value.trim();
      html += '<p><a href="/tools/zip-stacker' + (/^\d{5}$/.test(zip) ? '?zip=' + esc(zip) : '') + '">Find rebates to enter above</a> &middot; <a href="/tools/contractor-checklist">Check the quote</a></p>';
      if (net > 0) html += '<p class="tool-note">If you plan to finance the remaining ' + money(net) + ', compare offers from more than one lender, for example <a href="https://www.lendingtree.com/" target="_blank" rel="noopener noreferrer">LendingTree</a>.</p>';
      out.innerHTML = html;
    });
  }

  /* ---------------- Contractor checklist ---------------- */
  function setupChecklist() {
    var form = $('checklist-form');
    if (!form) return;
    function review() {
      var boxes = form.querySelectorAll('input[type="checkbox"][data-risk]');
      var missing = [], done = 0;
      boxes.forEach(function (b) { if (b.checked) done++; else missing.push(b.getAttribute('data-risk')); });
      var out = $('checklist-results');
      var head = '<h2>' + done + ' of ' + boxes.length + ' checks confirmed</h2>';
      if (!missing.length) out.innerHTML = head + '<p>Every item is marked. Keep the written approvals, the itemized invoice and the model numbers together in case the rebate program asks for them.</p>';
      else out.innerHTML = head + '<p>Resolve these before you sign:</p><ul>' + missing.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); review(); });
    form.addEventListener('change', function () { if ($('checklist-results').innerHTML) review(); });
    var printBtn = $('checklist-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
    var resetBtn = $('checklist-reset');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      form.reset();
      $('checklist-results').innerHTML = '';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    setupEmbedded();
    setupStacker();
    setupAMI();
    setupPayback();
    setupChecklist();
  });
})();
