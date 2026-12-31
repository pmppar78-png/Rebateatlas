/* Rebate Atlas tools, Spanish UI (Stream B). Same data and logic as tools.js.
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
    if (typeof n !== 'number' || !isFinite(n)) return 'no disponible';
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
      return ' <span class="tool-note">(El enlace del programa que tenemos registrado no abría el 31 de diciembre de 2026. Busque el nombre del programa en el sitio web de quien lo administra.)</span>';
    }
    return ' <a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label || 'Página oficial del programa') + '</a>';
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
    if (tier === 'below80') return 'Menos del 80% del ingreso medio del área. Donde el programa HEAR del estado esté abierto para su hogar, este nivel puede recibir hasta el 100% de los costos elegibles, dentro de los topes por equipo y del máximo de $14,000 por hogar.';
    if (tier === 'mid') return 'Entre el 80% y el 150% del ingreso medio del área. Donde el programa HEAR del estado esté abierto para su hogar, este nivel puede recibir hasta el 50% de los costos elegibles, dentro de los topes por equipo y del máximo de $14,000 por hogar.';
    return 'Más del 150% del ingreso medio del área. Los reembolsos HEAR son solo para hogares con ingresos iguales o inferiores al 150% del AMI. Los reembolsos HOMES para toda la vivienda están abiertos a todos los niveles de ingreso donde el estado ofrece HOMES, con montos mayores para hogares por debajo del 80% del AMI, y muchos reembolsos de las compañías de servicios públicos no tienen requisito de ingresos.';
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

  var STATUS_ES = {
    'Open Now': 'Abierto ahora',
    'Open Now (limited eligibility)': 'Abierto ahora (elegibilidad limitada)',
    'Launching 2027': 'Se lanza en 2027',
    'Waitlist / Funds Exhausted': 'Lista de espera / fondos agotados',
    'Not listed as launched': 'No figura como lanzado',
    'Not Participating': 'No participa'
  };
  function statusItem(label, st, kind) {
    var lab = STATUS_ES[st[kind + '_label']] || st[kind + '_label'] || '';
    var note = st[kind + '_note'] ? ' (' + st[kind + '_note'] + ')' : '';
    return '<li><strong>' + label + ':</strong> ' + esc(lab + note) + '</li>';
  }

  function programList(programs, dead) {
    return '<ul>' + programs.map(function (p) {
      return '<li><strong>' + esc(p.name) + ':</strong> ' + esc(p.amount || 'El monto varía') +
        (p.eligible_items ? '. Cubre: ' + esc(p.eligible_items) : '') + '.' + linkOrNote(p.url, dead, 'Página oficial del programa') + '</li>';
    }).join('') + '</ul>';
  }

  function partnerCTA(upgrades) {
    var solar = upgrades && upgrades.length && upgrades.every(function (u) { return u === 'solar'; });
    var html = '<div class="tool-cta"><p><strong>¿Va a pedir presupuestos?</strong> Compare presupuestos por escrito antes de firmar y confirme primero la aprobación previa del reembolso.</p><p>';
    if (upgrades && upgrades.indexOf('solar') !== -1) {
      html += '<a href="https://www.energysage.com/" target="_blank" rel="noopener noreferrer">Compare presupuestos de energía solar y baterías en EnergySage</a> ';
    }
    if (!solar) {
      html += '<a href="https://modernize.com" target="_blank" rel="noopener noreferrer">Busque contratistas locales en Modernize</a> ';
      if (upgrades && upgrades.indexOf('smart thermostat') !== -1) {
        html += '<a href="https://www.ecobee.com/" target="_blank" rel="noopener noreferrer">Ver termostatos Ecobee</a> ';
      }
    }
    html += '</p>';
    if (html.indexOf('tool-partner') !== -1) {
      html += '<p class="tool-note">Los enlaces de afiliados pueden generarle una comisión a Rebate Atlas. No cambian la información sobre reembolsos que aparece arriba. <a href="/affiliate-disclosure">Divulgación de afiliados</a>.</p>';
    }
    html += '</div>';
    return html;
  }

  function homeTypeNote(home) {
    if (home === 'rental') return '<p><strong>Inquilinos:</strong> HEAR permite reembolsos tanto para inquilinos como para propietarios, pero el programa estatal decide quién presenta la solicitud, y los trabajos de climatización en una vivienda alquilada suelen necesitar el permiso por escrito del arrendador. Consulte la <a href="/guides/renter-vs-homeowner-rebates">guía de reembolsos para inquilinos y propietarios</a> (en inglés).</p>';
    if (home === 'manufactured') return '<p><strong>Casas prefabricadas o móviles:</strong> algunos programas estatales tienen ofertas aparte para casas prefabricadas, y los requisitos de los equipos pueden ser distintos. Consulte la <a href="/guides/manufactured-home-rebates">guía de reembolsos para casas prefabricadas</a> (en inglés) y pregunte al programa.</p>';
    if (home === 'multi_unit') return '<p><strong>Condominios y edificios de varias unidades:</strong> los reembolsos por equipos compartidos o por la envolvente del edificio pueden tramitarse a través del propietario o de la asociación, y algunos estados empezaron su programa HOMES con edificios multifamiliares. Pregunte al programa qué solicitantes acepta.</p>';
    return '';
  }

  function renderStack(zip, opts, target) {
    opts = opts || {};
    target.hidden = false;
    if (!/^\d{5}$/.test(zip)) {
      target.innerHTML = '<p role="alert">Escriba un código postal (ZIP) válido de 5 dígitos.</p>';
      return;
    }
    target.innerHTML = '<p>Buscando el código postal ' + esc(zip) + '&hellip;</p>';
    Promise.all([loadJSON('/data/rebates-2027.json'), loadDead(), loadJSON('/data/tools/ami-fy2026.json').catch(function () { return null; })]).then(function (res) {
      var data = res[0], dead = res[1], ami = res[2];
      if (ami && !ami.zip[zip]) {
        target.innerHTML = '<p role="alert">Código postal no encontrado: ' + esc(zip) + ' no es un código postal de nuestra lista. Revise los cinco dígitos o <a href="/states/">vea todos los estados</a> (en inglés).</p>';
        return;
      }
      var code = data.zip3_to_state[zip.slice(0, 3)];
      if (!code && ami && ami.zip[zip] && ami.areas[ami.zip[zip][0]]) code = ami.areas[ami.zip[zip][0]][0];
      var st = code ? stateByCode(data, code) : null;
      if (!st) {
        target.innerHTML = '<p role="alert">No pudimos identificar el estado del código postal ' + esc(zip) + ' Revise los cinco dígitos o <a href="/states/">vea todos los estados</a> (en inglés).</p>';
        return;
      }
      var upgrades = opts.upgrades || [];
      var html = '<h2>Reembolsos disponibles para el código postal ' + esc(zip) + ' (' + esc(st.name) + ')</h2>';
      html += '<p>Estado de HOMES y HEAR verificado el 31 de diciembre de 2026 con el <a href="https://www.naseo.org/topics/home-energy-rebates" target="_blank" rel="noopener">registro de reembolsos de energía para el hogar de NASEO</a>. <a href="/states/' + esc(st.slug) + '/">Abrir la página completa de reembolsos de ' + esc(st.name) + ' (en inglés)</a>.</p>';
      html += '<ul>' + statusItem('Reembolsos HOMES para toda la vivienda', st, 'homes') + statusItem('Reembolsos HEAR de electrificación', st, 'hear') + '</ul>';
      html += homeTypeNote(opts.home);
      html += '<p><strong>Créditos fiscales federales:</strong> el IRS indica que el crédito 25C solo se aplica a equipos puestos en servicio hasta el 31 de diciembre de 2025, y que el crédito 25D "no está disponible para ninguna propiedad puesta en servicio después del 31 de diciembre de 2025" (<a href="https://www.irs.gov/credits-deductions/energy-efficient-home-improvement-credit" target="_blank" rel="noopener">IRS 25C</a>, <a href="https://www.irs.gov/credits-deductions/residential-clean-energy-credit" target="_blank" rel="noopener">IRS 25D</a>). Ninguno de los dos cuenta para trabajos nuevos en 2027.</p>';

      // Income lines from HUD FY2026 by ZIP
      if (ami && ami.zip[zip]) {
        var ids = ami.zip[zip];
        var size = opts.size || 4;
        html += '<h3>Límites de ingreso para este código postal (HUD, año fiscal 2026)</h3><div class="table-scroll"><table><caption>Límites de ingreso medio del área para un hogar de ' + esc(size) + '</caption><thead><tr><th scope="col">Área</th><th scope="col">80% del AMI</th><th scope="col">150% del AMI</th></tr></thead><tbody>';
        ids.forEach(function (id) {
          var a = ami.areas[id];
          var L = amiLines(a, size);
          html += '<tr><th scope="row">' + esc(a[1]) + ', ' + esc(a[0]) + '</th><td>' + money(L.ami80) + '</td><td>' + money(L.ami150) + '</td></tr>';
        });
        html += '</tbody></table></div>';
        if (ids.length > 1) html += '<p class="tool-note">Este código postal abarca más de un área de límites de ingreso. Use el área donde está su vivienda.</p>';
        if (opts.income !== null && opts.income !== undefined && isFinite(opts.income)) {
          var L0 = amiLines(ami.areas[ids[0]], size);
          html += '<p><strong>Su nivel de ingresos' + (ids.length > 1 ? ' (según ' + esc(ami.areas[ids[0]][1]) + ')' : '') + ':</strong> ' + esc(tierText(tierFor(opts.income, L0))) + '</p>';
        }
        html += '<p class="tool-note">Source: <a href="https://www.huduser.gov/portal/datasets/il.html" target="_blank" rel="noopener">límites de ingreso de HUD del año fiscal 2026</a>. Consulte sus cifras exactas en la <a href="/es/tools/ami-calculator">calculadora de ingresos AMI</a>.</p>';
      } else if (ami) {
        html += '<p>No pudimos asociar automáticamente este código postal con un área de límites de ingreso de HUD. Use la <a href="/es/tools/ami-calculator">calculadora de ingresos AMI</a> y elija su condado.</p>';
      }

      if (st.state_programs && st.state_programs.length) {
        var sp = st.state_programs.filter(function (p) { return matchesUpgrade(p, upgrades); });
        html += '<h3>Programas estatales registrados para ' + esc(st.name) + '</h3>';
        if (sp.length) html += programList(sp, dead);
        else html += '<p>Ninguno de los programas estatales registrados menciona las mejoras que eligió. <a href="/states/' + esc(st.slug) + '/">Ver todos los programas de ' + esc(st.name) + ' (en inglés)</a>.</p>';
      }

      html += '<h3>Programas de compañías de servicios públicos registrados para ' + esc(st.name) + '</h3>';
      html += '<p>Las zonas de servicio de las compañías no siguen los límites de los códigos postales, así que elija su compañía según su factura. Los montos son los registrados en los datos estatales de Rebate Atlas; confirme el monto actual en la página de la compañía antes de solicitar.</p>';
      var utils = st.utilities || [];
      if (opts.utility) utils = utils.filter(function (u) { return u.name === opts.utility; });
      var shown = 0;
      utils.forEach(function (u) {
        var progs = (u.programs || []).filter(function (p) { return matchesUpgrade(p, upgrades); });
        if (!progs.length) return;
        shown++;
        html += '<h4>' + esc(u.name) + '</h4>' + programList(progs, dead);
      });
      if (!shown) html += '<p>Ningún programa registrado de compañías de servicios públicos coincide con esas mejoras' + (opts.utility ? ' para ' + esc(opts.utility) : '') + '. <a href="/states/' + esc(st.slug) + '/">Ver la lista completa de compañías de ' + esc(st.name) + ' (en inglés)</a>.</p>';

      html += '<h3>Reglas para combinar reembolsos que conviene revisar</h3><ul>'
        + '<li>Pida la aprobación previa por escrito antes de comprar o instalar equipos cuando el programa lo exija. Los programas HEAR y HOMES generalmente la exigen.</li>'
        + '<li>Un reembolso que paga parte de una factura suele reducir el costo sobre el que otro programa calculará su pago. Pregunte a cada programa cómo trata los demás reembolsos.</li>'
        + '<li>Máximos de HEAR por hogar: bomba de calor $8,000, calentador de agua con bomba de calor $1,750, aislamiento y sellado de aire $1,600, panel eléctrico $4,000, cableado $2,500, y $14,000 en total (<a href="https://www.energystar.gov/partner-resources/state-and-tribal-rebate-programs/hear-program" target="_blank" rel="noopener">página del programa HEAR de ENERGY STAR</a>).</li>'
        + '</ul>';
      html += partnerCTA(upgrades);
      html += '<p><a href="/es/tools/contractor-checklist">Revise el presupuesto del contratista antes de firmar</a> &middot; <a href="/es/tools/payback-simulator?zip=' + esc(zip) + '">Calcule el plazo de recuperación</a> &middot; <a href="/chat?zip=' + esc(zip) + '">Pregúntele a Rebate AI sobre este código postal</a></p>';
      target.innerHTML = html;
    }).catch(function () {
      target.innerHTML = '<p role="alert">No se pudieron cargar los datos de reembolsos. <a href="/states/">Vea los estados</a> (en inglés).</p>';
    });
  }

  function fillUtilityChoices(zip) {
    var sel = $('stacker-utility');
    if (!sel) return;
    loadJSON('/data/rebates-2027.json').then(function (data) {
      var code = data.zip3_to_state[zip.slice(0, 3)];
      var st = code ? stateByCode(data, code) : null;
      sel.innerHTML = '<option value="">Todas las compañías registradas en mi estado</option>';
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
        box.innerHTML = '<p role="alert">Escriba un código postal (ZIP) válido de 5 dígitos.</p>';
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
        note.textContent = 'Código postal no encontrado: ' + zip + ' no está en la lista de códigos postales de HUD (algunos códigos de apartados postales no lo están). Elija su estado y condado abajo, o revise el código postal.';
        areaEl.innerHTML = '<option value="">Elija un condado o área</option>';
        $('ami-results').innerHTML = '';
        zipNotFound = zip;
        return;
      }
      zipNotFound = '';
      var a = amiData.areas[ids[0]];
      stateEl.value = a[0];
      fillAreas(a[0], ids[0]);
      if (ids.length > 1) {
        note.textContent = 'Este código postal abarca ' + ids.length + ' áreas de límites de ingreso: ' + ids.map(function (id) { return amiData.areas[id][1]; }).join('; ') + '. Se seleccionó la primera; cambie el área si su vivienda está en otra.';
      } else {
        note.textContent = 'Corresponde a ' + a[1] + ', ' + a[0] + ' (' + a[2] + ').';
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
          out.innerHTML = '<p role="alert">Código postal no encontrado: ' + esc(typedZip) + ' no está en la lista de códigos postales de HUD. Revise el código postal, o bórrelo y elija su estado y condado.</p>';
          return;
        }
        if (typedZip && !/^\d{5}$/.test(typedZip)) {
          out.innerHTML = '<p role="alert">Código postal no encontrado: escriba un código postal de 5 dígitos, o borre ese campo y elija su estado y condado.</p>';
          return;
        }
        if (income === null || income < 0 || !isFinite(id) || !amiData.areas[id]) {
          out.innerHTML = '<p role="alert">Elija un área y escriba el ingreso anual de su hogar.</p>';
          return;
        }
        var a = amiData.areas[id];
        var L = amiLines(a, size);
        var tier = tierFor(income, L);
        var fpl = fplFor(a[0], size);
        var wap = fpl * 2;
        var zip = zipEl.value.trim();
        var html = '<h2>Resultado para ' + esc(a[1]) + ', ' + esc(a[0]) + '</h2>';
        html += '<div class="table-scroll"><table><caption>Límites de ingreso de HUD del año fiscal 2026 para un hogar de ' + esc(size) + ' en ' + esc(a[2]) + '</caption>'
          + '<thead><tr><th scope="col">Límite</th><th scope="col">Ingreso anual del hogar</th></tr></thead><tbody>'
          + '<tr><th scope="row">Ingreso medio del área (100% del AMI)</th><td>' + money(L.mfi) + '</td></tr>'
          + '<tr><th scope="row">80% del AMI (HEAR: hasta el 100% de los costos)</th><td>' + money(L.ami80) + '</td></tr>'
          + '<tr><th scope="row">150% del AMI (HEAR: hasta el 50% de los costos)</th><td>' + money(L.ami150) + '</td></tr>'
          + '<tr><th scope="row">Límite de bajos ingresos (80%) publicado por HUD</th><td>' + money(L.hud80) + '</td></tr>'
          + '<tr><th scope="row">Su ingreso</th><td>' + money(income) + '</td></tr>'
          + '</tbody></table></div>';
        html += '<p><strong>Nivel de ingresos para HEAR:</strong> ' + esc(tierText(tier)) + '</p>';
        html += '<p><strong>HOMES:</strong> Los reembolsos HOMES para toda la vivienda están disponibles para todos los niveles de ingreso donde el estado ofrece el programa. El DOE señala que los estados pueden aumentar los reembolsos HOMES para hogares con ingresos inferiores al 80% del ingreso medio del área (<a href="https://www.energy.gov/scep/home-energy-rebates-program" target="_blank" rel="noopener">Reembolsos de energía para el hogar del DOE</a>).' + (income < L.ami80 ? ' Su ingreso está por debajo del 80% del AMI, así que pregunte si le corresponde el monto mayor de HOMES para bajos ingresos.' : '') + '</p>';
        html += '<p><strong>Programa de Asistencia para la Climatización (WAP):</strong> el DOE indica que, según sus pautas, se consideran elegibles los hogares con ingresos iguales o inferiores al 200% de las guías federales de pobreza, o que reciben Seguridad de Ingreso Suplementario (SSI) (<a href="https://www.energy.gov/scep/wap/how-apply-weatherization-assistance" target="_blank" rel="noopener">WAP del DOE</a>). Para un hogar de ' + esc(size) + ' personas, el 200% de la guía de 2026 es ' + money(wap) + ' (guía de ' + money(fpl) + ', <a href="https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm" target="_blank" rel="noopener">HHS, 15 de enero de 2026</a>). ';
        html += income <= wap ? 'Su ingreso es igual o inferior a ese límite.' : 'Su ingreso supera ese límite, a menos que alguien del hogar reciba SSI.';
        html += ' Los estados también pueden usar las reglas de ingreso de LIHEAP, así que confírmelo con la oficina de climatización de su estado.</p>';
        if (L.hud80 !== L.ami80) {
          html += '<p class="tool-note">El límite de bajos ingresos del 80% publicado por HUD (' + money(L.hud80) + ') es distinto del 80% del AMI en este caso porque HUD ajusta algunos límites por costos altos de vivienda, medianas estatales o mínimos. Cada programa de reembolsos decide qué cifra usa, así que confírmelo con el programa.</p>';
        }
        html += '<p class="tool-note">Source: <a href="https://www.huduser.gov/portal/datasets/il/il26/Section8-FY26.xlsx" target="_blank" rel="noopener">archivo de límites de ingreso de HUD del año fiscal 2026</a>, vigente desde el 1 de mayo de 2026. El 80% y el 150% del AMI se calculan a partir del ingreso medio familiar del área, ajustado según el tamaño del hogar con los factores de HUD (70%, 80%, 90%, 100% y 8 puntos porcentuales más por cada persona por encima de 4), redondeado a los $50 más cercanos. Es una estimación para planificar, no una decisión de elegibilidad.</p>';
        if (/^\d{5}$/.test(zip)) html += '<p><a href="/es/tools/zip-stacker?zip=' + esc(zip) + '">Ver reembolsos para el código postal ' + esc(zip) + '</a></p>';
        out.innerHTML = html;
      });
    }).catch(function () {
      $('ami-results').innerHTML = '<p role="alert">No se pudieron cargar los datos de límites de ingreso. Busque su condado en los <a href="https://www.huduser.gov/portal/datasets/il.html" target="_blank" rel="noopener">límites de ingreso de HUD</a>.</p>';
    });
  }

  var STATE_NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Distrito de Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Luisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'Nuevo México', NY: 'Nueva York', NC: 'Carolina del Norte', ND: 'Dakota del Norte', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pensilvania', RI: 'Rhode Island', SC: 'Carolina del Sur', SD: 'Dakota del Sur', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'Virginia Occidental', WI: 'Wisconsin', WY: 'Wyoming' };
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
      return fuel === 'gas' ? 'por Mcf (mil pies cúbicos)' : 'por galón';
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
        usageLabel.textContent = up === 'hpwh' ? 'No se usa para calentadores de agua; escriba en su lugar el costo anual de calentar el agua' : 'Consumo anual de combustible para calefacción (opcional, Mcf, galones o kWh)';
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
      $('payback-results').innerHTML = '<p role="alert">No se pudieron cargar los datos de precios. Escriba su propia tarifa eléctrica y el precio del combustible.</p>';
    });

    function applyZip() {
      var zip = zipEl.value.trim();
      var note = $('payback-zip-note');
      if (!reb || !/^\d{5}$/.test(zip)) { note.textContent = ''; return; }
      var code = reb.zip3_to_state[zip.slice(0, 3)];
      if (code && STATE_NAMES[code]) {
        stateEl.value = code;
        note.textContent = 'El código postal ' + zip + ' está en ' + STATE_NAMES[code] + '.';
        refreshPrices();
      } else {
        note.textContent = 'No pudimos identificar el estado de ese código postal. Elija su estado.';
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
      if (cost === null || cost < 0) { out.innerHTML = '<p role="alert">Escriba el presupuesto inicial.</p>'; return; }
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
        basis = manual !== null ? 'el ahorro anual que usted escribió' : 'ningún ahorro directo en la factura, porque el cambio de panel es un equipo habilitador. Escriba una cifra solo si su contratista le dio una';
        panelNoSavings = manual === null;
      } else if (manual !== null && up !== 'solar' && up !== 'ev' && $('row-manual-any') === null && false) {
        savings = manual;
      } else if (up === 'solar') {
        var kw = num($('payback-kw'));
        var prod = num($('payback-production'));
        if (prod === null && kw !== null) { prod = kw * 1400; }
        if (prod === null) { prod = 7 * 1400; warn = 'No se indicó el tamaño del sistema, así que se supuso un sistema de 7 kW. '; }
        var selfUse = num($('payback-selfuse'));
        if (selfUse === null) selfUse = 100;
        selfUse = Math.max(0, Math.min(100, selfUse)) / 100;
        savings = prod * selfUse * kwhPrice;
        basis = warn + Math.round(prod).toLocaleString('en-US') + ' kWh de producción anual, ' + Math.round(selfUse * 100) + '% valorado a ' + rate.toFixed(2) + ' centavos por kWh. Si no escribe la estimación de su instalador, la producción se calcula en 1,400 kWh por kW al año. Las reglas de crédito por excedentes varían según el estado, así que use la producción de su instalador y la tarifa de excedentes de su compañía para obtener una cifra firme';
      } else if (up === 'ev') {
        var miles = num($('payback-miles')); if (miles === null) miles = 12000;
        var mpg = num($('payback-mpg')); if (mpg === null || mpg <= 0) mpg = 25;
        var gasPrice = num($('payback-gasprice'));
        var miPerKwh = num($('payback-mikwh')); if (miPerKwh === null || miPerKwh <= 0) miPerKwh = 3;
        if (gasPrice === null) {
          savings = null;
          basis = '';
          out.innerHTML = '<p role="alert">Escriba el precio de la gasolina que paga, en dólares por galón, para comparar los costos de combustible.</p>';
          return;
        }
        var gasCost = miles / mpg * gasPrice;
        var evCost = miles / miPerKwh * kwhPrice;
        savings = gasCost - evCost;
        basis = Math.round(miles).toLocaleString('en-US') + ' millas al año: gasolina ' + money(gasCost) + ' frente a carga en casa ' + money(evCost) + '. El cargador en sí no ahorra dinero; el ahorro viene de conducir con electricidad en lugar de gasolina. Los valores predeterminados son 25 mpg y 3 millas por kWh';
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
          basis = (usedDefault ? 'un consumo anual predeterminado para calentar agua (unos 3,000 kWh para un tanque eléctrico, o unos 20 MMBtu de calor útil para un tanque de combustible), porque no se indicó el costo anual. ' : 'el costo anual de calentar agua que usted escribió. ')
            + 'Costo actual de calentar agua ' + money(oldCost) + ', costo estimado con calentador de agua con bomba de calor ' + money(newCost) + ', con UEF 0.92 para un tanque eléctrico de resistencia, 80% de eficiencia para tanques de combustible y UEF 3.3 para el calentador con bomba de calor';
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
            basis = (usedDefault ? 'un valor predeterminado de 50 MMBtu de calor útil al año, porque no se indicó consumo ni factura. ' : '') + Math.round(pct * 100) + '% de un costo anual actual de calefacción de ' + money(oldCost);
          } else {
            var delivered;
            if (fuel === 'electric') delivered = oldCost / kwhPrice * BTU.kwh / 1000000;
            else delivered = oldCost / fp * BTU[fuel] / 1000000 * OLD_EFF[fuel];
            var hpKwh = delivered * 1000000 / (HP_COP * BTU.kwh);
            var hpCost = hpKwh * kwhPrice;
            savings = oldCost - hpCost;
            basis = (usedDefault ? 'un valor predeterminado de 50 MMBtu de calor útil al año, porque no se indicó consumo ni factura. ' : '')
              + 'Costo anual actual de calefacción ' + money(oldCost) + ', costo estimado de calefacción con bomba de calor ' + money(hpCost) + ' con un COP estacional de ' + HP_COP + '. Se supone que el equipo actual tiene una eficiencia del 80% si es de gas, petróleo o propano, o que es eléctrico de resistencia';
          }
        }
      }

      if (savings !== null && !isFinite(savings)) savings = null;
      var payback = savings !== null && savings > 0 ? net / savings : null;
      var ten = savings !== null ? savings * 10 - net : null;
      var html = '<h2>Resultado de recuperación para ' + esc(STATE_NAMES[st] || st) + '</h2><div class="table-scroll"><table><tbody>'
        + '<tr><th scope="row">Presupuesto inicial</th><td>' + money(cost) + '</td></tr>'
        + '<tr><th scope="row">Reembolsos esperados</th><td>' + money(rebates) + '</td></tr>'
        + '<tr><th scope="row">Costo neto de su bolsillo</th><td>' + money(net) + '</td></tr>'
        + '<tr><th scope="row">Ahorro anual estimado</th><td>' + (savings === null ? 'no disponible' : money(savings)) + '</td></tr>'
        + '<tr><th scope="row">Plazo de recuperación simple</th><td>' + (payback === null ? 'No aplica' : (Math.round(payback * 10) / 10).toLocaleString('en-US') + ' años') + '</td></tr>'
        + '<tr><th scope="row">Ahorro neto en 10 años</th><td>' + (ten === null ? 'no disponible' : money(ten)) + '</td></tr>'
        + '</tbody></table></div>';
      if (rebates > cost) html += '<p>Los reembolsos que escribió superan el presupuesto, así que el costo neto se muestra como $0.</p>';
      if (savings !== null && savings <= 0 && !panelNoSavings) html += '<p>Con estos precios, la mejora no reduce el costo anual de energía, así que no hay recuperación solo por ahorro en la factura. Aun así, pueden importar la comodidad, la antigüedad del equipo u otros beneficios.</p>';
      if (basis) html += '<p>El ahorro anual se calcula con ' + esc(basis) + '.</p>';
      html += '<p class="tool-note">Precio de la electricidad: ' + (rate !== null ? rate.toFixed(2) : '') + ' centavos por kWh. Los promedios estatales provienen de <a href="https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a" target="_blank" rel="noopener">EIA Electric Power Monthly, tabla 5.6.A (octubre de 2026)</a>; los precios del gas, de <a href="https://www.eia.gov/dnav/ng/ng_pri_sum_a_EPG0_PRS_DMcf_a.htm" target="_blank" rel="noopener">los precios residenciales anuales del gas de EIA de 2025</a>; el petróleo y el propano, de <a href="https://www.eia.gov/petroleum/heatingoilpropane/" target="_blank" rel="noopener">la actualización de precios de petróleo para calefacción y propano de EIA del 28 de diciembre de 2026</a>. Los créditos federales 25C y 25D terminaron para equipos puestos en servicio después del 31 de diciembre de 2025, así que no se restan.</p>';
      var zip = zipEl.value.trim();
      html += '<p><a href="/es/tools/zip-stacker' + (/^\d{5}$/.test(zip) ? '?zip=' + esc(zip) : '') + '">Busque reembolsos para escribir arriba</a> &middot; <a href="/es/tools/contractor-checklist">Revise el presupuesto</a></p>';
      if (net > 0) html += '<p class="tool-note">Si piensa financiar los ' + money(net) + ' restantes, compare ofertas de más de un prestamista, por ejemplo <a href="https://www.lendingtree.com/" target="_blank" rel="noopener noreferrer">LendingTree</a>.</p>';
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
      var head = '<h2>' + done + ' de ' + boxes.length + ' verificaciones confirmadas</h2>';
      if (!missing.length) out.innerHTML = head + '<p>Todos los puntos están marcados. Guarde juntos las aprobaciones por escrito, la factura detallada y los números de modelo por si el programa de reembolsos los pide.</p>';
      else out.innerHTML = head + '<p>Resuelva estos puntos antes de firmar:</p><ul>' + missing.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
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
