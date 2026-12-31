// Fail the Netlify build if any published XML, JSON or robots file is malformed.
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
const skip=new Set(['.git','node_modules']);

function validateXml(text,file){
 const stack=[];let roots=0;let i=0;
 const fail=msg=>{const line=text.slice(0,i).split('\n').length;throw new Error(file+': '+msg+' at line '+line);};
 const checkText=t=>{
  const rest=t.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g,m=>{
   if(m[1]==='#'){
    const n=m[2]==='x'?parseInt(m.slice(3,-1),16):parseInt(m.slice(2,-1),10);
    if(!(n===9||n===10||n===13||(n>=32&&n<=0xD7FF)||(n>=0xE000&&n<=0xFFFD)||(n>=0x10000&&n<=0x10FFFF)))fail('invalid character reference '+m);
   }
   return '';
  });
  if(rest.includes('&'))fail('invalid entity');
 };
 if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text))fail('invalid control character');
 text=text.replace(/^\uFEFF/,'');
 while(i<text.length){
  if(text[i]!=='<'){
   let end=text.indexOf('<',i);if(end<0)end=text.length;
   const t=text.slice(i,end);checkText(t);
   if(!stack.length&&t.trim())fail('text outside root element');
   i=end;continue;
  }
  const special=[['<!--','-->'],['<![CDATA[',']]>']].find(([a])=>text.startsWith(a,i));
  if(special){
   const end=text.indexOf(special[1],i+special[0].length);
   if(end<0)fail('unterminated '+special[0]);
   if(special[0]==='<![CDATA['&&!stack.length)fail('CDATA outside root');
   i=end+special[1].length;continue;
  }
  if(text.startsWith('<?',i)){
   const end=text.indexOf('?>',i+2);if(end<0)fail('unterminated processing instruction');
   i=end+2;continue;
  }
  if(text.startsWith('<!',i))fail('unsupported XML declaration');
  const m=/^<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^<>]*?)?)\s*(\/?)>/.exec(text.slice(i));
  if(!m)fail('malformed or truncated tag');
  const [,closing,name,attrs,self]=m;
  if(closing){
   if(attrs.trim()||self)fail('malformed closing tag');
   const open=stack.pop();
   if(open!==name)fail('mismatched closing tag '+name+'; expected '+(open||'none'));
  }else{
   if(!stack.length&&++roots>1)fail('multiple root elements');
   const seen=new Set();let rest=attrs;
   while(rest.trim()){
    const a=/^\s+([A-Za-z_][\w.:-]*)\s*=\s*("[^"<]*"|'[^'<]*')/.exec(rest);
    if(!a)fail('malformed attributes on '+name);
    if(seen.has(a[1]))fail('duplicate attribute '+a[1]);
    seen.add(a[1]);checkText(a[2].slice(1,-1));rest=rest.slice(a[0].length);
   }
   if(!self)stack.push(name);
  }
  i+=m[0].length;
 }
 if(stack.length)fail('unclosed element '+stack[stack.length-1]);
 if(roots!==1)fail('missing root element');
}

if(require.main===module){
 let xml=0,json=0;
 function walk(dir){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
   if(skip.has(e.name))continue;
   const full=path.join(dir,e.name);
   if(e.isDirectory()){walk(full);continue;}
   if(!e.isFile())continue;
   const rel=path.relative(root,full).split(path.sep).join('/');
   if(!/\.(xml|json|webmanifest)$/i.test(e.name))continue;
   const text=fs.readFileSync(full,'utf8');
   if(e.name.toLowerCase().endsWith('.xml')){validateXml(text,rel);xml++;}
   else{try{JSON.parse(text);}catch(err){throw new Error(rel+': '+err.message);}json++;}
  }
 }
 for(const f of ['sitemap.xml','robots.txt']){
  if(!fs.existsSync(path.join(root,f)))throw new Error('Missing '+f);
 }
 const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 if(!/^\s*(?:<\?xml[^>]*>\s*)?<urlset\b[\s\S]*<\/urlset>\s*$/.test(sitemap))throw new Error('sitemap.xml: invalid urlset');
 const robots=fs.readFileSync(path.join(root,'robots.txt'),'utf8');
 const lines=robots.split(/\r?\n/).map(l=>l.replace(/#.*/,'').trim()).filter(Boolean);
 for(const l of lines)if(!/^[A-Za-z-]+\s*:\s*.*$/.test(l))throw new Error('robots.txt: malformed line '+l);
 if(!lines.includes('Sitemap: https://rebateatlas.org/sitemap.xml'))throw new Error('robots.txt: missing sitemap directive');
 walk(root);
 console.log('Validated '+xml+' XML files, '+json+' JSON files and robots.txt');
}
module.exports={validateXml};
