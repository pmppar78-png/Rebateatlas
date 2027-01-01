// Change only Rebate Atlas's own bylines, review labels, and check headings.
// Exact markup is used; outside-source dates, metadata, and JSON-LD are untouched.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', 'netlify', 'scripts', 'docs', '.git']);
const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const D = '(' + MON + '\\s+\\d{1,2},\\s+2026)';
const ES = '(\\d{1,2} de [a-záéíóú]+ de 2026)';
const PROTECTED = /(<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>)/i;

const plain = s => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/&(?!(?:amp|lt|gt|quot|#39|rsquo|nbsp);)/g, '&amp;');
const links = s => [...s.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(m => ({url:m[1],name:plain(m[2]),html:m[0]}));
const host = u => { try { return new URL(u.replace(/&amp;/g,'&')).hostname.replace(/^www\./,''); } catch { return ''; } };

function isPartner(x) {
 const url=x.url||'',name=x.name||'',html=x.html||'';
 if(/\bsponsored\b|ra-affiliate|data-provider=|data-affiliate|affiliate-link/i.test(html))return true;
 if(/thumbtack\.com|angi\.com|homeadvisor\.com|modernize\.com|energysage\.com|solarreviews\.com|amazon\.|amzn\.to|impact\.com|impactradius|sjv\.io|ojrq\.net|7tiv\.net|pxf\.io|awin1\.com|anrdoezrs|dpbolvw|jdoqocy|kqzyfj|tkqlhce|shareasale|skimresources|sovrn|linksynergy|mosaic|sunpower/i.test(url))return true;
 if(/[?&](?:amp;)?(?:irclickid|irgwc|utm_source|subid\d*|clickid|aff(?:iliate)?(?:id)?|tag|ref)=/i.test(url))return true;
 return /\b(?:get (?:free )?quotes?|request (?:a |free )?quotes?|compare quotes)\b|\b(?:Thumbtack|Angi|HomeAdvisor|Modernize|EnergySage|SolarReviews)\b/i.test(name) || /\/go\/|\/out\/|\/redirect\//i.test(url);
}

function processHTML(input, rel, collect) {
 const es = /<html\b[^>]*\blang=["']es/i.test(input) || (rel || '').startsWith('es/');
 const edition = es ? 'Edición 2027' : '2027 Edition';
 const h1 = input.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
 const page = h1 ? h1[1].replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim() : esc(rel || 'Page');
 const records = [];
 const add = (date, label, kind, context, local) => {
   const id = records.length;
   records.push({id,date:plain(date),label,kind,context:context || '',local:!!local});
   return '<!--moved-check-' + id + '-->';
 };
 // Generic labels are tied to this page, never assigned to an arbitrary source.
 const pageLabel = what => page + ' — ' + what;

 let s = input.split(PROTECTED).map((chunk,idx) => {
   if (idx % 2) return chunk;
   chunk = chunk.replace(/<h2>([\s\S]*?)<\/h2>/g, (all,inner) => {
     let m = inner.match(new RegExp('^(Official (?:Washington, D\\.C\\. |[A-Za-z ]+ )?Sources) (?:Verified|Checked) ' + D + '$'));
     if (m) {
       return '<h2>' + m[1] + '</h2>' + add(m[2],pageLabel(es ? 'lista de fuentes' : '“' + m[1] + '” list'),'check','',true);
     }
     m = inner.match(new RegExp('^((?:PG&amp;E|PG&E) residential programs) checked ' + D + '$'));
     if (m) return '<h2>' + m[1] + '</h2>' + add(m[2],pageLabel('“' + m[1] + '” table'),'check','',false);
     return all;
   });

   chunk=chunk.replace(/<caption>(HOMES and HEAR launch status by state), verified ([^<]+)<\/caption>/g,(all,title,date)=>{
     if(!new RegExp('^'+D+'$').test(date))return all;
     return '<caption>'+title+'</caption>'+add(date,pageLabel('launch status table'),'check','<a href="https://www.naseo.org/topics/home-energy-rebates">NASEO Home Energy Rebates tracker</a>',false);
   });

   return chunk.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi, (all,attrs,inner) => {
     if (/<p\b/i.test(inner)) return all;
     const open = '<p' + attrs + '>';
     let marker = '';
     let second = '';
     let n = inner;
     let m;
     const record = (date,what,kind,context,local) => {
       const mk=add(date,pageLabel(what),kind,context,local);
       if (!marker) marker=mk; else second += mk;
     };
     const cls=(attrs.match(/^\s+class="([^"]+)"(?:\s+data-page-reviewed)?$/) || [])[1];

     if (cls === 'byline') {
       m=inner.match(new RegExp('^(.*?)(·|\\|)\\s+(?:Last reviewed|Updated|Checked) ' + D + '$'));
       if(m) {
         n=m[1]+m[2]+' '+edition;
         record(m[3],es?'fecha de la página':'page byline','byline','',false);
       } else {
         m=inner.match(new RegExp('^(.*\\.\\s+)(Application steps|Terms|Program comparison|Change log|ZIP lookup data) checked ' + D + '\\.$'));
         if(m) {
           n=m[1]+m[2]+': '+edition+'.';
           record(m[3],m[2].toLowerCase(),'byline','',false);
         }
       }
     } else if (cls === 'blog-date') {
       m=inner.match(new RegExp('^Last updated:\\s+' + D + '$'));
       if(m){n=edition;record(m[1],'page byline','byline','',false);}
     } else if (cls === 'page-reviewed') {
       m=inner.match(new RegExp('^Updated (<time\\b[^>]*>' + D.slice(1,-1) + '</time>)$'));
       if(m){n=edition;record(m[1],es?'fecha de la página':'page byline','byline','',false);}
     } else if (cls === 'verified-line') {
       m=inner.match(new RegExp('^(Program details verified|Sources reviewed) ' + D + '\\.$'));
       if(m){
         n=m[1]==='Program details verified' ? edition+'.' : '';
         if(m[1]==='Program details verified') record(m[2],'program details','byline','',false);
         else {n='Sources for this methodology.';record(m[2],'methodology sources','check','',false);}
       }
     } else if (cls === 'status-item status-verified') {
       m=inner.match(/^<span class="status-label">([\s\S]*?)<\/span>([\s\S]*)$/);
       if(m){
         const label=m[1], rest=m[2];
         const bare=label.match(new RegExp('^(?:Verified|Checked) ' + D + '$'));
         const state=label.match(new RegExp('^([A-Za-z ]+) status checked ' + D + '\\.$'));
         const other=label.match(new RegExp('^(.+?) (verified|checked) ' + D + '(?: on ([^<>]+?))?\\.$'));
         if(bare){
           n='<span class="status-label">'+edition+'</span>'+rest;
           record(bare[1],'utility summary','check',rest,false);
         } else if(state){
           n='<span class="status-label">'+state[1]+' program status.</span>'+rest;
           record(state[2],state[1]+' program status','check',rest,false);
         } else if(other && !/[<>]/.test(other[1])){
           const src=other[4] ? ' on '+other[4] : '';
           n='<span class="status-label">'+other[1]+(other[4]?' — '+(other[4].includes(' and ')?'sources: ':'source: ')+other[4]:'')+'.</span>'+rest;
           record(other[3],other[1],'check',other[4] || rest,false);
         }
       }
     } else if (cls === 'sources-verified') {
       m=inner.match(new RegExp('^(Last verified:|Last reviewed)\\s+' + D + '\\.'));
       const spanish=inner.match(new RegExp('^Última verificación: ' + ES + '\\.'));
       const lead=inner.match(new RegExp('^(Checked|Verified|Status verified) ' + D + '\\s+(against|directly on|directly from|on|from|via)\\s+'));
       const figures=inner.match(new RegExp('^Every figure above was verified on ' + D + '\\s+directly from\\s+'));
       if(m || spanish){
         const hit=m||spanish;
         const date=m?m[2]:spanish[1];
         const rest=inner.slice(hit[0].length);
         // Standalone source-list labels are page-level edition labels.
         // Where the paragraph continues with other information, remove only the date label.
         n=rest.trim() ? rest.replace(/^\s+/,'') : edition+'.';
         record(date,es?'lista de fuentes':'source list','check','',true);
       } else if(lead || figures){
         const date=lead?lead[2]:figures[1];
         const hit=lead||figures;
         const rest=inner.slice(hit[0].length);
         n=(figures?'Sources for the figures above: ':'Sources: ')+rest;
         record(date,figures?'figures on this page':'source list','check',plain(rest),true);
       }
       const law=n.match(new RegExp('^([\\s\\S]*?The net metering description on this page follows ([^,]+)), checked ' + D + '\\.([\\s\\S]*)$'));
       if(law){
         n=law[1]+'.'+law[4];
         record(law[3],law[2],'check',law[2],true);
       }
     } else if (attrs === '') {
       m=inner.match(new RegExp('^(<em>)(Last verified:|Reviewed|Checked) ' + D + '\\.</em>$'));
       if(m){
         n='<em>'+edition+'</em>';
         record(m[3],es?'fecha de la página':'page byline','byline','',false);
       } else if((m=inner.match(new RegExp('^<strong>(Last Reviewed:|Last Updated:)</strong>\\s*' + D + '$')))){
         n='<strong>'+edition+'</strong>';
         record(m[2],'page byline','byline','',false);
       } else if(es && (m=inner.match(new RegExp('^<em>Verificado el ' + ES + '\\.</em>$')))){
         n='<em>Edición 2027</em>';
         record(m[1],'fecha de la página','byline','',false);
       } else if(es && (m=inner.match(new RegExp('^<em>([\\s\\S]*?)(?: Verificado el ' + ES + ')\\.</em>$')))){
         n='<em>'+m[1]+' Edición 2027.</em>';
         record(m[2],'límites de ingreso de HUD','byline','HUD',false);
       } else if(es && (m=inner.match(new RegExp('^<em>Precios de energía (?:verificados el|al) ' + ES + '\\.</em>$')))){
         n='<em>Precios de energía de EIA. Edición 2027.</em>';
         record(m[1],'precios de energía de EIA','check','EIA',false);
       } else if(es && (m=inner.match(new RegExp('^<em>Estado de los programas y fuentes (?:verificados el|al) ' + ES + '\\.</em>$')))){
         n='<em>Edición 2027</em>';
         record(m[1],'estado de los programas y fuentes','check','',false);
       } else if((m=inner.match(new RegExp('^(Sources checked|Consumer help checked) ' + D + ':\\s+')))){
         n=(m[1]==='Sources checked'?'Sources: ':'Consumer help sources: ')+inner.slice(m[0].length);
         record(m[2],m[1]==='Sources checked'?'sources':'consumer help','check',inner,true);
       }
     } else if (attrs === ' style="margin:0 0 6px;"') {
       m=inner.match(new RegExp('^<strong>Reviewed ' + D + '\\.</strong>$'));
       const sp=inner.match(new RegExp('^<strong>Revisado el ' + ES + '\\.</strong>$'));
       if(m||sp){
         n='<strong>'+edition+'</strong>';
         record((m||sp)[1],es?'nota inicial':'opening note','byline','',false);
       }
     } else if (attrs === ' style="margin:0;"') {
       m=inner.match(new RegExp('^(?:Checked ' + D + ':|<strong>Reviewed ' + D + ':</strong>)\\s+'));
       if(m){
         const date=m[1]||m[2];
         n=inner.slice(m[0].length);
         n=n.replace(/^[a-z]/,c=>c.toUpperCase());
         record(date,'opening note','check',n,false);
       }
     }
     if(!marker && attrs===''){
       let x;
       if((x=inner.match(new RegExp('^<em>(Income limits: HUD FY2026, effective May 1, 2026\\.) Checked '+D+'\\.</em>$')))){
         n='<em>'+x[1]+'</em>';
         record(x[2],'HUD income limits','check','HUD',false);
       }else if((x=inner.match(new RegExp('^<em>(Energy prices|Program status, rebate caps and energy prices|Program status and sources) checked '+D+'\\.</em>$')))){
         n='<em>'+edition+'</em>';
         record(x[2],x[1].toLowerCase(),'check',x[1]==='Energy prices'?'EIA':'',false);
       }else if((rel==='metro/index.html' || rel==='utilities/index.html') && (x=inner.match(new RegExp('^Updated '+D+'\\.')))){
         const rest=inner.slice(x[0].length).trim();
         n=rest || edition+'.';
         record(x[1],'page byline','byline','',false);
       }else if(rel==='blog/homes-hear-program-tracker-2026.html' && (x=inner.match(new RegExp('^Status as verified on '+D+' against ')))){
         n='Sources for this status: '+inner.slice(x[0].length);
         const first=inner.match(/<a\b[^>]*href="https:\/\/www\.naseo\.org\/topics\/home-energy-rebates"[^>]*>[\s\S]*?<\/a>/);
         record(x[1],'launch status','check',first?first[0]:'',false);
       }
     }
     if(!marker)return all;
     return open+n+'</p>'+marker+second;
   });
 }).join("");

 if(!records.length)return input;

 // Locate existing source lists, ignoring scripts and comments.
 function visibleRanges(text) {
   const ranges=[];let pos=0;
   for(const [i,c] of text.split(PROTECTED).entries()){
     if(i%2===0)ranges.push([pos,pos+c.length]);
     pos+=c.length;
   }
   return ranges;
 }
 const isVisible=(text,pos)=>visibleRanges(text).some(r=>pos>=r[0]&&pos<r[1]);

 function listAfter(text,start,limit) {
   const tail=text.slice(start,Math.min(text.length,limit===undefined?start+5000:limit));
   const stop=tail.search(/<h[1-3]\b|<\/section>|<\/main>|<footer\b/i);
   const area=stop<0?tail:tail.slice(0,stop);
   const m=area.match(/<(ul|ol)\b[^>]*>/i);
   if(!m)return null;
   const a=start+m.index;
   const tag=m[1].toLowerCase();
   const end=text.indexOf('</'+tag+'>',a+m[0].length);
   if(end<0)return null;
   return {start:a,openEnd:a+m[0].length,end,tag};
 }

 function sourceLists(text) {
   const found=[];
   for(const m of text.matchAll(/<h([2-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)){
     if(!isVisible(text,m.index))continue;
     const title=plain(m[2]);
     if(!/^(?:official\b.*\bsources\b|sources\b|references\b|our sources\b|fuentes\b|where these income lines come from\b|where the prices come from\b|de dónde salen\b|dónde verificar\b|verified .* sources\b)/i.test(title))continue;
     const a=m.index+m[0].length;
     const l=listAfter(text,a);
     const rest=text.slice(a);
     const stop=rest.search(/<h[1-3]\b|<\/section>|<\/main>|<footer\b/i);
     found.push({head:m.index,after:a,list:l,end:stop<0?text.length:a+stop,official:/official-sources/.test(text.slice(Math.max(0,m.index-200),m.index))});
   }
   return found;
 }

 for(const r of records){
   const lists=sourceLists(s);
   let target=null;
   const marker='<!--moved-check-'+r.id+'-->';
   const pos=s.indexOf(marker);

   if(r.local){
     // Heading directly followed by its source heading marker.
     const before=s.slice(0,pos);
     const hm=before.match(/<h2\b[^>]*>[\s\S]*?<\/h2>(?:<!--moved-check-\d+-->)*$/);
     if(hm){
       target=lists.find(l=>l.head===hm.index)||null;
     } else {
       target=lists.find(l=>l.head<pos && pos<=l.end+200 && pos>l.head) || null;
       if(target){
         const between=s.slice(target.head,pos);
         if(/<\/section>/.test(between))target=null;
       }
     }
   }

   // Identify one specific source only when the original check names it.
   const own=links(r.context);
   const context=plain(r.context);
   let matched=[];
   const ordered=target?[target,...lists.filter(l=>l!==target)]:[...lists].sort((a,b)=>Number(b.official)-Number(a.official));

   if(own.length===1 || own.length>1){
     // Multiple cited sources: find a single source only if all links point to it.
     const unique=[...new Set(own.map(x=>x.url))];
     if(unique.length===1){
       for(const l of ordered){
         if(!l.list)continue;
         for(const li of s.slice(l.list.openEnd,l.list.end).matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/gi)){
           const ls=links(li[0]);
           if(ls.length===1 && ls[0].url===own[0].url){
             matched.push({l,index:l.list.openEnd+li.index,li:li[0]});
           }
         }
         if(matched.length)break;
       }
     }
   } else if(context){
     // Named sources match only when the source entry has the same name.
     const c=context.toLowerCase().replace(/\.$/,'').replace(/^the\s+/,'').replace(/\s+pages?$/,'').trim();
     for(const l of ordered){
       if(!l.list)continue;
       const hits=[];
       for(const li of s.slice(l.list.openEnd,l.list.end).matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/gi)){
         const ls=links(li[0]);
         if(ls.length===1 && ls[0].name.toLowerCase()===c){
           hits.push({l,index:l.list.openEnd+li.index,li:li[0]});
         }
       }
       if(hits.length===1){matched=hits;break;}
     }
   }

   matched=matched.filter(hit=>!links(hit.li).some(x=>isPartner(x)));

   const dateText=es?'fecha original de consulta '+r.date:'original check date '+r.date;
   let insertion, where;
   if(matched.length){
     const hit=matched[0];
     const short=r.label.startsWith(page+' — ')?r.label.slice(page.length+3):r.label;
     insertion=' <span class="source-check-date">('+short+': '+dateText+'.)</span>';
     where=hit.index+hit.li.lastIndexOf('</li>');
     r.destination='specific source entry';
   
    }else{
      let l=target || [...lists].sort((a,b)=>Number(b.official)-Number(a.official))[0] || null;
      const unique=[];
      for(const x of own)if(!unique.some(y=>y.url===x.url))unique.push(x);
      const named=[];
      if(unique.length){
        for(const x of unique)named.push({html:x.html,text:x.name,url:x.url});
      }else if(context && !/[<>]/.test(r.context) && context.length<240 && !/ — opening note$/.test(r.label)){
        let c=context.replace(/[.]\s*$/,'');
        let parts=[c];
        // These phrases describe one provider's website or group of pages.
        const single=/^(?:Duke Energy Indiana's|LG&E and KU's)\b/i.test(c);
        if(!single){
          parts=c.split(/\s*;\s*|,\s*(?:and\s+)?|\s+(?:and|y)\s+/i).map(x=>x.trim()).filter(Boolean);
        }
        for(const part of parts)named.push({html:esc(part),text:part,url:''});
      }

      const dateNote=' <span class="source-check-date">('+(es?'consultado el ':'checked ')+r.date+')</span>';
      let entry='';
      const allowed=named.filter(x=>!isPartner({url:x.url,name:x.text,html:x.html}));
      for(const x of allowed){
        // Reuse a date already present directly on this exact cited source.
        if(x.url){
          const existing=lists.some(source=>{
            const area=source.list?s.slice(source.list.openEnd,source.list.end):s.slice(source.after,source.end);
            for(const m of area.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/gi)){
              if(m[1]!==x.url)continue;
              const next=area.slice(m.index+m[0].length,m.index+m[0].length+160);
              if(/^\s*(?:<span class="source-check-date">|\((?:checked|consultado el))/.test(next)&&next.split(/<\/li>|<\/span>|\.\s/)[0].includes(r.date))return true;
            }
            return false;
          });
          if(existing)continue;
        }
        const item='<li class="source-named-check">'+x.html+dateNote+'</li>';
        if(!s.includes(item)&&!entry.includes(item))entry+=item;
      }

      if(!entry){
        // The page's replacement sentence is already dateless. Do not spread a date.
        r.destination=allowed.length?'already recorded':'dateless fallback';
        continue;
      }
      if(l && l.list){
        where=l.list.end;insertion=entry;
        r.destination='separate source-list entry';
      }else if(l){
        where=l.end;insertion='<ul>'+entry+'</ul>\n';
        r.destination='source section';
      }else{
        const existing=s.indexOf('<section class="source-check-dates"');
        if(existing>=0){
          where=s.indexOf('</ul>',existing);insertion=entry;
        }else{
          const article=s.lastIndexOf('</article>');
          const main=s.lastIndexOf('</main>');
          where=article>=0?article:main>=0?main:(s.lastIndexOf('<footer')>=0?s.lastIndexOf('<footer'):s.lastIndexOf('</body>'));
          if(where<0)throw new Error('No visible destination for check date in '+rel);
          insertion='<section class="source-check-dates"><h2>'+(es?'Fuentes':'Sources')+'</h2><ul>'+entry+'</ul></section>\n';
        }
        r.destination='new source-date section';
      }
    }
s=s.slice(0,where)+insertion+s.slice(where);
 }
 s=s.replace(/<!--moved-check-\d+-->/g,'');
 if(collect)collect.push(...records.map(({id,date,label,kind,destination,context})=>({date,label,kind,destination,context:plain(context)})));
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
module.exports={processHTML};
