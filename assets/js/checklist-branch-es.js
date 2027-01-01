/* Contractor checklist branching by upgrade type (Stream B).
   Adds checks and the minimum efficiency figures for the chosen upgrade.
   Thresholds verified December 31, 2026:
   ENERGY STAR heat pumps: https://www.energystar.gov/products/air_source_heat_pumps/key-product-criteria
   CEE residential electric HVAC specification, effective January 1, 2026: https://cee1.my.site.com/s/resources?id=a0V2R00000sUQby
   ENERGY STAR water heaters: https://www.energystar.gov/products/water_heaters/residential_water_heaters_key_product_criteria
   CEE residential electric water heating specification, effective January 1, 2025: https://cee1.my.site.com/s/resources?id=a0V2R00000sUQd1
   ENERGY STAR insulation R-values: https://www.energystar.gov/saveathome/seal_insulate/identify-problems-you-want-fix/diy-checks-inspections/insulation-r-values
   tabla del DOE con los niveles de aislamiento del IECC 2021: https://www.energy.gov/cmei/buildings/articles/energy-efficient-home-improvement-credit-insulation-and-air-sealing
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
    title: 'Verificaciones para bombas de calor',
    checks: [
      ['El certificado AHRI muestra el SEER2, el EER2 y el HSPF2 de la combinación exacta de unidad exterior e interior que figura en el presupuesto.', 'No se han confirmado el SEER2, el EER2 y el HSPF2 de la combinación. Pida el certificado AHRI de la combinación exacta.'],
      ['Las calificaciones cumplen con ENERGY STAR: sistemas divididos de al menos 15.2 SEER2, 11.0 EER2 y 7.8 HSPF2; equipos compactos de al menos 15.2 SEER2, 10.0 EER2 y 7.2 HSPF2.', 'No se ha confirmado que el equipo cumpla los mínimos de SEER2, EER2 y HSPF2 de ENERGY STAR. Revise la combinación en el directorio de AHRI y en el buscador de productos de ENERGY STAR.'],
      ['Si el reembolso exige una bomba de calor para climas fríos, el equipo cumple los niveles de ENERGY STAR para climas fríos: al menos 8.5 HSPF2 en sistemas divididos sin ductos, o 8.1 HSPF2 en sistemas divididos con ductos y equipos compactos, con al menos 15.2 SEER2.', 'No se ha confirmado si el equipo es apto para climas fríos. Pregunte si el reembolso lo exige y revise el HSPF2 en el certificado AHRI.'],
      ['Si se exige aptitud para climas fríos, el certificado o la ficha del producto muestra un COP de al menos 1.75 a 5\u00b0F y una capacidad de calefacción a 5\u00b0F de al menos el 70% de la capacidad a 47\u00b0F.', 'No se ha confirmado el rendimiento a baja temperatura a 5\u00b0F. Pida el COP a 5\u00b0F y la relación de capacidad.'],
      ['Si el reembolso usa los niveles de CEE, el presupuesto indica el nivel. Según la especificación de CEE vigente desde el 1 de enero de 2026, el nivel 1 de sistemas divididos por la vía A es de al menos 16.0 SEER2, 9.8 EER2 y 8.5 HSPF2; por la vía B, de al menos 16.0 SEER2, 11.0 EER2 y 8.0 HSPF2.', 'El presupuesto no indica el nivel de CEE que exige el reembolso. Pregunte al contratista qué nivel usa el programa.'],
      ['El presupuesto indica si la calefacción de respaldo son resistencias eléctricas o la caldera actual, e incluye cualquier trabajo eléctrico.', 'No se describen la calefacción de respaldo ni el trabajo eléctrico. Pregunte qué calienta la vivienda en los días más fríos y si se incluye trabajo de cableado o del panel.']
    ],
    table: '<div class="table-scroll"><table><caption>Mínimos de bombas de calor para comparar con el certificado AHRI</caption>' +
      '<thead><tr><th scope="col">Norma</th><th scope="col">SEER2</th><th scope="col">EER2</th><th scope="col">HSPF2</th><th scope="col">Prueba en clima frío</th></tr></thead><tbody>' +
      '<tr><th scope="row">ENERGY STAR, sistema dividido</th><td>15.2 o más</td><td>11.0 o más</td><td>7.8 o más</td><td>No se exige</td></tr>' +
      '<tr><th scope="row">ENERGY STAR, equipo compacto</th><td>15.2 o más</td><td>10.0 o más</td><td>7.2 o más</td><td>No se exige</td></tr>' +
      '<tr><th scope="row">ENERGY STAR para climas fríos, sistema dividido sin ductos</th><td>15.2 o más</td><td>No se indica</td><td>8.5 o más</td><td>COP a 5\u00b0F de al menos 1.75; capacidad a 5\u00b0F de al menos el 70% de la capacidad a 47\u00b0F</td></tr>' +
      '<tr><th scope="row">ENERGY STAR para climas fríos, sistema dividido con ductos o equipo compacto</th><td>15.2 o más</td><td>No se indica</td><td>8.1 o más</td><td>COP a 5\u00b0F de al menos 1.75; capacidad a 5\u00b0F de al menos el 70% de la capacidad a 47\u00b0F</td></tr>' +
      '<tr><th scope="row">CEE nivel 1, sistema dividido, vía A (orientada a calefacción), desde el 1 de enero de 2026</th><td>16.0 o más</td><td>9.8 o más</td><td>8.5 o más</td><td>COP a 5\u00b0F de al menos 1.75; capacidad a 5\u00b0F de al menos el 65% de la capacidad a 47\u00b0F; gestión de carga AHRI 1380</td></tr>' +
      '<tr><th scope="row">CEE nivel 1, sistema dividido, vía B (orientada a refrigeración o combustible dual), desde el 1 de enero de 2026</th><td>16.0 o más</td><td>11.0 o más</td><td>8.0 o más</td><td>COP a 5\u00b0F de al menos 1.75; capacidad a 5\u00b0F de al menos el 50% de la capacidad a 47\u00b0F; gestión de carga AHRI 1380</td></tr>' +
      '<tr><th scope="row">CEE nivel 1, equipo compacto, desde el 1 de enero de 2026</th><td>15.2 o más</td><td>10.0 o más</td><td>7.2 o más</td><td>COP a 5\u00b0F de al menos 1.75; capacidad a 5\u00b0F de al menos el 45% de la capacidad a 47\u00b0F; gestión de carga AHRI 1380</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">El nivel avanzado de CEE remite a la especificación del DOE Cold Climate Heat Pump Challenge. Fuentes: ' + src(ES_HP, 'criterios de ENERGY STAR para bombas de calor') + ', ' + src(CEE_HP, 'especificación de CEE para equipos eléctricos de climatización vigente desde el 1 de enero de 2026') + ', y el ' + src(AHRI, 'directorio de AHRI') + ' para las calificaciones certificadas de un sistema combinado (consultado el 31 de diciembre de 2026). Edición 2027.</p>'
  };

  B.hpwh = {
    title: 'Verificaciones para calentadores de agua con bomba de calor',
    checks: [
      ['El modelo tiene certificación ENERGY STAR, con un UEF de al menos 3.30 si es un calentador con bomba de calor integrado, o de al menos 2.20 si es un modelo de 120 voltios/15 amperios o de sistema dividido.', 'No se han confirmado el UEF ni la certificación ENERGY STAR del calentador de agua. Busque el modelo en el buscador de productos de ENERGY STAR.'],
      ['La capacidad de primera hora es de al menos 45 galones por hora, el mínimo de ENERGY STAR, y es adecuada para el tamaño del hogar.', 'El presupuesto no indica la capacidad de primera hora. Pídala para asegurarse de que el tanque pueda cubrir los momentos de mayor uso de agua caliente.'],
      ['El lugar de instalación cumple los requisitos de tamaño y temperatura del fabricante, y se incluye el drenaje del condensado.', 'No se mencionan el espacio, la circulación de aire ni el drenaje del condensado. Pregunte dónde se instalará el equipo y cómo se drenará el condensado.'],
      ['El presupuesto indica el circuito eléctrico: un circuito estándar de 240 voltios, o un modelo de 120 voltios/15 amperios si no se planea un circuito nuevo.', 'No se indica el circuito eléctrico. Pregunte si hace falta un circuito nuevo o trabajo en el panel y si está incluido en el precio.'],
      ['La garantía del sistema sellado es de al menos 6 años, el mínimo de ENERGY STAR.', 'No está escrita la duración de la garantía. Pida la garantía del sistema sellado.']
    ],
    table: '<div class="table-scroll"><table><caption>UEF mínimo de los calentadores de agua con bomba de calor</caption>' +
      '<thead><tr><th scope="col">Tipo</th><th scope="col">ENERGY STAR</th><th scope="col">CEE nivel 1</th><th scope="col">CEE nivel avanzado</th></tr></thead><tbody>' +
      '<tr><th scope="row">Calentador de agua con bomba de calor integrado</th><td>UEF 3.30 o más</td><td>UEF 3.30 o más</td><td>UEF 3.75 o más</td></tr>' +
      '<tr><th scope="row">Integrado, 120 voltios / 15 amperios</th><td>UEF 2.20 o más</td><td>UEF 2.20 o más</td><td>UEF 3.30 o más</td></tr>' +
      '<tr><th scope="row">Calentador de agua con bomba de calor de sistema dividido</th><td>UEF 2.20 o más</td><td>UEF 2.20 o más</td><td>UEF 3.30 o más</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">ENERGY STAR también exige una capacidad de primera hora de al menos 45 galones por hora y una garantía del sistema sellado de al menos 6 años. Los niveles de CEE también exigen cumplir la versión 5.0 de ENERGY STAR. La especificación de CEE indica la norma AHRI 1430 para el nivel avanzado, y para el nivel 1 señala que AHRI 1430 no se exigía hasta el 1 de enero de 2026. Fuentes: ' + src(ES_WH, 'criterios de ENERGY STAR para calentadores de agua') + ' and ' + src(CEE_WH, 'especificación de CEE para calentamiento de agua eléctrico vigente desde el 1 de enero de 2025') + ' (consultado el 31 de diciembre de 2026). Edición 2027.</p>'
  };

  B.insulation = {
    title: 'Verificaciones para aislamiento y sellado de aire',
    checks: [
      ['El presupuesto indica la zona climática del IECC y el valor R que se instalará en cada área: ático, paredes, piso, sótano o espacio bajo el piso.', 'Faltan los valores R o la zona climática. Pida el valor R previsto para cada área.'],
      ['El valor previsto para el ático coincide con la recomendación de ENERGY STAR para la zona: R30 en la zona 1, R49 en las zonas 2 y 3, y R60 en las zonas 4 a 8 cuando el ático no tiene aislamiento.', 'El valor R del ático es menor que la recomendación de ENERGY STAR para su zona, o no se ha comparado con ella.'],
      ['El presupuesto incluye el sellado de aire e indica si se hará una prueba de puerta sopladora antes y después.', 'No se menciona el sellado de aire. El aislamiento funciona mal si quedan fugas de aire, así que pregunte si el sellado está incluido.'],
      ['El contratista revisó problemas de humedad, ventilación y seguridad de combustión, como la ventilación del ático y los aparatos que queman combustible.', 'No se mencionan la humedad, la ventilación ni la seguridad de combustión. Pregunte cómo se revisarán antes de sellar la vivienda.']
    ],
    table: '<div class="table-scroll"><table><caption>Aislamiento recomendado por ENERGY STAR para mejorar edificios existentes con estructura de madera</caption>' +
      '<thead><tr><th scope="col">Zona climática</th><th scope="col">Ático, si no tiene aislamiento</th><th scope="col">Ático, si ya tiene de 3 a 4 pulgadas</th><th scope="col">Piso</th></tr></thead><tbody>' +
      '<tr><th scope="row">1</th><td>R30</td><td>R25</td><td>R13</td></tr>' +
      '<tr><th scope="row">2</th><td>R49</td><td>R38</td><td>R13</td></tr>' +
      '<tr><th scope="row">3</th><td>R49</td><td>R38</td><td>R19</td></tr>' +
      '<tr><th scope="row">4A y 4B</th><td>R60</td><td>R49</td><td>R19</td></tr>' +
      '<tr><th scope="row">4C, 5 y 6</th><td>R60</td><td>R49</td><td>R30</td></tr>' +
      '<tr><th scope="row">7 y 8</th><td>R60</td><td>R49</td><td>R38</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">Paredes: ENERGY STAR indica que, cuando se retira el revestimiento exterior de una pared con estructura de madera sin aislamiento, se debe insuflar aislamiento en la cavidad y agregar revestimiento aislante R5 en la zona 3, o de R5 a R10 en las zonas 4 a 8. Paredes de sótanos o espacios bajo el piso: revestimiento R5 o mantas R13 en la zona 3; revestimiento R10 o mantas R13 en las zonas 4A y 4B; revestimiento R15 o mantas R19 en las zonas 4C y 5 a 8. Fuentes: ' + src(ES_INS, 'valores R de aislamiento recomendados por ENERGY STAR') + ' y la ' + src(DOE_INS, 'tabla del DOE con los niveles de aislamiento del IECC 2021') + ', que indica R30 en el techo de la zona 1, R49 en las zonas 2 y 3, y R60 en las zonas 4 a 8 (consultado el 31 de diciembre de 2026). Edición 2027.</p>'
  };

  B.windows = {
    title: 'Verificaciones para ventanas',
    checks: [
      ['El presupuesto indica el factor U y el SHGC de la etiqueta NFRC de cada ventana, y la zona climática de ENERGY STAR que se usó.', 'Falta el factor U, el SHGC o la zona climática. Pida los valores de la etiqueta NFRC.'],
      ['Los valores cumplen con ENERGY STAR para la zona: Norte, factor U de 0.22 o menos con SHGC de 0.17 o más; Centro-norte, factor U de 0.25 o menos con SHGC de 0.40 o menos; Centro-sur, factor U de 0.28 o menos con SHGC de 0.23 o menos; Sur, factor U de 0.32 o menos con SHGC de 0.23 o menos.', 'Las calificaciones de las ventanas no se han comparado con los criterios de ENERGY STAR para su zona.'],
      ['El presupuesto indica el número de ventanas, el material del marco y si se incluyen la instalación, las molduras y el retiro de las ventanas viejas.', 'No está claro el número de ventanas, la instalación o el retiro. Pida un precio detallado por ventana.']
    ],
    table: '<div class="table-scroll"><table><caption>Criterios de ENERGY STAR para ventanas por zona climática</caption>' +
      '<thead><tr><th scope="col">Zona de ENERGY STAR</th><th scope="col">U-factor</th><th scope="col">SHGC</th></tr></thead><tbody>' +
      '<tr><th scope="row">Norte</th><td>0.22 o menos</td><td>0.17 o más</td></tr>' +
      '<tr><th scope="row">Norte, rendimiento energético equivalente</th><td>0.23, 0.24 or 0.25</td><td>0.35 o más</td></tr>' +
      '<tr><th scope="row">Norte, rendimiento energético equivalente</th><td>0.26</td><td>0.40 o más</td></tr>' +
      '<tr><th scope="row">Centro-norte</th><td>0.25 o menos</td><td>0.40 o menos</td></tr>' +
      '<tr><th scope="row">Centro-sur</th><td>0.28 o menos</td><td>0.23 o menos</td></tr>' +
      '<tr><th scope="row">Sur</th><td>0.32 o menos</td><td>0.23 o menos</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tool-note">La filtración de aire debe ser de 0.3 cfm/ft\u00b2 o menos. El factor U se expresa en Btu/h\u00b7ft\u00b2\u00b7\u00b0F. Fuente: ' + src(ES_WIN, 'criterios de certificación ENERGY STAR para ventanas residenciales (tabla de octubre de 2023)') + ' (consultado el 31 de diciembre de 2026). Edición 2027.</p>'
  };

  B.panel = {
    title: 'Verificaciones para panel eléctrico y cableado',
    checks: [
      ['El presupuesto indica el amperaje del panel nuevo, por ejemplo 200 amperios, y si hay que cambiar la acometida o la base del medidor de la compañía.', 'No se indica el tamaño del panel ni el trabajo en la acometida. Pregunte qué amperaje se planea y si la compañía debe mejorar el servicio.'],
      ['Los costos de permisos e inspección están incluidos, y el contratista indica quién tramita el permiso.', 'No se indican los costos de permisos e inspección. Pregunte quién tramita el permiso y si la tarifa está incluida.'],
      ['Si piensa usar un reembolso HEAR para el panel o el cableado, el contratista confirmó con el programa estatal que este trabajo califica según sus reglas.', 'No se ha confirmado que el trabajo de panel o cableado califique para el reembolso HEAR. Pregunte al programa estatal antes de empezar el trabajo.']
    ],
    table: '<p class="tool-note">HEAR ofrece hasta $4,000 para cambiar el centro de carga (panel) eléctrico y hasta $2,500 para cableado eléctrico, dentro del máximo de $14,000 por hogar (<a href="https://www.energystar.gov/partner-resources/state-and-tribal-rebate-programs/hear-program" target="_blank" rel="noopener">programa HEAR de ENERGY STAR</a>).</p>'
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
