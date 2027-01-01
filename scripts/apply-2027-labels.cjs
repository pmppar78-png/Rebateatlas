// Apply dateless 2027 edition labels and current-year wording to published pages.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', 'netlify', 'scripts', 'docs', '.git']);
const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\\.?';
const DATE = '(?:' + MON + '\\s+(?:\\d{1,2}(?:st|nd|rd|th)?\\s*,?\\s*)?2026|2026-\\d{2}-\\d{2})';

const special = [
 ['The most recent review of all state pages was on December 31, 2026.', 'The state pages are included in the 2027 Edition.'],
 ['The checked date at the top of this page is December 31, 2026, the day the entries below were compared with the linked sources.', 'This page is part of the 2027 Edition; the entries below list the official sources used for comparison.'],
 ['As checked Dec 31, 2026, ', 'For 2027 planning, '],
];

const siteYears = [
 [/official application steps for 2026 and 2027/g, 'official application steps for 2027'],
 [/\b(Rebates)(?:\s+|\s*\()2026(?:–|&ndash;|-)2027\)?/g, '$1 2027'],
 [/\b(residential (?:energy )?rebates for) 2026(?:–|&ndash;|-)2027/gi, '$1 2027'],
 [/\bVerified 2026(?:–|&ndash;|-)2027\b/g, '2027 Edition:'],
 [/\b(APS|PG&amp;E|PG&E|PNM|SCE|SDG&amp;E|SDG&E|SoCalGas|Southwest Gas Arizona) Rebates 2026:/g, '$1 Rebates 2027:'],
 [/Salt River Project \(SRP\) Home Rebates for 2026 and 2027/g, 'Salt River Project (SRP) Home Rebates for 2027'],
 [/San Diego Gas (&amp;|&) Electric \(SDG(&amp;|&)E\) Rebates in 2026/g, 'San Diego Gas $1 Electric (SDG$2E) Rebates in 2027'],
 [/Southern California Gas \(SoCalGas\) Rebates for 2026/g, 'Southern California Gas (SoCalGas) Rebates for 2027'],
 [/which 2026 and 2027 rebate deadlines apply/g, 'which 2027 rebate deadlines apply'],
];

function external(before, verb) {
 const b = before.slice(-100);
 if (/revised/i.test(verb)) return true;
 if (/^updated$/i.test(verb.replace(/^last\s+/i, '')) &&
     /(?:HOMES(?: list)?|HEAR(?: list)?|NASEO[^.;]{0,70}|HUD[^.;]{0,40}|CMS[^.;]{0,40}|Medicare[^.;]{0,40}|NIH[^.;]{0,40}|tracker\s*\((?:last\s*)?|list)\s*$/i.test(b)) return true;
 return false;
}

function transform(text, rel) {
 if (!text.includes('2026')) return text;
 let s = text;
 for (const [a,b] of special) s = s.split(a).join(b);

 s = s.replace(/\b(As|as) verified on\s+/g, '$&');
 s = s.replace(/\b(as|As) (verified|checked|reviewed) on\s+(?=(?:January|February|March|April|May|June|July|August|September|October|November|December|Dec))/g, '$1 $2 ');

 const verbs = '(?:last\\s+)?(?:verified|checked|updated|reviewed|reread|rechecked|re-checked|accessed|revised)';
 // Parenthetical review notes: keep the surrounding source/data label.
 s = s.replace(new RegExp('\\s*\\((?:' + verbs + ')\\s*:?\\s*(?:on\\s+)?' + DATE + '\\)', 'gi'), '');
 s = s.replace(new RegExp(';\\s*(?:' + verbs + ')\\s*:?\\s*(?:on\\s+)?' + DATE + '(?=\\))', 'gi'), '');

 const re = new RegExp('\\b(' + verbs + ')(\\s*:)?\\s*(?:on\\s+)?(' + DATE + ')', 'gi');
 s = s.replace(re, (all, verb, colon, date, off, whole) => {
   const before = whole.slice(0, off);
   if (external(before, verb)) return all;
   const lower = verb === verb.toLowerCase();
   const passive = /\b(?:was|were|is|are|been|be|as|As)\s+$/.test(before);
   if (passive) {
     // "status as verified on DATE against" -> "status as reviewed for 2027 against"
     return 'reviewed for 2027';
   }
   if (/accessed/i.test(verb)) return lower ? '2027 Edition' : '2027 Edition';
   // Headings such as "Official Sources Checked December 31, 2026"
   const heading = /(?:Sources|Source|Data|Prices|Rates|Programs|Program|Table)\s+$/i.test(before);
   if (heading && !colon) return (lower ? 'reviewed for 2027' : 'Reviewed for 2027');
   return (lower && !/^\s*$/.test(before) ? 'reviewed for 2027' : 'Reviewed for 2027');
 });

 s = s.replace(/\b(?:Verificado|Revisado|Actualizado|Comprobado)\s+(?:el\s+)?\d{1,2}\s+de\s+[a-z]+\s+de\s+2026/gi, 'Revisado para 2027');

 for (const [a,b] of siteYears) s = s.replace(a,b);
 return s;
}

function processHTML(input, rel) {
 input = input.replace(new RegExp('<(strong|b|em)>\\s*((?:last\\s+)?(?:verified|checked|updated|reviewed))\\s*:?\\s*</\\1>\\s*(?:on\\s+)?' + DATE, 'gi'), '<$1>2027 Edition</$1>');
 let s = input.replace(/\b((?:last\s+)?(?:verified|checked|updated|reviewed|accessed))\s*:?\s*(?:on\s+)?<time\b[^>]*>((?:[^<]*2026[^<]*))<\/time>/gi, '$1 $2');
 s = s.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<[^>]+>|[^<]+/gi, token => {
   if (/^<script\b/i.test(token)) {
     const m = token.match(/^(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script\s*>)$/i);
     if (!m) return token;
     try { JSON.parse(m[2]); } catch { return token; }
     let lastKey = '';
     const out = m[2].replace(/"(?:\\.|[^"\\])*"/g, (lit, off, whole) => {
       const rest = whole.slice(off + lit.length);
       const value = JSON.parse(lit);
       if (/^\s*:/.test(rest)) { lastKey = value; return lit; }
       if (/^(?:url|@id|sameAs|datePublished|dateModified|dateCreated|uploadDate|image|logo|item)$/i.test(lastKey) || /^https?:\/\//.test(value)) return lit;
       const n = transform(value, rel);
       return n === value ? lit : JSON.stringify(n).replace(/</g, '\\u003c');
     });
     return m[1] + out + m[3];
   }
   if (/^<style\b|^<!--/i.test(token)) return token;
   if (token.startsWith('<')) {
     if (/^<meta\b/i.test(token) && /(?:name|property)=["'](?:description|og:title|og:description|twitter:title|twitter:description)["']/i.test(token)) {
       return token.replace(/(\bcontent=")([^"]*)(")/i, (_,a,b,c) => a + transform(b,rel) + c);
     }
     return token;
   }
   return transform(token,rel);
 });
 return s;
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
module.exports={transform,processHTML};
