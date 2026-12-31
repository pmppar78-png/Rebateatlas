// Add newly published, indexable metro pages to the sitemap during the build.
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
const smPath=path.join(root,'sitemap.xml');
let sm=fs.readFileSync(smPath,'utf8');
require('./validate-generated.cjs').validateXml(sm,'sitemap.xml');
const existing=new Set([...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]));
const added=[];
const dir=path.join(root,'metro');

function attr(tag,name){
 const m=new RegExp('\\b'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27)','i').exec(tag);
 return m?(m[1]??m[2]):null;
}
if(fs.existsSync(dir)){
 for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  if(!e.isDirectory())continue;
  const file=path.join(dir,e.name,'index.html');
  if(!fs.existsSync(file))continue;
  const html=fs.readFileSync(file,'utf8');
  if(!html.trim())throw new Error('Empty metro page: metro/'+e.name+'/index.html');
  const head=html.split(/<\/head>/i)[0];
  const noindex=[...head.matchAll(/<meta\b[^>]*>/gi)].some(m=>/^(robots|googlebot|bingbot)$/i.test(attr(m[0],'name')||'')&&/noindex/i.test(attr(m[0],'content')||''));
  if(noindex)continue;
  const canonical=[...head.matchAll(/<link\b[^>]*>/gi)].find(m=>/^(canonical)$/i.test(attr(m[0],'rel')||''));
  const u='https://rebateatlas.org/metro/'+e.name+'/';
  if(!canonical||attr(canonical[0],'href')!==u||existing.has(u))continue;
  const entry='<url><loc>'+u.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</loc><lastmod>'+new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'})+'</lastmod><changefreq>weekly</changefreq><priority>0.75</priority></url>\n';
  sm=sm.replace('</urlset>',entry+'</urlset>');
  existing.add(u);added.push(u);
 }
}
require('./validate-generated.cjs').validateXml(sm,'sitemap.xml');
if(added.length)fs.writeFileSync(smPath,sm);
console.log('Metro sitemap entries added: '+added.length+(added.length?' '+added.join(' '):''));
