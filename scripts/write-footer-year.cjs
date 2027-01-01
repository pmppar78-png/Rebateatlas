// Write the copyright year into the published HTML so it is present without JavaScript.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const skipped = new Set(['node_modules', 'netlify']);
const footerYear = /((?:&copy;|©)\s*<span id="year">)(?:2026|2027)?(<\/span>\s*Rebate Atlas\.)/g;
let changed = 0;
let pages = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!(dir === root && skipped.has(entry.name))) walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      const html = fs.readFileSync(full, 'utf8');
      let found = false;
      const next = html.replace(footerYear, (_, before, after) => {
        found = true;
        return before + '2027' + after;
      });
      if (found) pages++;
      if (next !== html) {
        fs.writeFileSync(full, next);
        changed++;
      }
      const year = next.match(/<span id="year">([^<]*)<\/span>/g) || [];
      for (const span of year) {
        if (span !== '<span id="year">2027</span>') {
          throw new Error('Unexpected footer year in ' + path.relative(root, full) + ': ' + span);
        }
      }
    }
  }
}
walk(root);
if (!pages) throw new Error('No copyright footers found');

// Final guard: every copyright notice in served HTML must use the current edition year.
const CURRENT_YEAR = '2027';
const copyrightErrors = [];
function checkCopyright(dir) {
 for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
   if (entry.name.startsWith('.')) continue;
   const full = path.join(dir, entry.name);
   if (entry.isDirectory()) {
     if (!(dir === root && skipped.has(entry.name))) checkCopyright(full);
   } else if (entry.isFile() && entry.name.endsWith('.html')) {
     const html = fs.readFileSync(full, 'utf8');
     const re = /(?:©|&copy;|&#169;|&#x0*a9;|\\u00a9)(?:\s|&nbsp;|&#160;|<[^>]*>)*((?:19|20)\d{2})(?:\s*(?:[-–—]|&#8211;|&ndash;)\s*(?:<[^>]*>|\s)*((?:19|20)\d{2}))?/gi;
     let m;
     while ((m = re.exec(html))) {
       const years = [m[1], m[2]].filter(Boolean);
       // For a range, the ending year is the current copyright year.
       const shown = years[years.length - 1];
       if (shown !== CURRENT_YEAR) {
         const line = html.slice(0, m.index).split('\n').length;
         copyrightErrors.push(path.relative(root, full) + ':' + line + ': ' + m[0]);
       }
     }
   }
 }
}
checkCopyright(root);
if (copyrightErrors.length) {
 throw new Error('Copyright year must be ' + CURRENT_YEAR + ':\n' + copyrightErrors.join('\n'));
}

console.log('Footer year 2027: ' + pages + ' HTML pages, ' + changed + ' updated');
