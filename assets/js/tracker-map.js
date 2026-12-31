/* HEAR/HOMES status map (Stream B). Recolors the inline SVG and refreshes it from the tracker data file. */
(function () {
  'use strict';
  var svg = document.querySelector('svg.us-map');
  if (!svg) return;
  var live = document.getElementById('map-live');
  var title = document.getElementById('map-title');
  var NAMES = { hear: 'HEAR', homes: 'HOMES' };

  function links() { return svg.querySelectorAll('a.map-state'); }

  function label(a, prog) {
    var name = a.getAttribute('aria-label') || '';
    return name;
  }

  function setProgram(prog) {
    svg.setAttribute('data-program', prog);
    if (title) title.textContent = 'Map of ' + NAMES[prog] + ' rebate status by state';
    if (live) live.textContent = 'Map colored by ' + NAMES[prog] + ' status.';
    var counts = {};
    var seen = {};
    links().forEach(function (a) {
      var c = a.getAttribute('data-code');
      if (seen[c]) return;
      seen[c] = true;
      var st = a.getAttribute('data-' + prog);
      counts[st] = (counts[st] || 0) + 1;
    });
    document.querySelectorAll('.legend-count').forEach(function (el) {
      var n = counts[el.getAttribute('data-status')] || 0;
      el.textContent = '(' + n + ')';
    });
  }

  document.querySelectorAll('input[name="map-program"]').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) setProgram(r.value); });
  });
  var checked = document.querySelector('input[name="map-program"]:checked');
  setProgram(checked ? checked.value : 'hear');

  // Refresh from the tracker data so the map follows the data file if it changes after this page was built.
  fetch('/data/homes-hear-50-state-tracker.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.states) return;
    var by = {};
    d.states.forEach(function (s) { by[s.code] = s; });
    links().forEach(function (a) {
      var s = by[a.getAttribute('data-code')];
      if (!s) return;
      a.setAttribute('data-hear', s.hear_status);
      a.setAttribute('data-homes', s.homes_status);
      var hn = s.hear_note ? ' (' + s.hear_note + ')' : '';
      var mn = s.homes_note ? ' (' + s.homes_note + ')' : '';
      if (!a.hasAttribute('aria-hidden')) {
        a.setAttribute('aria-label', s.name + ': HEAR ' + s.hear_label + hn + '; HOMES ' + s.homes_label + mn + '. Open the ' + s.name + ' rebate page.');
      }
    });
    var c = document.querySelector('input[name="map-program"]:checked');
    setProgram(c ? c.value : 'hear');
  }).catch(function () { /* built-in statuses stay */ });
})();
