/* Shared provider selection and CTA rendering for chat, tools, pages and the chat function. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RebateAtlasCTA = api;
  if (typeof document !== 'undefined') api.init(document);
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var allowed = {
    modernize: ['Modernize', 'modernize.com'],
    angi: ['Angi', 'angi.com'],
    thumbtack: ['Thumbtack', 'thumbtack.com'],
    networx: ['Networx/CraftJack', 'networx.com'],
    energysage: ['EnergySage', 'energysage.com'],
    sunrun: ['Sunrun', 'sunrun.com'],
    palmetto: ['Palmetto', 'palmetto.com'],
    solarreviews: ['SolarReviews', 'solarreviews.com'],
    ecobee: ['Ecobee', 'ecobee.com'],
    senville: ['Senville', 'senville.com'],
    emporia: ['Emporia', 'emporiaenergy.com'],
    sense: ['Sense', 'sense.com'],
    span: ['SPAN', 'span.io'],
    chargepoint: ['ChargePoint', 'chargepoint.com'],
    wallbox: ['Wallbox', 'wallbox.com'],
    homedepot: ['Home Depot', 'homedepot.com'],
    lowes: ["Lowe's", 'lowes.com'],
    lendingtree: ['LendingTree', 'lendingtree.com'],
    goodleap: ['GoodLeap', 'goodleap.com'],
    turbotax: ['TurboTax', 'intuit.com'],
    hrblock: ['H&R Block', 'hrblock.com']
  };

  function list(config) {
    if (Array.isArray(config)) return config;
    return config && Array.isArray(config.partners) ? config.partners : [];
  }
  function safeUrl(value) {
    if (typeof value !== 'string' || !value) return null;
    try {
      var u = new URL(value);
      var decoded = decodeURIComponent(value);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
      if (/mosaic|sun[\s_-]*power|gumroad|weedmaps|leafly|dutchie/i.test(decoded)) return null;
      return u;
    } catch (e) { return null; }
  }
  function arr(value) {
    if (Array.isArray(value)) return value.map(normalizeTech).filter(Boolean);
    if (typeof value === 'string' && value) return value.split(',').map(normalizeTech).filter(Boolean);
    return [];
  }
  function normalizeTech(value) {
    var s = String(value || '').trim().toLowerCase().replace(/_/g, '-');
    var aliases = {
      'heat pump':'heat-pump','heatpump':'heat-pump','heat pumps':'heat-pump',
      'heat pump water heater':'water-heater','hpwh':'water-heater','water heater':'water-heater',
      'smart thermostat':'thermostat','smart-thermostat':'thermostat',
      'ev charger':'ev-charger','ev':'ev-charger','panel':'electrical',
      'weatherization':'insulation','batteries':'battery','windows-doors':'windows',
      'energy monitor':'energy-monitor'
    };
    return aliases[s] || s;
  }
  function detect(text) {
    var s = String(text || '').toLowerCase().replace(/[-_/]+/g, ' ');
    var technologies = [];
    function add(t, pattern) { if (pattern.test(s) && technologies.indexOf(t) < 0) technologies.push(t); }
    add('water-heater', /\b(water heaters?|water heating|hpwh|tankless)\b/);
    add('heat-pump', /\b(heat pumps?|heatpump|mini splits?|heatpump)\b/);
    add('hvac', /\b(hvac|furnaces?|air condition(?:er|ers|ing)?|heating system)\b/);
    add('insulation', /\b(insulation|insulate|weatheriz\w*|air sealing|attic)\b/);
    add('solar', /\b(solar|photovoltaics?|pv)\b/);
    add('battery', /\b(batter(?:y|ies)|energy storage)\b/);
    add('thermostat', /\b(thermostats?|ecobee|nest)\b/);
    add('ev-charger', /\b(ev|electric vehicles?|chargers?|charging station)\b/);
    add('electrical', /\b(electrical|electric panel|breaker|panel upgrade|smart panel|200a)\b/);
    add('energy-monitor', /\b(energy monitors?|monitor(?:ing)? (?:my |your )?energy|electricity usage|energy usage)\b/);
    add('windows', /\b(windows?|doors?)\b/);
    add('roofing', /\broof(?:ing|s)?\b/);
    add('appliances', /\bappliances?\b/);
    var need = 'quotes';
    if (/\b(form 5695|5695|file (?:my |your |a )?(?:taxes|tax)|tax filing|filing|file taxes|amended return|tax return)\b/.test(s)) need = 'taxes';
    else if (/\b(leases?|leasing|ppas?|power purchase|third party owned|tpo)\b/.test(s)) need = 'lease';
    else if (/\b(financ\w*|loans?|heloc|borrow|payment plans?)\b/.test(s)) need = 'financing';
    else if (/\b(energy monitors?|monitor(?:ing)? (?:my |your )?energy|electricity usage|energy usage)\b/.test(s)) need = 'monitor';
    else if (/\b(diy|do it yourself|buy|buying|purchase|shop|shopping|products?)\b/.test(s)) need = 'buy';
    else if (/\b(compare|comparison|reviews?|best)\b/.test(s) && /\b(installers?|companies|company|products?|brands?)\b/.test(s)) need = 'compare';
    else if (technologies.length && technologies.every(function (t) { return t === 'thermostat' || t === 'energy-monitor'; })) need = 'buy';
    return { technologies: technologies, needs: [need] };
  }

  function link(p, ctx) {
    if (!p || typeof p !== 'object' || !Object.prototype.hasOwnProperty.call(allowed, p.id)) return null;
    var identity = allowed[p.id];
    if (p.name !== identity[0] || p.enabled === false) return null;
    var description = JSON.stringify([p.id, p.name, p.cta, p.official_url, p.tracking_url]);
    if (/mosaic|sun[\s_-]*power|gumroad/i.test(description)) return null;
    var official = safeUrl(p.official_url);
    if (!official || official.search || official.hash) return null;
    if (official.hostname !== identity[1] && !official.hostname.endsWith('.' + identity[1])) return null;
    ctx = ctx || {};
    var technologies = arr(ctx.technologies);
    var needs = arr(ctx.needs || ['quotes']);
    var contextText = String(ctx.text || '') + ' ' + technologies.join(' ');
    if (p.id === 'energysage') {
      if (/heat[\s-]*pumps?|heatpump|hpwh|hvac|mini[\s-]*splits?/i.test(contextText)) return null;
      if (!technologies.some(function (t) { return t === 'solar' || t === 'battery'; })) return null;
      if (!Array.isArray(p.technologies) || p.technologies.some(function (t) { return t !== 'solar' && t !== 'battery'; })) return null;
    }
    var state = String(ctx.state || '').toUpperCase();
    if (p.states !== 'all') {
      if (!Array.isArray(p.states) || !state || p.states.map(function (s) { return String(s).toUpperCase(); }).indexOf(state) < 0) return null;
    }
    var pt = arr(p.technologies);
    var pn = arr(p.needs);
    if (!needs.some(function (n) { return pn.indexOf(n) >= 0; })) return null;
    if (technologies.length) {
      if (!technologies.some(function (t) { return pt.indexOf(t) >= 0; })) return null;
    } else if (ctx.requireTechnology !== false) {
      return null;
    }
    var affiliate = p.approved === true && !!safeUrl(p.tracking_url);
    var url = affiliate ? safeUrl(p.tracking_url).href : official.href;
    var text = typeof p.cta === 'string' && p.cta.trim() ? p.cta.trim() : 'Visit ' + p.name;
    if (!affiliate && /\b(partner\w*|affiliat\w*|sponsor\w*)\b/i.test(text)) return null;
    return {
      id: p.id, name: p.name, url: url, text: text,
      affiliate: affiliate,
      label: affiliate ? 'Affiliate link' : '',
      rel: affiliate ? 'sponsored nofollow' : 'nofollow noopener'
    };
  }

  function select(config, ctx) {
    ctx = ctx || {};
    var technologies = arr(ctx.technologies);
    var needs = arr(ctx.needs || ['quotes']);
    var preferences = [];
    var pref = ctx.prefer || [];
    if (needs.indexOf('taxes') >= 0) preferences = ['turbotax','hrblock'];
    else if (needs.indexOf('financing') >= 0) preferences = ['goodleap','lendingtree'];
    else if (needs.indexOf('lease') >= 0) preferences = ['sunrun','palmetto'];
    else if (technologies.indexOf('solar') >= 0 || technologies.indexOf('battery') >= 0) {
      preferences = needs.indexOf('compare') >= 0 ? ['solarreviews','energysage'] : ['energysage','solarreviews','sunrun','palmetto'];
    } else if (technologies.indexOf('heat-pump') >= 0) preferences = ['senville','modernize','angi'];
    else if (technologies.indexOf('thermostat') >= 0) preferences = ['ecobee','thumbtack'];
    else if (technologies.indexOf('ev-charger') >= 0) preferences = ['chargepoint','wallbox','thumbtack','emporia'];
    else if (technologies.indexOf('electrical') >= 0) preferences = ['span','thumbtack','angi'];
    else if (technologies.indexOf('energy-monitor') >= 0) preferences = ['emporia','sense'];
    else if (technologies.indexOf('windows') >= 0) preferences = ['networx','modernize','homedepot'];
    else if (technologies.indexOf('water-heater') >= 0) preferences = ['angi','homedepot','lowes'];
    else if (technologies.indexOf('insulation') >= 0) preferences = ['homedepot','lowes','modernize','angi','networx'];
    if (!technologies.some(function (t) { return t === 'solar' || t === 'battery'; }) &&
        needs.indexOf('quotes') >= 0 && technologies.indexOf('heat-pump') >= 0) {
      preferences = ['modernize','angi','senville'];
    }
    if (needs.indexOf('quotes') >= 0 && (technologies.indexOf('insulation') >= 0 || technologies.indexOf('ev-charger') >= 0)) {
      preferences = technologies.indexOf('ev-charger') >= 0 ? ['thumbtack','chargepoint','wallbox'] : ['modernize','angi','networx','homedepot','lowes'];
    }
    preferences = arr(pref).concat(preferences);
    var results = [];
    var seen = {};
    list(config).forEach(function (p, i) {
      var l = link(p, ctx);
      if (!l || seen[p.id]) return;
      seen[p.id] = true;
      var rank = preferences.indexOf(p.id);
      results.push({ item: l, score: rank < 0 ? 100 + i : rank });
    });
    results.sort(function (a, b) { return a.score - b.score; });
    var limit = Math.max(0, Math.min(2, ctx.limit == null ? 2 : Number(ctx.limit)));
    return results.slice(0, limit).map(function (r) { return r.item; });
  }

  function render(container, config, ctx) {
    if (!container) return [];
    var buttons = select(config, ctx);
    var doc = container.ownerDocument;
    container.replaceChildren();
    container.classList.add('ra-provider-options');
    if (!buttons.length) { container.hidden = true; return []; }
    container.hidden = false;
    var spanish = (doc.documentElement && /^es/i.test(doc.documentElement.lang || '')) || (ctx && ctx.lang === 'es');
    if (ctx && ctx.heading) {
      var h = doc.createElement('p');
      h.className = 'ra-provider-heading';
      h.textContent = spanish && ctx.heading === 'Options for your next step' ? 'Opciones para su siguiente paso' : ctx.heading;
      container.appendChild(h);
    }
    var row = doc.createElement('div');
    row.className = 'chat-partner-ctas';
    buttons.forEach(function (b) {
      var item = doc.createElement('div');
      item.className = 'chat-partner-item';
      var a = doc.createElement('a');
      a.className = 'ra-affiliate-cta';
      a.href = b.url;
      a.target = '_blank';
      a.rel = b.rel;
      a.textContent = spanish ? 'Obtenga cotizaciones de ' + b.name :
        (container.classList.contains('ra-early-quotes') ? 'Get quotes from ' + b.name : b.text);
      a.setAttribute('data-provider', b.id);
      item.appendChild(a);
      if (b.affiliate) {
        var label = doc.createElement('span');
        label.className = 'ra-affiliate-label';
        label.textContent = spanish ? 'Enlace de afiliado' : 'Affiliate link';
        item.appendChild(label);
      }
      row.appendChild(item);
    });
    container.appendChild(row);
    return buttons;
  }

  var configPromise = null;
  function load(fresh) {
    if (!configPromise || fresh) {
      configPromise = fetch('/data/tools/monetize-slots.json', { cache: fresh ? 'no-store' : 'default' })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }
    return configPromise;
  }

  var zipPromise = null;
  function stateFromZip(zip) {
    zip = String(zip || '').trim();
    if (!/^\d{5}$/.test(zip)) return Promise.resolve('');
    if (!zipPromise) zipPromise = fetch('/data/zip-lookup.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return zipPromise.then(function (d) { var e = d[zip.slice(0, 3)]; return e ? e[1] : ''; });
  }

  function pageState(doc) {
    var m = doc.querySelector('[data-state]');
    if (m && /^[A-Z]{2}$/i.test(m.getAttribute('data-state'))) return m.getAttribute('data-state').toUpperCase();
    var body = doc.body;
    return body && body.getAttribute('data-ra-state') || '';
  }


  function placementPage(path) {
    return /^\/(?:states|categories|metro)\/[^/]+/.test(path);
  }

  // Place the quote block directly after the main rebate table or lookup tool.
  // This also applies to newly published metro pages without editing utility or hub pages.
  function placeQuoteBlock(doc, path, main, block) {
    if (!main || !block || !placementPage(path)) return;
    var h1=main.querySelector('h1');
    if (!h1) return;
    var faq=null;
    Array.prototype.forEach.call(main.querySelectorAll('h2,h3'),function(h){
      if (!faq && /frequently asked questions|\bFAQ\b|rebate questions|common questions/i.test(h.textContent)) faq=h;
    });
    var before=function(a,b){return !!(a.compareDocumentPosition(b)&4);};
    var table=main.querySelector('table');
    var form=main.querySelector('form');
    var target=table;
    if (!target && form) target=form;
    if (!target || (faq && before(faq,target))) {
      // No table or tool above the FAQ: use the opening answer.
      target=null;
    }

    var answer=main.querySelector('[data-geo="answer"]') || main.querySelector('.answer-box:not(.independence-box)');
    var intro=answer && before(h1,answer) ? answer : h1;
    if (intro===h1) {
      var by=h1.nextElementSibling;
      if (by && by.classList.contains('byline')) intro=by;
    }

    block.classList.add('ra-early-quotes');
    if (target) {
      var wrapper=target;
      if (target.tagName==='TABLE') {
        var par=target.parentElement;
        if (par && par!==main && par.tagName==='DIV' &&
            Array.prototype.every.call(par.children,function(c){return c===target || c.classList.contains('verified-line');})) wrapper=par;
      } else {
        // Include the lookup result, which follows the form.
        var next=target.nextElementSibling;
        while(next && !/^H[123]$/.test(next.tagName)) {
          if (next.matches('.tool-results,[id$="-results"],[id$="-result"],[role="status"]')) wrapper=next;
          next=next.nextElementSibling;
        }
      }

      // Bring the main table or lookup tool directly below the opening answer
      // when intervening content would push the quote block too far down.
      var top=function(e){return e.getBoundingClientRect().top+window.scrollY;};
      var bottom=wrapper.getBoundingClientRect().bottom+window.scrollY;
      var limit=Math.max(1100,(window.innerHeight||812)*2)-80;
      if (before(intro,target) && !target.contains(intro)) {
        var start=wrapper;
        var prev=wrapper.previousElementSibling;
        while(prev) {
          if (/^H[12]$/.test(prev.tagName)) {start=prev;break;}
          if (prev===intro || prev.contains(intro)) break;
          prev=prev.previousElementSibling;
        }
        if (wrapper.parentElement!==main && wrapper.parentElement.tagName==='SECTION' &&
            !wrapper.parentElement.contains(h1) && wrapper.parentElement.querySelector('h2')===start) {
          var sec=wrapper.parentElement;
          // Move the whole tool section only when the tool is its final content.
          if (sec.lastElementChild===wrapper || 
              (sec.lastElementChild && sec.lastElementChild.classList.contains('verified-line'))) {
            var secParent=sec.parentElement;
            var anchor=intro;
            while(anchor.parentElement && anchor.parentElement!==secParent && anchor.parentElement!==main) anchor=anchor.parentElement;
            if(anchor!==sec) {
              anchor.parentElement.insertBefore(sec,anchor.nextSibling);
            }
          } else {
            moveGroup(start,wrapper,intro);
          }
        } else {
          moveGroup(start,wrapper,intro);
        }
      }

      var oldParent=block.parentElement;
      var afterTable=wrapper;
      if(afterTable.nextElementSibling && afterTable.nextElementSibling.classList.contains('verified-line'))afterTable=afterTable.nextElementSibling;
      afterTable.parentElement.insertBefore(block,afterTable.nextSibling);
      if(oldParent && oldParent!==main && oldParent.tagName==='SECTION') {
        // Preserve any old standalone heading as a general next-step heading would be redundant.
        var rest=Array.prototype.filter.call(oldParent.children,function(c){return c.tagName!=='H2';});
        if(!rest.length && oldParent.children.length===1) oldParent.hidden=true;
      }
    } else {
      intro.parentElement.insertBefore(block,intro.nextSibling);
    }
    if(faq && before(faq,block)) faq.parentElement.insertBefore(block,faq);

    doc.body.classList.add('ra-early-quotes-page');
    if(!doc.getElementById('ra-early-quotes-style')) {
      var style=doc.createElement('style');
      style.id='ra-early-quotes-style';
      style.textContent=
        '.ra-early-quotes{margin:16px 0 20px!important;padding:8px 0!important;background:transparent!important;border:0!important;}'+
        '.ra-early-quotes .ra-provider-heading{display:none!important;}'+
        '.ra-early-quotes .chat-partner-ctas{display:flex;flex-wrap:wrap;gap:8px;}'+
        '@media(max-width:600px){'+
        'body.ra-early-quotes-page main .status-strip{gap:4px!important;margin:8px 0!important;}'+
        'body.ra-early-quotes-page main .status-item{display:inline-block;margin:2px 0!important;padding:3px 6px!important;font-size:13px!important;line-height:1.3!important;}'+
        'body.ra-early-quotes-page main h1{margin-top:4px!important;margin-bottom:8px!important;font-size:28px!important;line-height:1.2!important;}'+
        'body.ra-early-quotes-page main>.explainer:has(h1){padding-top:10px!important;margin-top:8px!important;}'+
        'body.ra-early-quotes-page main .status-strip{display:grid!important;grid-template-columns:1fr!important;}'+
        'body.ra-early-quotes-page main .ra-main-table-heading{font-size:21px!important;line-height:1.25!important;margin:12px 0 6px!important;}'+
        'body.ra-early-quotes-page main .answer-box{margin:10px 0!important;padding:10px 12px!important;}'+
        'body.ra-early-quotes-page main .answer-box p{margin:0!important;font-size:15px!important;line-height:1.4!important;}'+
        'body.ra-early-quotes-page main table.ra-main-table{margin:8px 0!important;}'+
        '.ra-early-quotes .chat-partner-ctas,.ra-early-quotes .chat-partner-item{width:100%;}'+
        '.ra-early-quotes .chat-partner-item{margin:0!important;}'+
        '.ra-early-quotes a.ra-affiliate-cta{box-sizing:border-box;width:100%;padding:12px 14px!important;margin:0!important;text-align:center;}'+
        '}';
      doc.head.appendChild(style);
    }
    if(table)table.classList.add('ra-main-table');

    // Keep all rebate rows available. On narrow screens, long tables scroll
    // within their own area so the quote button remains near the top.
    if(table && table===target){
      var parTable=table.parentElement;
      var tableArea=(parTable && parTable!==main && parTable.tagName==='DIV' && !parTable.querySelector('h1,h2'))?parTable:table;
      var heading=tableArea.previousElementSibling;
      if(heading && /^H[23]$/.test(heading.tagName))heading.classList.add('ra-main-table-heading');
      var original={height:tableArea.style.getPropertyValue('max-height'),hp:tableArea.style.getPropertyPriority('max-height'),
        overflow:tableArea.style.getPropertyValue('overflow-y'),op:tableArea.style.getPropertyPriority('overflow-y')};
      var restore=function(prop,value,priority){
        if(value)tableArea.style.setProperty(prop,value,priority);else tableArea.style.removeProperty(prop);
      };
      var fitTable=function(){
        tableArea.classList.remove('ra-mobile-table-scroll');
        restore('max-height',original.height,original.hp);
        restore('overflow-y',original.overflow,original.op);
        if(window.innerWidth>600)return;
        // Stacked phone cards flow with the page instead of scrolling inside
        // a capped container. Other tables retain their existing behavior.
        if(table.matches('main table:not(.utility-main-table)') &&
           table.tHead && table.tHead.querySelector(':scope > tr > :nth-child(3)'))return;
        var button=block.querySelector('a.ra-affiliate-cta');
        if(!button)return;
        var limitY=Math.min(1480,Math.max(1200,window.innerHeight*2-120));
        var y=button.getBoundingClientRect().top+window.scrollY;
        if(y<=limitY)return;
        var current=tableArea.getBoundingClientRect().height;
        var desired=Math.max(240,current-(y-limitY));
        tableArea.style.setProperty('max-height',Math.floor(desired)+'px','important');
        tableArea.style.setProperty('overflow-y','auto','important');
        tableArea.classList.add('ra-mobile-table-scroll');
        if(!tableArea.hasAttribute('tabindex'))tableArea.setAttribute('tabindex','0');
        if(!tableArea.hasAttribute('aria-label'))tableArea.setAttribute('aria-label','Rebate table; scroll for more rows');
      };
      fitTable();
      var lastWidth=window.innerWidth;
      window.addEventListener('resize',function(){if(window.innerWidth!==lastWidth){lastWidth=window.innerWidth;fitTable();}});
      if(block.querySelector('a'))fitTable();
      else if(window.MutationObserver){
        var mo=new MutationObserver(function(){if(block.querySelector('a')){fitTable();mo.disconnect();}});
        mo.observe(block,{childList:true,subtree:true});
      }
      window.addEventListener('load',fitTable);
    }
  }

  function moveGroup(start,end,intro) {
    var nodes=[];
    var parent=start.parentElement;
    var n=start;
    while(n) {
      nodes.push(n);
      if(n===end || n.contains(end))break;
      n=n.nextSibling;
    }
    if(!nodes.length || !(nodes[nodes.length-1]===end || nodes[nodes.length-1].contains(end)))return;
    if(nodes.some(function(x){return x===intro || (x.contains && x.contains(intro));}))return;
    var next=end.nextElementSibling;
    if(next && next.classList.contains('verified-line') && next.parentElement===parent)nodes.push(next);
    var frag=start.ownerDocument.createDocumentFragment();
    nodes.forEach(function(x){frag.appendChild(x);});
    intro.parentElement.insertBefore(frag,intro.nextSibling);
  }

  function init(doc) {
    function setup() {
      var path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
      var main = doc.querySelector('main');
      var h1 = doc.querySelector('h1');
      var title = (h1 ? h1.textContent : '') + ' ' + path;
      var explicit = Array.prototype.slice.call(doc.querySelectorAll('[data-ra-cta]:not([data-ra-checklist])'));
      var utility = path.indexOf('/utilities/') === 0 && path !== '/utilities/';
      var commercial = /^\/(?:es\/)?(states|categories|guides|utilities|heat-pump-rebates|insulation-rebates|solar-rebates|water-heater-rebates|metro|cities)\/.+/.test(path);
      if (/bankruptcy|methodology/.test(path)) commercial = false;
      if (commercial && !explicit.length && main && !main.querySelector('a.ra-affiliate-cta')) {
        var auto = doc.createElement('section');
        auto.setAttribute('data-ra-cta', '');
        auto.className = 'ra-page-providers';
        auto.setAttribute('aria-label', 'Options for your next step');
        main.appendChild(auto);
        explicit.push(auto);
      }
      if (!explicit.length && !doc.querySelector('.tool-results') && !doc.querySelector('#tools') && !/\/tools\/|^\/$|^\/states\//.test(path)) return;
      if (placementPage(path) && main && explicit.length) placeQuoteBlock(doc, path, main, explicit[0]);
      load().then(function (cfg) {
        if (!cfg) return;
        explicit.forEach(function (el) {
          var source = el.getAttribute('data-technologies');
          var detected = detect(title);
          var technologies = source ? arr(source) : detected.technologies;
          var needs = el.getAttribute('data-needs');
          var parsedNeeds = needs ? arr(needs) : detected.needs;
          if (/\/guides\/(25c-tax-credit|25d-clean-energy-credit)/.test(path) && !needs) parsedNeeds = ['taxes'];
          if (!technologies.length && !source) technologies = ['general'];
          // General state and utility directories present contractor options.
          if (/^\/states\//.test(path) || utility) {
            if (!source) { technologies = ['general']; parsedNeeds = ['quotes']; }
          }
          var prefer = [];
          if (/^\/states\//.test(path)) prefer = ['angi','modernize'];
          if (utility) prefer = ['thumbtack','angi'];
          if (path.indexOf('/utilities/') === 0 && path === '/utilities/') return;
          if (path === '/categories/electrical-panels') technologies = ['electrical'];
          render(el, cfg, {
            technologies: technologies,
            needs: parsedNeeds,
            text: (el.getAttribute('data-ra-section') === 'solar' ? '' : title) + ' ' + (el.getAttribute('data-context') || ''),
            state: el.getAttribute('data-ra-state') || pageState(doc),
            prefer: el.getAttribute('data-prefer') || prefer,
            heading: el.getAttribute('data-ra-noheading') === '1' ? '' : 'Options for your next step'
          });
        });

        function renderTool(el) {
          var embedded = el.getAttribute('data-embedded') === '1';
          var tool = embedded ? 'embedded-zip' : el.id;
          if (!embedded && ['stacker-results','ami-results','payback-results','checklist-results'].indexOf(tool) < 0) return;
          // The checklist has one persistent shared-helper block below its results.
          if (tool === 'checklist-results' && doc.querySelector('[data-ra-checklist]')) return;
          var old = el.querySelector(':scope > .tier1-slots');
          var technologies = [];
          var zip = '';
          var state = pageState(doc);
          if (embedded) {
            var form = el.previousElementSibling;
            var input = form && form.querySelector('input[type="text"]');
            zip = input ? input.value : '';
            technologies = ['general'];
          } else if (tool === 'stacker-results') {
            technologies = Array.prototype.map.call(doc.querySelectorAll('#stacker-form input[type="checkbox"]:checked'), function (c) { return normalizeTech(c.value); });
            zip = (doc.getElementById('stacker-zip') || {}).value || '';
          } else if (tool === 'payback-results') {
            technologies = [normalizeTech((doc.getElementById('payback-upgrade') || {}).value)];
            zip = (doc.getElementById('payback-zip') || {}).value || '';
            var s = (doc.getElementById('payback-state') || {}).value || '';
            if (/^[A-Z]{2}$/.test(s)) state = s;
          } else if (tool === 'ami-results') {
            var zi = doc.querySelector('main input[inputmode="numeric"], main input[id*="zip"]');
            zip = zi ? zi.value : '';
            technologies = ['general'];
          } else {
            technologies = ['general'];
          }
          var content = el.textContent || '';
          if (!content.trim() || el.hidden || el.querySelector('[role="alert"]') || /^(Looking up|Buscando|Consultando)/.test(content.trim())) {
            if (old) old.remove();
            return;
          }
          if (!technologies.length) technologies = ['general'];
          var dynamic = Array.prototype.slice.call(el.querySelectorAll('.ra-dynamic-cta'));
          var pendingDynamic = dynamic.filter(function (d) { return !d.hasAttribute('data-rendered'); });
          var stamp = JSON.stringify([technologies, zip, state]);
          if (!pendingDynamic.length && old && old.getAttribute('data-stamp') === stamp) return;
          if (old && old.getAttribute('data-stamp') !== stamp) { old.remove(); old = null; }
          var primary = null;
          dynamic.forEach(function (d) {
            if (d.getAttribute('data-needs') === 'quotes' && !primary) primary = d;
          });
          var box = primary || old;
          if (!box) {
            box = doc.createElement('div');
            el.appendChild(box);
          }
          if (!primary) {
            box.className = 'tier1-slots';
            box.setAttribute('data-tier1-tool', tool);
          }
          function fill(target, context) {
            var filtered = cfg;
            var single = target.getAttribute('data-single');
            if (single) filtered = { partners: list(cfg).filter(function (p) { return p.id === single; }) };
            render(target, filtered, context);
            target.setAttribute('data-rendered', '1');
          }
          box.classList.add('tier1-slots');
          box.setAttribute('data-tier1-tool', tool);
          box.setAttribute('data-stamp', stamp);
          dynamic.forEach(function (d) { d.setAttribute('data-rendered', '1'); });
          stateFromZip(zip).then(function (z) {
            if (box.isConnected) fill(box, {
              technologies: technologies, needs: ['quotes'], text: technologies.join(' '),
              state: z || state, heading: 'Options for your next step'
            });
            dynamic.forEach(function (d) {
              if (d === box || !d.isConnected) return;
              fill(d, {
                technologies: arr(d.getAttribute('data-technologies')),
                needs: arr(d.getAttribute('data-needs') || 'quotes'),
                text: d.getAttribute('data-technologies') || '',
                state: z || state, heading: ''
              });
            });
          });
        }
        var checklist = doc.querySelector('[data-ra-checklist]');
        if (checklist) {
          var selector = doc.getElementById('cl-upgrade');
          var updateChecklist = function () {
            var technology = selector && selector.value ? normalizeTech(selector.value) : 'general';
            render(checklist, cfg, { technologies: [technology], needs: ['quotes'], text: technology,
              state: pageState(doc), heading: 'Options for your next step' });
          };
          if (selector) selector.addEventListener('change', updateChecklist);
          var reset = doc.getElementById('checklist-reset');
          if (reset) reset.addEventListener('click', function () { setTimeout(updateChecklist, 10); });
          updateChecklist();
        }
        var pending = false;
        function scan() {
          pending = false;
          Array.prototype.forEach.call(doc.querySelectorAll('.tool-results'), renderTool);
        }
        new MutationObserver(function () {
          if (!pending) { pending = true; setTimeout(scan, 60); }
        }).observe(doc.body, { childList: true, subtree: true });
        scan();
      });
    }
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', setup);
    else setup();
  }
  return { select: select, render: render, detect: detect, load: load, link: link, init: init };
});
