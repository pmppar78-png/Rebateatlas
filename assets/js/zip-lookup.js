/* zip-lookup.js: /zip/ lookup. External file so it complies with the CSP (script-src 'self'). */
(function () {
  'use strict';
  var form = document.getElementById('zip-lookup-form');
  var out = document.getElementById('zip-lookup-results');
  if (!form || !out) return;

  var FIPS = {'01':'AL','02':'AK','04':'AZ','05':'AR','06':'CA','08':'CO','09':'CT','10':'DE','11':'DC','12':'FL','13':'GA','15':'HI','16':'ID','17':'IL','18':'IN','19':'IA','20':'KS','21':'KY','22':'LA','23':'ME','24':'MD','25':'MA','26':'MI','27':'MN','28':'MS','29':'MO','30':'MT','31':'NE','32':'NV','33':'NH','34':'NJ','35':'NM','36':'NY','37':'NC','38':'ND','39':'OH','40':'OK','41':'OR','42':'PA','44':'RI','45':'SC','46':'SD','47':'TN','48':'TX','49':'UT','50':'VT','51':'VA','53':'WA','54':'WV','55':'WI','56':'WY','60':'AS','66':'GU','69':'MP','72':'PR','78':'VI'};
  var TERR = {AS:'American Samoa', GU:'Guam', MP:'the Northern Mariana Islands', PR:'Puerto Rico', VI:'the U.S. Virgin Islands'};
  var FACTORS = [0.7, 0.8, 0.9, 1.0, 1.08, 1.16, 1.24, 1.32];
  var cache = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function round50(n) { return Math.round(n / 50) * 50; }
  function getJSON(url) {
    if (!cache[url]) cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error('load'); return r.json(); });
    return cache[url];
  }
  function norm(n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

  function utilityLink(name, stateSlug, manifest, stateCode) {
    var pages = (manifest && manifest.pages) || [];
    var key = norm(name);
    for (var i = 0; i < pages.length; i++) {
      var names = [pages[i].name].concat(pages[i].aliases || []);
      for (var j = 0; j < names.length; j++) {
        var stOk = !pages[i].states || pages[i].states.indexOf(stateCode) >= 0;
        if (names[j] && norm(names[j]) === key && pages[i].slug && stOk) {
          return '<a href="/utilities/' + encodeURIComponent(pages[i].slug) + '/" class="inline-link">' + esc(name) + '</a>';
        }
      }
    }
    if (stateSlug) return '<a href="/states/' + stateSlug + '/" class="inline-link">' + esc(name) + '</a>';
    return esc(name);
  }

  function render(zip, size, income, data) {
    var idx = data.idx, pre = data.pre, tracker = data.tracker, ami = data.ami, reb = data.reb, manifest = data.manifest;
    var rows = pre && pre.z[zip];
    var states = {};
    (reb.states || []).forEach(function (s) { states[s.code] = s; });
    var track = {};
    (tracker.states || []).forEach(function (s) { track[s.code] = s; });

    if (!rows) {
      var st3 = reb.zip3_to_state && reb.zip3_to_state[zip.slice(0, 3)];
      var s3 = st3 && states[st3];
      var msg = '<p role="alert">ZIP code ' + esc(zip) + ' is not in the Census 2020 ZIP Code Tabulation Area list. It may be a PO Box or a newer ZIP code.';
      if (s3) msg += ' ZIP codes starting with ' + esc(zip.slice(0, 3)) + ' are in <a href="/states/' + s3.slug + '/" class="inline-link">' + esc(s3.name) + '</a>.';
      else if (st3) msg += ' ZIP codes starting with ' + esc(zip.slice(0, 3)) + ' are in ' + esc(st3) + '.';
      msg += '</p>';
      out.innerHTML = msg;
      return;
    }

    var counties = [];
    var stateCodes = [];
    rows.forEach(function (r) {
      var c = r[0] >= 0 ? pre.c[String(r[0])] : null;
      var code = c ? FIPS[c[0].slice(0, 2)] : null;
      if (!code) {
        // County without EIA territory data (territories) or unknown: use ZIP3 state.
        code = (reb.zip3_to_state && reb.zip3_to_state[zip.slice(0, 3)]) || code;
      }
      if (code && stateCodes.indexOf(code) < 0) stateCodes.push(code);
      counties.push({ info: c, share: r[1], code: code });
    });

    var html = '<h2>Results for ZIP code ' + esc(zip) + '</h2>';

    // State
    html += '<h3>State</h3><ul>';
    stateCodes.forEach(function (code) {
      var s = states[code];
      if (s) html += '<li><a href="/states/' + s.slug + '/" class="inline-link">' + esc(s.name) + '</a></li>';
      else if (TERR[code]) html += '<li>' + esc(TERR[code]) + '</li>';
      else html += '<li>' + esc(code) + '</li>';
    });
    html += '</ul>';
    if (stateCodes.length > 1) html += '<p>This ZIP code crosses a state line, so check which state your address is in.</p>';

    // Counties and utilities
    html += '<h3>Counties and electric utilities that may serve this ZIP code</h3>';
    var anyUtil = false;
    counties.forEach(function (cty) {
      var s = cty.code && states[cty.code];
      var label = cty.info ? cty.info[1] + (cty.code ? ', ' + cty.code : '') : (cty.code && TERR[cty.code] ? 'Area in ' + TERR[cty.code] : 'Area not matched to a county');
      html += '<h4>' + esc(label) + (counties.length > 1 ? ' (' + Math.round(cty.share * 100) + '% of this ZIP code\'s land area)' : '') + '</h4>';
      if (!cty.info || !cty.info[2] || !cty.info[2].length) {
        html += '<p>The EIA-861 territory file used here covers the 50 states and Washington, D.C., so no electric utility list is available for this area.</p>';
        return;
      }
      anyUtil = true;
      html += '<div class="table-scroll"><table><caption>Electric utilities that reported serving ' + esc(label) + ' (EIA-861, 2024)</caption><thead><tr><th scope="col">Utility</th><th scope="col">Type</th><th scope="col">Residential customers in state</th></tr></thead><tbody>';
      cty.info[2].forEach(function (u) {
        var info = idx.utilities[u[0]] || ['Unknown', ''];
        html += '<tr><th scope="row">' + utilityLink(info[0], s ? s.slug : null, manifest, cty.code) + '</th><td>' + esc(info[1] || 'Not listed') + '</td><td>' + (u[1] ? Number(u[1]).toLocaleString('en-US') : 'Not listed') + '</td></tr>';
      });
      html += '</tbody></table></div>';
    });
    if (anyUtil) html += '<p class="tool-note">These utilities reported serving at least part of the county. Your address may be served by only one of them, so check the utility name on your electric bill.</p><p class="verified-line">Utility territory data: EIA-861, 2024 reporting year.</p>';

    // HOMES / HEAR
    html += '<h3>HOMES and HEAR status</h3>';
    var shown = false;
    stateCodes.forEach(function (code) {
      var t = track[code];
      if (!t) return;
      shown = true;
      html += '<div class="table-scroll"><table><caption>' + esc(t.name) + ' HOMES and HEAR status</caption><thead><tr><th scope="col">Program</th><th scope="col">Status</th><th scope="col">Notes</th></tr></thead><tbody>';
      html += '<tr><th scope="row">HEAR</th><td>' + esc(t.hear_label) + '</td><td>' + esc(t.hear_note || '') + '</td></tr>';
      html += '<tr><th scope="row">HOMES</th><td>' + esc(t.homes_label) + '</td><td>' + esc(t.homes_note || '') + '</td></tr>';
      html += '</tbody></table></div>';
      if (t.state_energy_office_url) html += '<p>State energy office: <a href="' + esc(t.state_energy_office_url) + '" class="inline-link" target="_blank" rel="noopener">' + esc(t.state_energy_office) + '</a>.</p>';
    });
    if (!shown) html += '<p>The HOMES and HEAR tracker covers the 50 states and Washington, D.C.</p>';
    else html += '<p class="verified-line">Program details verified December 31, 2026.</p>';

    // AMI
    html += '<h3>Income lines (HUD FY2026) for a household of ' + esc(size) + '</h3>';
    var areaIds = (ami.zip && ami.zip[zip]) || [];
    if (!areaIds.length) {
      html += '<p>No HUD income area is mapped to this ZIP code.</p>';
    } else {
      html += '<div class="table-scroll"><table><caption>Area median income lines for ZIP code ' + esc(zip) + '</caption><thead><tr><th scope="col">Area</th><th scope="col">80% AMI</th><th scope="col">150% AMI</th>' + (income !== null ? '<th scope="col">Your tier</th>' : '') + '</tr></thead><tbody>';
      areaIds.forEach(function (id) {
        var a = ami.areas[id];
        if (!a) return;
        var mfi = a[3] * FACTORS[size - 1];
        var l80 = round50(mfi * 0.8), l150 = round50(mfi * 1.5);
        var tier = '';
        if (income !== null) tier = income < l80 ? 'Below 80% AMI' : (income <= l150 ? '80% to 150% AMI' : 'Above 150% AMI');
        html += '<tr><th scope="row">' + esc(a[2] || a[1]) + '</th><td>' + money(l80) + '</td><td>' + money(l150) + '</td>' + (income !== null ? '<td>' + tier + '</td>' : '') + '</tr>';
      });
      html += '</tbody></table></div>';
      if (areaIds.length > 1) html += '<p>This ZIP code covers more than one HUD income area. Use the area that contains your address.</p>';
      html += '<p class="tool-note">80% and 150% AMI are the HUD median family income adjusted for household size and rounded to the nearest $50, the same method as the <a href="/tools/ami-calculator" class="inline-link">AMI calculator</a>. This is a planning estimate, not an eligibility decision.</p>';
    }

    // Official links and recorded utility programs
    html += '<h3>Official links</h3><ul>';
    stateCodes.forEach(function (code) {
      var s = states[code];
      if (!s) return;
      html += '<li><a href="/states/' + s.slug + '/" class="inline-link">' + esc(s.name) + ' rebates page</a></li>';
    });
    html += '<li><a href="https://www.energystar.gov/rebate-finder" class="inline-link" target="_blank" rel="noopener">ENERGY STAR Rebate Finder</a></li>';
    html += '<li><a href="https://www.energy.gov/cmei/scep/home-energy-rebates-program" class="inline-link" target="_blank" rel="noopener">U.S. Department of Energy: Home Energy Rebates</a></li>';
    html += '<li><a href="/blog/homes-hear-program-tracker-2026" class="inline-link">50-state HOMES and HEAR tracker</a></li>';
    html += '<li><a href="/tools/zip-stacker" class="inline-link">ZIP Rebate Stacker</a></li>';
    html += '</ul>';

    stateCodes.forEach(function (code) {
      var s = states[code];
      if (!s || !s.utilities || !s.utilities.length) return;
      html += '<h3>Utility rebate programs recorded for ' + esc(s.name) + '</h3><ul>';
      s.utilities.forEach(function (u) {
        var p = (u.programs || [])[0];
        var link = p && p.url ? ' <a href="' + esc(p.url) + '" class="inline-link" target="_blank" rel="noopener">Official program page</a>' : '';
        html += '<li><strong>' + esc(u.name) + '</strong>' + (p ? ': ' + esc(p.name) : '') + '.' + link + '</li>';
      });
      html += '</ul>';
    });
    out.innerHTML = html;
  }

  function lookup() {
    var zip = (document.getElementById('zip-lookup-zip').value || '').trim();
    var size = parseInt(document.getElementById('zip-lookup-size').value, 10) || 4;
    var raw = (document.getElementById('zip-lookup-income').value || '').replace(/[^0-9.]/g, '');
    var income = raw === '' ? null : parseFloat(raw);
    if (!/^\d{5}$/.test(zip)) {
      out.innerHTML = '<p role="alert">Enter a 5-digit ZIP code.</p>';
      return;
    }
    out.innerHTML = '<p>Loading results for ' + esc(zip) + '&hellip;</p>';
    getJSON('/data/zip/index.json').then(function (idx) {
      var p3 = zip.slice(0, 3);
      var preP = idx.prefixes.indexOf(p3) >= 0 ? getJSON('/data/zip/' + p3 + '.json') : Promise.resolve(null);
      return Promise.all([
        Promise.resolve(idx),
        preP,
        getJSON('/data/homes-hear-50-state-tracker.json'),
        getJSON('/data/tools/ami-fy2026.json'),
        getJSON('/data/rebates-2027.json'),
        getJSON('/data/utility-pages.json').catch(function () { return { pages: [] }; })
      ]);
    }).then(function (r) {
      render(zip, size, income, { idx: r[0], pre: r[1], tracker: r[2], ami: r[3], reb: r[4], manifest: r[5] });
    }).catch(function () {
      out.innerHTML = '<p role="alert">The lookup data could not be loaded. Please try again, or use the <a href="/states/" class="inline-link">state pages</a>.</p>';
    });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); lookup(); });
  var q = new URLSearchParams(location.search).get('zip');
  if (q && /^\d{5}$/.test(q)) {
    document.getElementById('zip-lookup-zip').value = q;
    lookup();
  }
})();
