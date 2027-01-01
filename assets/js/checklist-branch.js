/* Contractor checklist branching by upgrade type (Stream B).
   Adds checks and the minimum efficiency figures for the chosen upgrade.
   Thresholds verified December 31, 2026:
   ENERGY STAR heat pumps: https://www.energystar.gov/products/air_source_heat_pumps/key-product-criteria
   CEE residential electric HVAC specification, effective January 1, 2026: https://cee1.my.site.com/s/resources?id=a0V2R00000sUQby
   ENERGY STAR water heaters: https://www.energystar.gov/products/water_heaters/residential_water_heaters_key_product_criteria
   CEE residential electric water heating specification, effective January 1, 2025: https://cee1.my.site.com/s/resources?id=a0V2R00000sUQd1
   ENERGY STAR insulation R-values: https://www.energystar.gov/saveathome/seal_insulate/identify-problems-you-want-fix/diy-checks-inspections/insulation-r-values
   DOE 2021 IECC insulation table: https://www.energy.gov/cmei/buildings/articles/energy-efficient-home-improvement-credit-insulation-and-air-sealing
   ENERGY STAR windows criteria (October 2023 table): https://www.energystar.gov/sites/default/files/asset/document/ES_Windows_Table_Oct2023.pdf
*/
(function () {
  'use strict';
  var sel = document.getElementById('cl-upgrade');
  var box = document.getElementById('branch-checks');
  var form = document.getElementById('checklist-form');
  if (!sel || !box || !form) return;

  var ES_HP = 'https://www.energystar.gov/products/air_source_heat_pumps/key-product-criteria';
  var CEE_HP = 'https://cee1.my.site.com/s/resources?id=a0V2R00000sUQby';
  var ES_WH = 'https://www.energystar.gov/products/water_heaters/residential_water_heaters_key_product_criteria';
  var CEE_WH = 'https://cee1.my.site.com/s/resources?id=a0V2R00000sUQd1';
  var ES_INS = 'https://www.energystar.gov/saveathome/seal_insulate/identify-problems-you-want-fix/diy-checks-inspections/insulation-r-values';
  var DOE_INS = 'https://www.energy.gov/cmei/buildings/articles/energy-efficient-home-improvement-credit-insulation-and-air-sealing';
  var ES_WIN = 'https://www.energystar.gov/sites/default/files/asset/document/ES_Windows_Table_Oct2023.pdf';
  var AHRI = 'https://www.ahridirectory.org/';

  function src(url, text) {
    return '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>';
  }
  function check(text, risk) {
    return '<label><input type="checkbox" data-risk="' + risk.replace(/"/g, '&quot;') + '" /> <span>' + text + '</span></label>';
  }

  var B = {};

  B.heatpump = {
    title: 'Heat pump checks',
    checks: [
      ['The AHRI certificate shows the SEER2, EER2 and HSPF2 of the exact outdoor and indoor unit combination on the quote.', 'The matched SEER2, EER2 and HSPF2 are not confirmed. Ask for the AHRI certificate for the exact combination.'],
      ['The ratings meet ENERGY STAR: split systems at least 15.2 SEER2, 11.0 EER2 and 7.8 HSPF2; single-package units at least 15.2 SEER2, 10.0 EER2 and 7.2 HSPF2.', 'ENERGY STAR status is not confirmed against the minimum SEER2, EER2 and HSPF2. Check the combination in the AHRI Directory and the ENERGY STAR Product Finder.'],
      ['If the rebate requires a cold-climate heat pump, the unit meets the ENERGY STAR cold-climate levels: at least 8.5 HSPF2 for non-ducted split systems, or 8.1 HSPF2 for ducted split systems and single-package units, with at least 15.2 SEER2.', 'Cold-climate status is not confirmed. Ask whether the rebate requires it and check the HSPF2 on the AHRI certificate.'],
      ['If cold climate is required, the certificate or product listing shows a COP of at least 1.75 at 5\u00b0F and heating capacity at 5\u00b0F of at least 70% of the capacity at 47\u00b0F.', 'Low-temperature performance at 5\u00b0F is not confirmed. Ask for the COP at 5\u00b0F and the capacity ratio.'],
      ['If the rebate uses CEE tiers, the quote names the tier. Under the CEE specification effective January 1, 2026, split-system Tier 1 Path A is at least 16.0 SEER2, 9.8 EER2 and 8.5 HSPF2; Path B is at least 16.0 SEER2, 11.0 EER2 and 8.0 HSPF2.', 'The CEE tier the rebate requires is not named on the quote. Ask the contractor which tier the program uses.'],
      ['The quote says whether backup heat is electric resistance strips or the existing furnace, and includes any electrical work.', 'Backup heat and electrical work are not described. Ask what heats the home on the coldest days and whether wiring or panel work is included.']
    ],
    table: '<div class="table-scroll"><table><caption>Heat pump minimums to compare with the AHRI certificate</caption>' +
      '<thead><tr><th scope="col">Standard</th><th scope="col">SEER2</th><th scope="col">EER2</th><th scope="col">HSPF2</th><th scope="col">Cold-weather test</th></tr></thead><tbody>' +
      '<tr><th scope="row">ENERGY STAR, split system</th><td>15.2 or higher</td><td>11.0 or higher</td><td>7.8 or higher</td><td>Not required</td></tr>' +
      '<tr><th scope="row">ENERGY STAR, single package</th><td>15.2 or higher</td><td>10.0 or higher</td><td>7.2 or higher</td><td>Not required</td></tr>' +
      '<tr><th scope="row">ENERGY STAR Cold Climate, non-ducted split</th><td>15.2 or higher</td><td>Not listed</td><td>8.5 or higher</td><td>COP at 5\u00b0F at least 1.75; capacity at 5\u00b0F at least 70% of capacity at 47\u00b0F</td></tr>' +
      '<tr><th scope="row">ENERGY STAR Cold Climate, ducted split or single package</th><td>15.2 or higher</td><td>Not listed</td><td>8.1 or higher</td><td>COP at 5\u00b0F at least 1.75; capacity at 5\u00b0F at least 70% of capacity at 47\u00b0F</td></tr>' +
      '<tr><th scope="row">CEE Tier 1, split, Path A (heating-focused), from January 1, 2026</th><td>16.0 or higher</td><td>9.8 or higher</td><td>8.5 or higher</td><td>COP at 5\u00b0F at least 1.75; capacity at 5\u00b0F at least 65% of capacity at 47\u00b0F; AHRI 1380 load management</td></tr>' +
      '<tr><th scope="row">CEE Tier 1, split, Path B (cooling-focused or dual fuel), from January 1, 2026</th><td>16.0 or higher</td><td>11.0 or higher</td><td>8.0 or higher</td><td>COP at 5\u00b0F at least 1.75; capacity at 5\u00b0F at least 50% of capacity at 47\u00b0F; AHRI 1380 load management</td></tr>' +
      '<tr><th scope="row">CEE Tier 1, packaged, from January 1, 2026</th><td>15.2 or higher</td><td>10.0 or higher</td><td>7.2 or higher</td><td>COP at 5\u00b0F at least 1.75; capacity at 5\u00b0F at least 45% of capacity at 47\u00b0F; AHRI 1380 load management</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">CEE\'s Advanced Tier refers to the DOE Cold Climate Heat Pump Challenge specification. Sources: ' + src(ES_HP, 'ENERGY STAR heat pump criteria') + ', ' + src(CEE_HP, 'CEE electric HVAC specification effective January 1, 2026') + ', and the ' + src(AHRI, 'AHRI Directory') + ' for the certified ratings of a matched system (checked December 31, 2026). 2027 Edition.</p>'
  };

  B.hpwh = {
    title: 'Heat pump water heater checks',
    checks: [
      ['The model is ENERGY STAR certified, with UEF of at least 3.30 for an integrated heat pump water heater, or at least 2.20 for a 120-volt/15-amp model or a split-system model.', 'The UEF and ENERGY STAR status of the water heater are not confirmed. Check the model in the ENERGY STAR Product Finder.'],
      ['The first-hour rating is at least 45 gallons per hour, the ENERGY STAR minimum, and suits the household size.', 'The first-hour rating is not on the quote. Ask for it so the tank can keep up with peak hot-water use.'],
      ['The installation space meets the manufacturer\'s room-size and temperature requirements, and condensate drainage is included.', 'Space, airflow and condensate drainage are not addressed. Ask where the unit will go and how condensate will drain.'],
      ['The quote states the electrical circuit: a standard 240-volt circuit, or a 120-volt/15-amp model if no new circuit is planned.', 'The electrical circuit is not stated. Ask whether a new circuit or panel work is needed and whether it is in the price.'],
      ['The sealed-system warranty is at least 6 years, the ENERGY STAR minimum.', 'The warranty length is not written down. Ask for the sealed-system warranty.']
    ],
    table: '<div class="table-scroll"><table><caption>Heat pump water heater UEF minimums</caption>' +
      '<thead><tr><th scope="col">Type</th><th scope="col">ENERGY STAR</th><th scope="col">CEE Tier 1</th><th scope="col">CEE Advanced Tier</th></tr></thead><tbody>' +
      '<tr><th scope="row">Integrated heat pump water heater</th><td>UEF 3.30 or higher</td><td>UEF 3.30 or higher</td><td>UEF 3.75 or higher</td></tr>' +
      '<tr><th scope="row">Integrated, 120 volt / 15 amp</th><td>UEF 2.20 or higher</td><td>UEF 2.20 or higher</td><td>UEF 3.30 or higher</td></tr>' +
      '<tr><th scope="row">Split-system heat pump water heater</th><td>UEF 2.20 or higher</td><td>UEF 2.20 or higher</td><td>UEF 3.30 or higher</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">ENERGY STAR also requires a first-hour rating of at least 45 gallons per hour and a sealed-system warranty of at least 6 years. CEE tiers also require ENERGY STAR Version 5.0 compliance. The CEE specification lists AHRI Standard 1430 for the Advanced Tier, and for Tier 1 it notes that AHRI 1430 was not required until January 1, 2026. Sources: ' + src(ES_WH, 'ENERGY STAR water heater criteria') + ' and ' + src(CEE_WH, 'CEE electric water heating specification effective January 1, 2025') + ' (checked December 31, 2026). 2027 Edition.</p>'
  };

  B.insulation = {
    title: 'Insulation and air sealing checks',
    checks: [
      ['The quote names the IECC climate zone and the R-value to be installed in each area: attic, walls, floor, basement or crawlspace.', 'R-values or the climate zone are missing. Ask for the target R-value for each area.'],
      ['The attic target matches the ENERGY STAR recommendation for the zone: R30 in zone 1, R49 in zones 2 and 3, and R60 in zones 4 through 8 when the attic is uninsulated.', 'The attic R-value is below, or not compared with, the ENERGY STAR recommendation for your zone.'],
      ['The quote includes air sealing, and says whether a blower door test will be done before and after.', 'Air sealing is not listed. Insulation works poorly if air leaks are left open, so ask whether air sealing is included.'],
      ['The contractor checked for moisture, ventilation and combustion-safety issues, such as attic ventilation and fuel-burning appliances.', 'Moisture, ventilation or combustion safety is not mentioned. Ask how these will be checked before sealing the home.']
    ],
    table: '<div class="table-scroll"><table><caption>ENERGY STAR recommended insulation for retrofitting existing wood-framed buildings</caption>' +
      '<thead><tr><th scope="col">Climate zone</th><th scope="col">Attic, if uninsulated</th><th scope="col">Attic, if it already has 3\u20134 inches</th><th scope="col">Floor</th></tr></thead><tbody>' +
      '<tr><th scope="row">1</th><td>R30</td><td>R25</td><td>R13</td></tr>' +
      '<tr><th scope="row">2</th><td>R49</td><td>R38</td><td>R13</td></tr>' +
      '<tr><th scope="row">3</th><td>R49</td><td>R38</td><td>R19</td></tr>' +
      '<tr><th scope="row">4A and 4B</th><td>R60</td><td>R49</td><td>R19</td></tr>' +
      '<tr><th scope="row">4C, 5 and 6</th><td>R60</td><td>R49</td><td>R30</td></tr>' +
      '<tr><th scope="row">7 and 8</th><td>R60</td><td>R49</td><td>R38</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">Walls: ENERGY STAR says that when exterior siding is removed from an uninsulated wood-frame wall, blow insulation into the cavity, and add R5 insulating sheathing in zone 3 or R5 to R10 in zones 4\u20138. Basement or crawlspace walls: R5 sheathing or R13 batts in zone 3; R10 sheathing or R13 batts in zones 4A and 4B; R15 sheathing or R19 batts in zones 4C and 5\u20138. Sources: ' + src(ES_INS, 'ENERGY STAR recommended insulation R-values') + ' and the ' + src(DOE_INS, 'DOE 2021 IECC insulation table') + ', which lists ceiling R30 in zone 1, R49 in zones 2 and 3, and R60 in zones 4 through 8 (checked December 31, 2026). 2027 Edition.</p>'
  };

  B.windows = {
    title: 'Window checks',
    checks: [
      ['The quote lists the NFRC U-factor and SHGC for each window, and the ENERGY STAR climate zone used.', 'U-factor, SHGC or the climate zone is missing. Ask for the NFRC label values.'],
      ['The values meet ENERGY STAR for the zone: Northern U-factor 0.22 or lower with SHGC 0.17 or higher; North-Central U-factor 0.25 or lower with SHGC 0.40 or lower; South-Central U-factor 0.28 or lower with SHGC 0.23 or lower; Southern U-factor 0.32 or lower with SHGC 0.23 or lower.', 'The window ratings are not compared with the ENERGY STAR criteria for your zone.'],
      ['The quote states the number of windows, the frame material, and whether installation, trim and disposal of old windows are included.', 'Window count, installation or disposal is unclear. Ask for an itemized price per window.']
    ],
    table: '<div class="table-scroll"><table><caption>ENERGY STAR window criteria by climate zone</caption>' +
      '<thead><tr><th scope="col">ENERGY STAR zone</th><th scope="col">U-factor</th><th scope="col">SHGC</th></tr></thead><tbody>' +
      '<tr><th scope="row">Northern</th><td>0.22 or lower</td><td>0.17 or higher</td></tr>' +
      '<tr><th scope="row">Northern, equivalent energy performance</th><td>0.23, 0.24 or 0.25</td><td>0.35 or higher</td></tr>' +
      '<tr><th scope="row">Northern, equivalent energy performance</th><td>0.26</td><td>0.40 or higher</td></tr>' +
      '<tr><th scope="row">North-Central</th><td>0.25 or lower</td><td>0.40 or lower</td></tr>' +
      '<tr><th scope="row">South-Central</th><td>0.28 or lower</td><td>0.23 or lower</td></tr>' +
      '<tr><th scope="row">Southern</th><td>0.32 or lower</td><td>0.23 or lower</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">Air leakage must be 0.3 cfm/ft\u00b2 or lower. U-factor is in Btu/h\u00b7ft\u00b2\u00b7\u00b0F. Source: ' + src(ES_WIN, 'ENERGY STAR certification criteria for residential windows (October 2023 table)') + ' (checked December 31, 2026). 2027 Edition.</p>'
  };

  B.panel = {
    title: 'Electrical panel and wiring checks',
    checks: [
      ['The quote states the new panel amperage, such as 200 amps, and whether the utility service line or meter base must change.', 'Panel size or utility service work is not stated. Ask what amperage is planned and whether the utility must upgrade the service.'],
      ['Permit and inspection costs are included, and the contractor says who pulls the permit.', 'Permit and inspection costs are not listed. Ask who pulls the permit and whether the fee is included.'],
      ['If you plan to use a HEAR rebate for the panel or wiring, the contractor confirmed with the state program that this work qualifies under its rules.', 'It is not confirmed that the panel or wiring work qualifies for the HEAR rebate. Ask the state program before work starts.']
    ],
    table: '<p class="tool-note">HEAR lists up to $4,000 for an electric load service center (panel) upgrade and up to $2,500 for electric wiring, within the $14,000 household maximum (<a href="https://www.energystar.gov/partner-resources/state-and-tribal-rebate-programs/hear-program" target="_blank" rel="noopener">ENERGY STAR HEAR program</a>).</p>'
  };

  function render() {
    var b = B[sel.value];
    if (!b) { box.hidden = true; box.innerHTML = ''; refresh(); return; }
    box.hidden = false;
    box.innerHTML = '<fieldset class="tool-checks branch-set"><legend>' + b.title + '</legend>' +
      b.checks.map(function (c) { return check(c[0], c[1]); }).join('') +
      '</fieldset><div class="branch-thresholds">' + b.table + '</div>';
    refresh();
  }
  function refresh() {
    var out = document.getElementById('checklist-results');
    if (out && out.innerHTML) form.dispatchEvent(new Event('change', { bubbles: true }));
  }
  sel.addEventListener('change', render);
  var reset = document.getElementById('checklist-reset');
  if (reset) reset.addEventListener('click', function () { setTimeout(render, 0); });
  render();
})();
