
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const excluded=new Set(['templates','components','docs','scripts','netlify','node_modules','assets','data']);
const files=[];
function walk(dir){
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.'))continue;
  const full=path.join(dir,e.name);
  if(e.isDirectory()){if(!(dir===root&&excluded.has(e.name)))walk(full);}
  else if(e.isFile()&&e.name.endsWith('.html'))files.push(full);
 }
}
walk(root);
function decode(s){
 const names={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',middot:'·',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…',copy:'©',times:'×',deg:'°'};
 return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(all,e)=>{
  if(e[0]==='#'){try{return String.fromCodePoint(e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):parseInt(e.slice(1),10));}catch{return ' ';}}
  return names[e.toLowerCase()]??all;
 });
}
const clean=s=>decode(s.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
function clip(s,n){if(s.length<=n)return s;const cut=s.slice(0,n-1);return cut.slice(0,Math.max(cut.lastIndexOf(' '),Math.floor(n*.7))).trim()+'…';}
function attr(tag,name){
 const m=tag.match(new RegExp('\\b'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27)','i'));
 return m?decode(m[1]??m[2]??''):'';
}
const rebates=JSON.parse(fs.readFileSync(path.join(root,'data/rebates-2027.json'),'utf8'));
const pages=[];
for(const file of files.sort()){
 const rel=path.relative(root,file).split(path.sep).join('/');
 if(['404.html','form-success.html','chat.html'].includes(rel))continue;
 const html=fs.readFileSync(file,'utf8');
 const metas=html.match(/<meta\b[^>]*>/gi)||[];
 const meta=name=>{const t=metas.find(t=>(attr(t,'name')||attr(t,'property')).toLowerCase()===name);return t?attr(t,'content'):'';};
 if(/noindex/i.test(meta('robots')))continue;
 const title=clean((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'');
 const mm=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
 if(!title||!mm)continue;
 const url='/'+rel.replace(/(^|\/)index\.html$/,'$1').replace(/\.html$/,'');
 const main=mm[1].replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|nav|header|footer|noscript|form|button|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 const h1=clean((main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||[])[1]||'');
 const headings=[...main.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi)].map(m=>clip(clean(m[1]),90)).filter(Boolean).slice(0,12);
 const answer=(html.match(/<!--\s*D:answer-box start\s*-->([\s\S]*?)<!--\s*D:answer-box end\s*-->/i)||[])[1]||'';
 const candidates=[],seen=new Set();
 function add(fragment,priority){
  for(const sentence of clean(fragment).split(/(?<=[.!?])\s+(?=[A-Z0-9$])/)){
   const s=sentence.trim();
   if(s.length<35||s.includes('Rebate Atlas currently has no active affiliate partnerships'))continue;
   if(/^(?:Reviewed|Last reviewed|Last updated|Last verified|Updated \d|Updated December|By Paul Paradis\b)/i.test(s))continue;
   if(seen.has(s.toLowerCase()))continue;
   seen.add(s.toLowerCase());
   candidates.push({s:clip(s,320),priority,order:candidates.length});
  }
 }
 add(answer,10);
 for(const m of main.matchAll(/<(p|li|tr)\b[^>]*>([\s\S]*?)<\/\1>/gi)){
  if(m[1]==='li'&&/<li\b/i.test(m[2]))continue;
  const fragment=m[1]==='tr'?m[2].replace(/<\/t[dh]>/gi,' | '):m[2];
  add(fragment,/\$\s?\d|\d+%|\b20\d\d\b/.test(clean(fragment))?3:1);
 }
 const selected=candidates.slice(0,3);
 for(const c of candidates.slice(3).sort((a,b)=>b.priority-a.priority||a.order-b.order)){
  if(selected.length>=10)break;
  selected.push(c);
 }
 selected.sort((a,b)=>a.order-b.order);
 const type=url.startsWith('/utilities/')?'utility':url.startsWith('/tools/')?'tool':url.startsWith('/guides/')?'guide':
  url.startsWith('/states/')?'state':url.startsWith('/categories/')?'category':url.startsWith('/blog/')?'blog':
  /methodology|how-we/.test(url)?'methodology':/metro|cities|locations|-rebates\//.test(url)?'local':'page';

 // Prefer longer state names so West Virginia does not also mark a page as Virginia.
 let headingsAndUrl=(url+' | '+h1+' | '+title).toLowerCase().replace(/[-_/]+/g,' ');
 headingsAndUrl=headingsAndUrl.replace(/washington,?\s+(?:d\s*\.?\s*c\.?|dc)(?![a-z])|district of columbia/g,' district columbia ');
 const states=[];
 for(const s of [...rebates.states].sort((a,b)=>b.name.length-a.name.length)){
  const name=s.code==='DC'?'district columbia':s.name.toLowerCase();
  const re=new RegExp('(?<![a-z])'+name+'(?![a-z])','gi');
  if(re.test(headingsAndUrl)){states.push(s.code);headingsAndUrl=headingsAndUrl.replace(re,' ');}
 }
 if(type==='utility'){
  const slug=url.split('/')[2];
  try{
   const d=JSON.parse(fs.readFileSync(path.join(root,'data','utilities',slug+'.json'),'utf8'));
   const collect=v=>{
    if(typeof v==='string'){const s=rebates.states.find(s=>s.code.toLowerCase()===v.toLowerCase()||s.name.toLowerCase()===v.toLowerCase());if(s&&!states.includes(s.code))states.push(s.code);}
    else if(Array.isArray(v))v.forEach(collect);
    else if(v&&typeof v==='object')collect(v.abbr||v.code||v.name);
   };
   for(const k of ['state','states','state_code','stateCode','primaryState','primary_state'])collect(d[k]);
  }catch{}
 }
 const sources=[];
 for(const m of main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)){
  const href=attr('<a '+m[1]+'>','href');
  if(!/^https:\/\//i.test(href)||/rebateatlas\.org|gumroad|sunpower|mosaic|weedmaps|leafly|dutchie/i.test(href))continue;
  if(/sponsored/i.test(attr('<a '+m[1]+'>','rel')))continue;
  if(/\bra-affiliate-cta\b/.test(attr('<a '+m[1]+'>','class')))continue;
  const label=clean(m[2]);
  if(!label||sources.some(s=>s.url===href))continue;
  sources.push({label:clip(label,70),url:href});
  if(sources.length>=4)break;
 }
 pages.push({url:'https://rebateatlas.org'+url,title,type,states,description:clip(meta('description'),220),headings,facts:selected.map(c=>c.s),sources});
}
pages.sort((a,b)=>a.url.localeCompare(b.url));
const output=JSON.stringify({version:1,pages})+'\n';
fs.writeFileSync(path.join(root,'data/site-index.json'),output);
console.log('Generated data/site-index.json: '+pages.length+' pages, '+Buffer.byteLength(output)+' bytes');
