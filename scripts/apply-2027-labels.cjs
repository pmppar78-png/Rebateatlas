// Relabel only Rebate Atlas's own byline and review elements.
// Free text, metadata, JSON-LD, titles, and outside-source dates are not changed.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', 'netlify', 'scripts', 'docs', '.git']);
const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const DATE = MON + '\\s+\\d{1,2},\\s+2026';

function processHTML(input, rel) {
 // Skip scripts, styles, and comments entirely.
 return input.replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<p class="(byline|sources-verified|page-reviewed|verified-line|blog-date|status-item status-verified)"( data-page-reviewed)?>([\s\S]*?)<\/p>|<h2>([\s\S]*?)<\/h2>/gi,
 (all, cls, attr, inner) => {
   if (!cls) {
     return all.replace(new RegExp('^<h2>(Official (?:[A-Za-z ]+ )?Sources) (?:Verified|Checked) (' + DATE + ')</h2>$'), '<h2>$1 as of $2</h2>');
   }
   if (!cls) return all;
   let n = inner;
   if (cls === 'byline') {
     n = inner.replace(new RegExp('(·|\\|)\\s+(?:Last reviewed|Updated|Checked) (' + DATE + ')$'), '$1 Sources as of $2');
     n = n.replace(new RegExp('\\.\\s+(Application steps|Terms|Program comparison|Change log|ZIP lookup data) checked (' + DATE + ')\\.$'), '. $1: sources as of $2.');
   } else if (cls === 'sources-verified') {
     n = inner.replace(new RegExp('^(?:Last verified:|Last reviewed)\\s+(' + DATE + ')\\.'), 'Sources as of $1.');
     n = n.replace(/^Última verificación: (\d{1,2} de [a-záéíóú]+ de 2026)\./, 'Fuentes al $1.');
   } else if (cls === 'page-reviewed') {
     n = inner.replace(new RegExp('^Updated (<time\\b[^>]*>' + DATE + '</time>)$'), 'Sources as of $1');
   } else if (cls === 'verified-line') {
     n = inner.replace(new RegExp('^Program details verified (' + DATE + ')\\.$'), 'Source data as of $1.');
     n = n.replace(new RegExp('^Sources reviewed (' + DATE + ')\\.$'), 'Sources as of $1.');
   } else if (cls === 'blog-date') {
     n = inner.replace(new RegExp('^Last updated: (' + DATE + ')$'), '2027 Edition');
   } else if (cls === 'status-item status-verified') {
     n = inner.replace(new RegExp('^<span class="status-label">(?:Verified|Checked) (' + DATE + ')</span>'), '<span class="status-label">Sources as of $1</span>');
     n = n.replace(new RegExp('^<span class="status-label">([A-Za-z ]+) status checked (' + DATE + ')\\.</span>'), '<span class="status-label">$1 source data as of $2.</span>');
   }
   // A class is not enough if the selected paragraph contains nested paragraphs.
   return '<p class="' + cls + '"' + (attr || '') + '>' + n + '</p>';
 });
}

function run() {
 let changed=0, pages=0;
 function walk(dir) {
   for (const e of fs.readdirSync(dir,{withFileTypes:true})) {
     if (e.name.startsWith('.')) continue;
     const full=path.join(dir,e.name);
     if (e.isDirectory()) {
       if (!(dir===root && skip.has(e.name))) walk(full);
     } else if (e.isFile() && e.name.endsWith('.html')) {
       pages++;
       const a=fs.readFileSync(full,'utf8');
       const b=processHTML(a,path.relative(root,full));
       if(a!==b){fs.writeFileSync(full,b);changed++;}
     }
   }
 }
 walk(root);
 console.log('2027 labels: '+changed+' of '+pages+' HTML pages updated');
}
if(require.main===module) run();
module.exports={processHTML};
