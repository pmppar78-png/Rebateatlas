#!/usr/bin/env python3
"""Integrate newly published pages into directories, navigation and sitemap.
Run from any directory: python3 scripts/integrate-pages.py
Add multi-state utilities to data/utility-directory.json; otherwise the state
is read from the utility page breadcrumb.
"""
import os,re,json,glob,html,subprocess
from pathlib import Path
from bs4 import BeautifulSoup

ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
esc=lambda s:html.escape(str(s),quote=True)
states=json.loads(Path('data/rebates-2027.json').read_text())['states']
def sname(s):return 'Washington, D.C.' if s['code']=='DC' else s['name']
def write(f,s):
 p=Path(f)
 if not p.exists() or p.read_text()!=s:
  p.parent.mkdir(parents=True,exist_ok=True)
  p.write_text(s)
def files():
 return sorted(f for f in glob.glob('**/*.html',recursive=True) if f.split('/')[0] not in ['node_modules','.git','docs'])
def public(f):
 return not f.startswith(('templates/','components/','docs/','scripts/','netlify/')) and f not in ['404.html','form-success.html']
def url(f):
 return '/'+re.sub(r'\.html$','',re.sub(r'(^|/)index\.html$',r'\1',f))
def block(s,name,content,before):
 start='<!-- '+name+':start -->'
 end='<!-- '+name+':end -->'
 b=start+'\n'+content+'\n'+end
 pat=re.compile(re.escape(start)+r'.*?'+re.escape(end),re.S)
 if pat.search(s):return pat.sub(lambda m:b,s,1)
 pos=s.rfind(before) if before=='</main>' else s.find(before)
 if pos<0:raise RuntimeError('Cannot insert '+name)
 return s[:pos]+b+'\n'+s[pos:]

# Correct links to the canonical District of Columbia page.
for f in files():
 s=Path(f).read_text()
 if '/states/district-of-columbia/' in s:
  write(f,s.replace('/states/district-of-columbia/','/states/washington-d-c/'))

directory=json.loads(Path('data/utility-directory.json').read_text())
known={u['slug']:u for u in directory['pages']}
utilities=[]
for f in sorted(glob.glob('utilities/*/index.html')):
 slug=f.split('/')[1]
 p=BeautifulSoup(Path(f).read_text(),'html.parser')
 u=known.get(slug)
 if not u:
  codes=[]
  manifest=json.loads(Path('data/utility-pages.json').read_text()) if Path('data/utility-pages.json').exists() else {'pages':[]}
  entry=next((x for x in manifest['pages'] if x['slug']==slug),{})
  codes.extend(entry.get('states',[]))
  if not codes:
   for a in p.select('main a[href]'):
    if a.find_parent(class_='breadcrumb'):
     for st in states:
      if a['href']=='/states/'+st['slug']+'/' and st['code'] not in codes:codes.append(st['code'])
  if not codes:raise RuntimeError('Add state information to data/utility-directory.json for '+f)
  crumbs=p.select('.breadcrumb > span:not(.breadcrumb-sep)')
  name=entry.get('name') or (crumbs[-1].get_text(' ',strip=True) if crumbs else p.h1.get_text(' ',strip=True))
  u={'slug':slug,'name':name,'states':codes}
  directory['pages'].append(u)
 utilities.append(dict(u,url='/utilities/'+slug+'/'))
directory['pages'].sort(key=lambda x:x['slug'])
if len(directory['pages'])!=len(known):
 Path('data/utility-directory.json').write_text(json.dumps(directory,indent=2,ensure_ascii=False)+'\n')
utilities.sort(key=lambda x:x['name'].lower())

for st in states:
 us=[u for u in utilities if st['code'] in u['states']]
 if not us:continue
 f='states/'+st['slug']+'/index.html'
 s=Path(f).read_text()
 content='<div class="utility-directory">\n<h3>Utility rebate guides for '+esc(sname(st))+'</h3>\n<ul>\n'
 for u in us:content+='<li><a class="inline-link" href="'+u['url']+'">'+esc(u['name'])+' rebate guide</a></li>\n'
 content+='</ul>\n<p><a class="inline-link" href="/utilities/">Browse utility rebate guides for all states</a></p>\n</div>'
 m=re.search(r'<h2[^>]*>Utility Rebate Programs Serving .*?</h2>',s,re.S)
 if not m:raise RuntimeError('No utility section: '+f)
 nxt=s.find('<h3',m.end())
 if nxt<0:raise RuntimeError('No utility listing: '+f)
 # Insert just before the first utility, after the section introduction.
 marker='utility-directory'
 if '<!-- '+marker+':start -->' in s:
  s=block(s,marker,content,'</main>')
 else:
  s=s[:nxt]+'<!-- '+marker+':start -->\n'+content+'\n<!-- '+marker+':end -->\n'+s[nxt:]
 write(f,s)

ordered=sorted(states,key=sname)
sections=[]
jumps=[]
for st in ordered:
 us=[u for u in utilities if st['code'] in u['states']]
 if not us:continue
 jumps.append('<li><a class="inline-link" href="#'+st['slug']+'">'+esc(sname(st))+'</a></li>')
 sections.append('<h2 id="'+st['slug']+'">'+esc(sname(st))+'</h2>\n<ul>'+''.join(
 '<li><a class="inline-link" href="'+u['url']+'">'+esc(u['name'])+' rebate guide</a></li>' for u in us)+
 '</ul>\n<p><a class="inline-link" href="/states/'+st['slug']+'/">All energy rebates in '+esc(sname(st))+'</a></p>')
missing=[st for st in ordered if not any(st['code'] in u['states'] for u in utilities)]
if missing:
 sections.append('<h2>Find utilities in other states</h2>\n<p>These state guides list the utility and state programs available there:</p>\n<ul>'+''.join(
 '<li><a class="inline-link" href="/states/'+st['slug']+'/">'+esc(sname(st))+' energy rebates</a></li>' for st in missing)+'</ul>')
title='Utility Energy Rebates by State 2027 | Rebate Atlas'
desc='Find electric and gas utility rebate guides by state. Check program rules and eligibility, or use the ZIP code lookup to identify your local utilities.'
site='https://rebateatlas.org/utilities/'
main='''
<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span class="breadcrumb-sep">/</span><span>Utilities</span></nav>
<section class="explainer">
<h1>Utility Energy Rebates by State</h1>
<p class="lead">Choose your electric or gas utility to see its energy efficiency rebates, eligibility rules and official application pages. This directory lists '''+str(len(utilities))+''' utility guides across '''+str(len(set(c for u in utilities for c in u['states'])))+''' jurisdictions.</p>
<p>Updated December 31, 2026. Your bill shows which utility serves your home, or you can <a class="inline-link" href="/zip/">look up utilities by ZIP code</a>. Confirm current funding with the utility before buying equipment.</p>
<ul class="utility-state-jumps">'''+''.join(jumps)+'''</ul>
'''+ '\n'.join(sections)+'''
</section>
'''
schema=[
 {'@context':'https://schema.org','@type':'CollectionPage','name':title,'description':desc,'url':site,'dateModified':'2026-12-31',
 'mainEntity':{'@type':'ItemList','itemListElement':[{'@type':'ListItem','position':i+1,'name':u['name'],'url':'https://rebateatlas.org'+u['url']} for i,u in enumerate(utilities)]}},
 {'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
 {'@type':'ListItem','position':1,'name':'Home','item':'https://rebateatlas.org/'},
 {'@type':'ListItem','position':2,'name':'Utilities','item':site}]}
]
base=Path('utilities/index.html' if Path('utilities/index.html').exists() else 'states/index.html').read_text()
head,rest=base.split('</head>',1)
head=re.sub(r'<script type="application/ld\+json">.*?</script>\s*','',head,flags=re.S)
head=re.sub(r'<title>.*?</title>','<title>'+esc(title)+'</title>',head,flags=re.S)
def meta(m):
 tag=m.group(0)
 key=re.search(r'(?:name|property)="([^"]+)"',tag)
 if not key:return tag
 vals={'description':desc,'og:description':desc,'twitter:description':desc,'og:title':title,'twitter:title':title,'og:url':site}
 if key.group(1) not in vals:return tag
 return re.sub(r'content="[^"]*"',lambda _: 'content="'+esc(vals[key.group(1)])+'"',tag)
head=re.sub(r'<meta\b[^>]*>',meta,head)
head=re.sub(r'<link rel="canonical" href="[^"]*"\s*/?>','<link rel="canonical" href="'+site+'" />',head)
head=head.rstrip()+'\n'+''.join('<script type="application/ld+json">\n'+json.dumps(x,ensure_ascii=False,indent=2)+'\n</script>\n' for x in schema)
start=rest.index('<main');openend=rest.index('>',start)+1;end=rest.index('</main>')
tail=rest[end:]
tail=re.sub(r'<script[^>]*src="/assets/js/tools\.js"[^>]*></script>\s*','',tail)
write('utilities/index.html',head+'</head>'+rest[:openend]+main+tail)

# Prerender the same provider buttons that the shared helper renders.
cfg=json.loads(Path('data/tools/monetize-slots.json').read_text())
contexts=[]
for i,u in enumerate(utilities):
 prefs=[['thumbtack','angi'],['angi','modernize'],['modernize','thumbtack']][i%3]
 contexts.append({'technologies':['hvac','general'],'needs':['quotes'],'state':u['states'][0],'prefer':prefs,'text':'utility energy efficiency'})
node="""const c=require('./assets/js/monetize-slots.js');const cfg=require('./data/tools/monetize-slots.json');
let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.stringify(JSON.parse(s).map(x=>c.select(cfg,x)))));"""
buttons=json.loads(subprocess.check_output(['node','-e',node],input=json.dumps(contexts).encode()))
def render(bs):
 out='<p class="ra-provider-heading">Options for your next step</p><div class="chat-partner-ctas">'
 for b in bs:
  out+='<div class="chat-partner-item"><a class="ra-affiliate-cta" href="'+esc(b['url'])+'" target="_blank" rel="'+esc(b['rel'])+'" data-provider="'+esc(b['id'])+'">'+esc(b['text'])+'</a>'
  if b['affiliate']:out+='<span class="ra-affiliate-label">Affiliate link</span>'
  out+='</div>'
 return out+'</div>'
for u,ctx,bs in zip(utilities,contexts,buttons):
 f='utilities/'+u['slug']+'/index.html'
 s=Path(f).read_text()
 # Remove previous generated section so other explicit provider sections remain intact.
 if 'id="utility-provider-options"' in s:
  s=re.sub(r'<section id="utility-provider-options".*?</section>\n?','',s,flags=re.S)
 if 'data-ra-cta' in s:
  write(f,s);continue
 if not 1<=len(bs)<=2:raise RuntimeError('No provider buttons for '+f)
 provider='<section id="utility-provider-options" class="ra-page-providers ra-provider-options" data-ra-cta data-technologies="hvac,general" data-needs="quotes" data-ra-state="'+esc(u['states'][0])+'" data-prefer="'+','.join(ctx['prefer'])+'" aria-label="Contractor options">'+render(bs)+'</section>\n'
 s=s.replace('</main>',provider+'</main>',1)
 write(f,s)


# Metro directory and reciprocal links to states, utilities and technology hubs.
metro_files=sorted(glob.glob('metro/*/index.html'))
metro_restrictions={
 'bay-area':('CA',r'pge|pg-e|pacific-gas'),
 'san-diego':('CA',r'sdge|sdg-e|san-diego-gas'),
 'los-angeles':('CA',r'ladwp|los-angeles-department'),
 'denver':('CO',r'xcel|public-service-company-of-colorado'),
 'seattle':('WA',r'seattle-city-light'),
 'austin':('TX',r'austin-energy'),
}
def state_of(s):
 p=BeautifulSoup(s,'html.parser')
 for a in p.select('.breadcrumb a[href]'):
  for st in states:
   if a['href']=='/states/'+st['slug']+'/':return st
 return None

hubs=[]
for f in files():
 if not f.startswith(('heat-pump-rebates/','insulation-rebates/','solar-rebates/','water-heater-rebates/','battery-rebates/','ev-charger-rebates/','hubs/')):continue
 s=Path(f).read_text()
 st=next((st for st in states if st['slug'] in Path(f).parts[1:] or Path(f).name==st['slug']+'.html' or Path(f).parent.name.startswith(st['slug']+'-')),None)
 if not st:st=state_of(s)
 if st:hubs.append((f,st['code']))

metros=[]
cfg_partners={x['id']:x for x in json.loads(Path('data/tools/monetize-slots.json').read_text())['partners']}
for f in metro_files:
 slug=f.split('/')[1]
 s=Path(f).read_text()
 st=state_of(s)
 if not st:raise RuntimeError('No state for '+f)
 p=BeautifulSoup(s,'html.parser')
 crumb=p.select('.breadcrumb > span:not(.breadcrumb-sep)')
 name=crumb[-1].get_text(' ',strip=True) if crumb else p.h1.get_text(' ',strip=True)
 desc=p.find('meta',attrs={'name':'description'})
 metros.append(dict(file=f,slug=slug,url=url(f),name=name,state=st,desc=desc.get('content','') if desc else '',h1=p.h1.get_text(' ',strip=True)))

 us=[u for u in utilities if st['code'] in u['states']]
 if slug in metro_restrictions:
  us=[u for u in us if re.search(metro_restrictions[slug][1],u['slug'])]
 hs=[h for h,code in hubs if code==st['code']]
 links=[('/metro/','All metro rebate guides')]
 links += [(u['url'],u['name']+' rebate guide') for u in us]
 for h in hs:
  hp=BeautifulSoup(Path(h).read_text(),'html.parser')
  labels={'heat-pump-rebates':'Heat pump rebates','insulation-rebates':'Insulation rebates','solar-rebates':'Solar rebates','water-heater-rebates':'Water heater rebates'}
  labels_state=st['name'] if len(st['name'].split())<3 else st['code']
  links.append((url(h),labels_state+' '+labels.get(h.split('/')[0], 'rebate guide').lower()))
 content='<section class="explainer"><h2>More rebate guides for '+esc(name)+'</h2><ul>'+''.join(
 '<li><a class="inline-link" href="'+esc(l)+'">'+esc(t)+'</a></li>' for l,t in links)+'</ul></section>'
 # Keep related links before the official sources when possible.
 if '<!-- metro-related:start -->' not in s:
  target=re.search(r'<section[^>]*class="[^"]*official-sources',s)
  if target:s=s[:target.start()]+'<!-- metro-related:start -->\n'+content+'\n<!-- metro-related:end -->\n'+s[target.start():]
 s=block(s,'metro-related',content,'</main>')
 if slug=='denver' and us:
  s=s.replace(' An Xcel Energy Colorado utility page is not on the site yet.','')

 # Convert the original metro buttons to the shared provider helper.
 m=re.search(r'<div\b([^>]*)class="[^"]*chat-partner-ctas[^"]*"([^>]*)>(.*?)</div>\s*</section>',s,re.S)
 # The existing markup is a single line.
 m=re.search(r'<div\b[^>]*class="chat-partner-ctas"[^>]*>.*</div>',s)
 existing=re.search(r'<div\b[^>]*data-ra-metro="1"[^>]*>.*</div>',s)
 target=existing or m
 if not target:raise RuntimeError('No metro provider buttons: '+f)
 ids=re.findall(r'data-provider="([^"]+)"',target.group(0))
 if not ids:
  for a in BeautifulSoup(target.group(0),'html.parser').find_all('a'):
   host=html.unescape(a.get('href',''))
   from urllib.parse import urlparse
   hostname=urlparse(host).hostname or ''
   for pid,part in cfg_partners.items():
    ph=urlparse(part['official_url']).hostname or ''
    if hostname.removeprefix('www.')==ph.removeprefix('www.'):ids.append(pid)
 if not ids:raise RuntimeError('Unknown metro provider: '+f)
 solar='energysage' in ids
 tech='solar,general' if solar else 'general'
 # A separate solar-comparison section retains its solar-specific context.
 attrs='class="ra-provider-options" data-ra-cta data-ra-metro="1" data-technologies="'+tech+'" data-needs="quotes" data-ra-state="'+st['code']+'" data-prefer="'+','.join(ids)+'" data-ra-noheading="1"'
 if solar:attrs+=' data-ra-section="solar" data-context="solar panels and battery storage"'
 ctx={'technologies':tech.split(','),'needs':['quotes'],'state':st['code'],'prefer':ids,'text':'solar panels and battery storage' if solar else p.h1.get_text(' ',strip=True)}
 js="""const c=require('./assets/js/monetize-slots.js');const cfg=require('./data/tools/monetize-slots.json');console.log(JSON.stringify(c.select(cfg,JSON.parse(process.argv[1]))));"""
 bs=json.loads(subprocess.check_output(['node','-e',js,json.dumps(ctx)]))
 if [b['id'] for b in bs[:len(ids)]]!=ids or not 1<=len(bs)<=2:raise RuntimeError('Metro selection changed '+f+str(bs))
 inner=render(bs).replace('<p class="ra-provider-heading">Options for your next step</p>','')
 s=s[:target.start()]+'<div '+attrs+'>'+inner+'</div>'+s[target.end():]
 write(f,s)

 for u in us:
  uf='utilities/'+u['slug']+'/index.html'

for m in metros:
 pass

# Link every state page to its published technology hubs.
hub_labels={
 'heat-pump-rebates':('Heat pumps','categories/heat-pumps.html'),
 'insulation-rebates':('Insulation','categories/insulation-weatherization.html'),
 'solar-rebates':('Solar','categories/solar-panels.html'),
 'water-heater-rebates':('Water heaters','categories/water-heaters.html'),
 'battery-rebates':('Batteries','categories/battery-storage.html'),
 'ev-charger-rebates':('EV chargers','categories/ev-chargers.html'),
}
for st in states:
 hs=sorted(h for h,code in hubs if code==st['code'])
 if not hs:continue
 f='states/'+st['slug']+'/index.html'
 items=[]
 for h in hs:
  label=hub_labels.get(h.split('/')[0],('Rebate guide',''))[0]
  items.append('<li><a class="inline-link" href="'+url(h)+'">'+esc(label)+'</a></li>')
 content='<section class="explainer"><h2>'+esc(sname(st))+' rebates by upgrade</h2><ul>'+''.join(items)+'</ul></section>'
 write(f,block(Path(f).read_text(),'state-hubs',content,'</main>'))

# Each technology category lists the state-specific guides for that upgrade.
for d,(label,cat) in hub_labels.items():
 if not Path(cat).exists():continue
 items=[]
 for st in states:
  h=d+'/'+st['slug']+'/index.html'
  if Path(h).exists():
   items.append('<li><a class="inline-link" href="'+url(h)+'">'+esc(sname(st))+'</a></li>')
 if items:
  content='<section class="explainer"><h2>'+esc(label)+' rebate guides by state</h2><ul>'+''.join(items)+'</ul></section>'
  write(cat,block(Path(cat).read_text(),'category-hubs',content,'</main>'))

# Link each state and utility to its metro guides.
for st in states:
 ms=[m for m in metros if m['state']['code']==st['code']]
 if not ms:continue
 f='states/'+st['slug']+'/index.html'
 content='<section class="explainer"><h2>Local rebate guides in '+esc(sname(st))+'</h2><ul>'+''.join(
 '<li><a class="inline-link" href="'+m['url']+'">'+esc(m['name'])+'</a></li>' for m in ms)+'</ul></section>'
 write(f,block(Path(f).read_text(),'state-metros',content,'</main>'))

for target in [u['url'].strip('/')+'/index.html' for u in utilities]+[h for h,_ in hubs]:
 ms=[]
 for m in metros:
  ms_source=Path(m['file']).read_text()
  part=re.search(r'<!-- metro-related:start -->(.*?)<!-- metro-related:end -->',ms_source,re.S)
  if part and 'href="'+url(target)+'"' in part.group(1):ms.append(m)
 if ms:
  content='<section class="explainer"><h2>Local metro rebate guides</h2><ul>'+''.join(
   '<li><a class="inline-link" href="'+m['url']+'">'+esc(m['name'])+'</a></li>' for m in ms)+'</ul></section>'
  write(target,block(Path(target).read_text(),'related-metros',content,'</main>'))

if metros:
 mt='Metro Home Energy Rebates 2027 | Rebate Atlas'
 md='Find local home energy rebates in major U.S. metropolitan areas, with city programs, utility guides and links to official application information.'
 mu='https://rebateatlas.org/metro/'
 base=Path('metro/index.html' if Path('metro/index.html').exists() else 'states/index.html').read_text()
 head,rest=base.split('</head>',1)
 head=re.sub(r'<script type="application/ld\+json">.*?</script>\s*','',head,flags=re.S)
 head=re.sub(r'<title>.*?</title>','<title>'+esc(mt)+'</title>',head,flags=re.S)
 vals={'description':md,'og:description':md,'twitter:description':md,'og:title':mt,'twitter:title':mt,'og:url':mu}
 def metatag(m):
  tag=m.group(0);key=re.search(r'(?:name|property)="([^"]+)"',tag)
  if key and key.group(1) in vals:return re.sub(r'content="[^"]*"',lambda _: 'content="'+esc(vals[key.group(1)])+'"',tag)
  return tag
 head=re.sub(r'<meta\b[^>]*>',metatag,head)
 head=re.sub(r'<link rel="canonical" href="[^"]*"\s*/?>','<link rel="canonical" href="'+mu+'" />',head)
 ordered_m=sorted(metros,key=lambda m:m['name'])
 sc=[
 {'@context':'https://schema.org','@type':'CollectionPage','name':mt,'description':md,'url':mu,'dateModified':'2026-12-31',
 'mainEntity':{'@type':'ItemList','itemListElement':[{'@type':'ListItem','position':i+1,'name':m['h1'],'url':'https://rebateatlas.org'+m['url']} for i,m in enumerate(ordered_m)]}},
 {'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
 {'@type':'ListItem','position':1,'name':'Home','item':'https://rebateatlas.org/'},
 {'@type':'ListItem','position':2,'name':'Metro areas','item':mu}]}]
 head=head.rstrip()+'\n'+''.join('<script type="application/ld+json">\n'+json.dumps(x,ensure_ascii=False,indent=2)+'\n</script>\n' for x in sc)
 body='<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span class="breadcrumb-sep">/</span><span>Metro areas</span></nav><section class="explainer"><h1>Home Energy Rebates by Metro Area</h1><p class="lead">Choose your metropolitan area to find local programs, see which utilities serve it, and check eligibility before applying.</p><p>Updated December 31, 2026.</p><ul>'
 for m in ordered_m:
  body+='<li><a class="inline-link" href="'+m['url']+'">'+esc(m['name'])+'</a> ('+esc(sname(m['state']))+') — '+esc(m['desc'])+'</li>'
 body+='</ul><p><a class="inline-link" href="/states/">Browse all states</a> or <a class="inline-link" href="/utilities/">browse utility rebate guides</a>.</p></section>'
 start=rest.index('<main');op=rest.index('>',start)+1;end=rest.index('</main>')
 write('metro/index.html',head+'</head>'+rest[:op]+body+rest[end:])

# Shared navigation and footer.
footer_links=[('/utilities/','Utilities'),('/metro/','Metro Areas'),('/zip/','ZIP Lookup'),('/methodology/','Methodology'),('/updates/','Program Change Log'),('/editorial-standards/','Editorial Standards'),('/tracker/map/','HEAR/HOMES Map'),('/es/tools/zip-stacker','Español')]
def exists(link):
 f=link.lstrip('/')+('index.html' if link.endswith('/') else '.html')
 return Path(f).exists()
def addnav(s):
 groups=[
 (r'<nav\b[^>]*\bid="site-nav"[^>]*>.*?</nav>',[('/utilities/','Utilities')],' class="nav-link"'),
 (r'<nav\b[^>]*\bid="mobileMenuDrawer"[^>]*>.*?</nav>',footer_links+[('/tracker/map/','HEAR/HOMES Map'),('/es/tools/zip-stacker','Español')],' class="menu-link"'),
 (r'<nav\b[^>]*\bclass="footer-nav"[^>]*>.*?</nav>',footer_links,'')
 ]
 for pat,links,cl in groups:
  def sub(m):
   body=m.group(0)
   for link,label in links:
    if not exists(link) or 'href="'+link+'"' in body:continue
    a='<a href="'+link+'"'+cl+'>'+label+'</a>'
    mm=re.search(r'<a\b[^>]*href="/states/"[^>]*>.*?</a>',body,re.S)
    if link!='/utilities/':
     mm=re.search(r'<a\b[^>]*href="/utilities/"[^>]*>.*?</a>',body,re.S) or mm
     # Append further footer links before contact.
     if 'class="footer-nav"' in body:
      contact=re.search(r'<a\b[^>]*href="/contact"',body)
      if contact:
       body=body[:contact.start()]+a+'\n      '+body[contact.start():]
       continue
    if mm:body=body[:mm.end()]+'\n      '+a+body[mm.end():]
    else:body=body.replace('</nav>',a+'\n</nav>')
   return body
  s=re.sub(pat,sub,s,flags=re.S)
 return s
for f in files():write(f,addnav(Path(f).read_text()))

# Link new guides from the guides index and the utility directory from states index.
def meta_info(f):
 p=BeautifulSoup(Path(f).read_text(),'html.parser')
 h=p.h1.get_text(' ',strip=True) if p.h1 else (p.title.get_text(' ',strip=True) if p.title else f)
 d=p.find('meta',attrs={'name':'description'})
 return h,d.get('content','') if d else ''
def hrefs(s):
 p=BeautifulSoup(s,'html.parser')
 return [a.get('href','') for a in p.select('main a[href]')]
def normalize(h):
 h=h.replace('https://rebateatlas.org','')
 h=h.split('#')[0].split('?')[0]
 return re.sub(r'\.html$','',re.sub(r'(^|/)index\.html$',r'\1',h))

# Later guide, hub and metro streams are linked from the appropriate directory.
directories=[('guides','guides/index.html'),('utilities',None)]
for idx,patterns,heading in [
 ('guides/index.html',['guides/*.html','guides/*/index.html'],'More rebate guides'),
 ('states/index.html',['cities/*/index.html','cities/*.html','hubs/*/index.html','hubs/*.html','*/ */index.html'],'More rebate guides by location'),
 ('tools/index.html',['tools/*.html','tools/*/index.html'],'More rebate tools')
]:
 if not Path(idx).exists():continue
 s=Path(idx).read_text()
 name='integrated-'+idx.split('/')[0]
 old=re.search(re.escape('<!-- '+name+':start -->')+r'.*?'+re.escape('<!-- '+name+':end -->'),s,re.S)
 prior=hrefs('<main>'+old.group(0)+'</main>') if old else []
 clean=s[:old.start()]+s[old.end():] if old else s
 linked=set(normalize(h) for h in hrefs(clean))
 targets=set(f for f in files() if url(f) in set(normalize(h) for h in prior))
 found=set()
 for pat in patterns:
  if ' ' in pat:continue
  found.update(glob.glob(pat))
 if idx=='states/index.html':
  for d in ['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates','battery-rebates','ev-charger-rebates','metros','locations','tracker/map']:
   found.update(glob.glob(d+'/**/*.html',recursive=True))
 targets.update(found)
 lines=[]
 for f in sorted(targets):
  if f==idx:continue
  p=BeautifulSoup(Path(f).read_text(),'html.parser')
  robots=p.find('meta',attrs={'name':'robots'})
  if robots and 'noindex' in robots.get('content',''):continue
  if url(f) in linked:continue
  h,d=meta_info(f)
  if idx=='states/index.html' and f.split('/')[0] in hub_labels:
   st=next((x for x in states if x['slug']==Path(f).parent.name),None)
   if st:
    h=sname(st)+': '+hub_labels[f.split('/')[0]][0].lower()
    d=''
  lines.append('<li><a class="inline-link" href="'+url(f)+'">'+esc(h)+'</a>'+(' — '+esc(d) if d else '')+'</li>')
 if lines:
  s=block(s,name,'<section class="explainer"><h2>'+heading+'</h2>\n<ul>\n'+'\n'.join(lines)+'\n</ul></section>','</main>')
 elif old:s=clean
 write(idx,s)

s=Path('states/index.html').read_text()
s=block(s,'utility-index-link','<section class="explainer"><h2>Utility rebates by state</h2><p><a class="inline-link" href="/utilities/">Browse utility rebate guides</a> or <a class="inline-link" href="/zip/">find your utility by ZIP code</a>. You can also <a class="inline-link" href="/metro/">browse metro rebate guides</a>.</p></section>','</main>')
write('states/index.html',s)

# Link the HEAR/HOMES map from the related tracker and tools pages.
if Path('tracker/map/index.html').exists():
 for f in ['tools/index.html','blog/homes-hear-program-tracker-2026.html']:
  if Path(f).exists():
   content='<section class="explainer"><h2>HEAR and HOMES status map</h2><p><a class="inline-link" href="/tracker/map/">See the state-by-state HEAR and HOMES status map</a>.</p></section>'
   write(f,block(Path(f).read_text(),'tracker-map-link',content,'</main>'))

# Translate the directory links added to Spanish pages.
translations={
 '/utilities/':('Utilities','Compañías de servicios'),
 '/metro/':('Metro Areas','Áreas metropolitanas'),
 '/zip/':('ZIP Lookup','Buscar por código postal'),
 '/methodology/':('Methodology','Metodología'),
 '/tracker/map/':('HEAR/HOMES Map','Mapa de HEAR y HOMES'),
 '/updates/':('Program Change Log','Registro de cambios'),
 '/editorial-standards/':('Editorial Standards','Estándares editoriales')
}
for f in glob.glob('es/**/*.html',recursive=True):
 content=Path(f).read_text()
 for href,(en,eslabel) in translations.items():
  content=re.sub(r'(<a href="'+re.escape(href)+r'"[^>]*>)'+re.escape(en)+r'(</a>)',lambda m:m.group(1)+eslabel+m.group(2),content)
 write(f,content)

# Keep the ZIP lookup manifest current for every published utility page.
def update_zip_manifest():
 mp=Path('data/utility-pages.json')
 if not mp.exists():return
 manifest=json.loads(mp.read_text())
 have={e['slug'] for e in manifest['pages']}
 zp=Path('data/zip/index.json')
 eia=[x[0] for x in json.loads(zp.read_text()).get('utilities',[])] if zp.exists() else []
 known_names={
  'washington-gas':['Washington Gas'],
  'centerpoint-energy-minnesota':['CenterPoint Energy'],
  'nicor-gas':['Nicor Gas'],
  'spire-missouri':['Spire Missouri'],
  'oklahoma-natural-gas':['Oklahoma Natural Gas'],
  'pge':['Pacific Gas & Electric Co.'],
  'pg-e':['Pacific Gas & Electric Co.'],
  'pacific-gas-electric':['Pacific Gas & Electric Co.'],
  'ladwp':['Los Angeles Department of Water & Power'],
  'sdge':['San Diego Gas & Electric Co'],
  'sdg-e':['San Diego Gas & Electric Co'],
  'seattle-city-light':['City of Seattle - (WA)','Seattle City Light'],
  'xcel-energy-colorado':['Public Service Co of Colorado'],
  'xcel-colorado':['Public Service Co of Colorado'],
  'southern-california-edison':['Southern California Edison Co'],
  'smud':['Sacramento Municipal Utility Dist'],
  'puget-sound-energy':['Puget Sound Energy Inc'],
  'portland-general-electric':['Portland General Electric Co'],
 }
 def norm(v):
  v=re.sub(r'\([^)]*\)',' ',str(v).lower()).replace('&',' and ')
  words=re.sub(r'[^a-z0-9]+',' ',v).split()
  return ' '.join(w for w in words if w not in ['co','company','inc','llc','corp','corporation','the'])
 changed=False
 for u in utilities:
  if u['slug'] in have:continue
  names=list(u.get('eia_names',[]))
  candidates=known_names.get(u['slug'],[])
  matches=[n for n in eia if any(norm(n)==norm(c) for c in candidates)]
  if not names:names=matches
  if not names:
   names=[n for n in eia if norm(n)==norm(u['name'])]
  if not names:
   # Match distinctive western utility identities only when the slug is recognizable.
   patterns=[(r'pge|pg-e|pacific-gas',r'^Pacific Gas'),(r'ladwp|los-angeles-department',r'^Los Angeles Department of Water'),
    (r'sdge|sdg-e|san-diego-gas',r'^San Diego Gas'),(r'seattle-city-light',r'^(City of Seattle|Seattle City Light)'),
    (r'xcel.*col|public-service.*colorado',r'^Public Service Co of Col')]
   for slugpat,namepat in patterns:
    if re.search(slugpat,u['slug']):names=[n for n in eia if re.search(namepat,n)];break
  if not names:
   names=candidates or [u['name']]
   print('Check EIA name in data/utility-pages.json for '+u['slug']+': '+names[0])
  entry={'slug':u['slug'],'name':names[0],'states':u['states']}
  if len(names)>1:entry['aliases']=names[1:]
  manifest['pages'].append(entry);have.add(u['slug']);changed=True
 if changed:write(str(mp),json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
update_zip_manifest()

# Canonical redirects for extensionless pages and retired addresses.
rp=Path('_redirects')
redirects=rp.read_text() if rp.exists() else ''
sources={line.split()[0] for line in redirects.splitlines() if line.strip() and not line.lstrip().startswith('#')}
new_redirects=[]
def redirect(source,target):
 if source not in sources:
  new_redirects.append(source+'  '+target+'  301!')
  sources.add(source)
redirect('/changelog','/updates/')
redirect('/changelog/','/updates/')
for f in files():
 if not public(f):continue
 soup=BeautifulSoup(Path(f).read_text(),'html.parser')
 canonical=soup.find('link',rel='canonical')
 if canonical and canonical.get('href')=='https://rebateatlas.org'+url(f):
  redirect('/'+f,url(f))
if new_redirects:
 write('_redirects',redirects.rstrip()+'\n'+'\n'.join(new_redirects)+'\n')

# Add every published, indexable, self-canonical page to the sitemap.
sm=Path('sitemap.xml').read_text()
existing=set(re.findall(r'<loc>(.*?)</loc>',sm))
added=[]
for f in files():
 if not public(f):continue
 p=BeautifulSoup(Path(f).read_text(),'html.parser')
 robots=p.find('meta',attrs={'name':'robots'})
 if robots and 'noindex' in robots.get('content',''):continue
 can=p.find('link',rel='canonical')
 if not can:continue
 u=can.get('href')
 if u=='https://rebateatlas.org'+url(f) and u not in existing:
  sm=sm.replace('</urlset>','<url><loc>'+esc(u)+'</loc><lastmod>2026-12-31</lastmod><changefreq>weekly</changefreq><priority>0.75</priority></url>\n</urlset>')
  existing.add(u);added.append(u)
# Repair entries written by the earlier version of this generator.
sm=sm.replace("</changef>", "</changefreq>")
import xml.etree.ElementTree as ET
ET.fromstring(sm.encode('utf-8'))
write('sitemap.xml',sm)

# Keep the additional directories reachable without a redirect.
t=Path('netlify.toml').read_text()
for d in ['utilities','zip','methodology','updates','editorial-standards','metro','cities','hubs','heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates','battery-rebates','ev-charger-rebates','metros','locations','tracker/map']:
 if Path(d,'index.html').exists() and 'from = "/'+d+'"' not in t:
  t+='\n[[redirects]]\n  from = "/'+d+'"\n  to = "/'+d+'/index.html"\n  status = 200\n  force = true\n'
write('netlify.toml',t)
# Remove duplicate body disclosures, keeping the disclosure in every footer.
utility_names={u['slug']:u['name'] for u in utilities}
for f in files():
 if not public(f):continue
 content=Path(f).read_text()
 original=content
 if '<main' in content:
  start=content.index('<main');end=content.index('</main>',start)
  body=content[start:end]
  body=re.sub(r'[ \t]*<p\b[^>]*class="affiliate-disclosure"[^>]*>\s*Rebate Atlas currently has no active affiliate partnerships\.\s*See our\s*<a\b[^>]*>.*?</a>\.\s*</p>\n?','',body,flags=re.S)
  if f.startswith('utilities/') and f!='utilities/index.html':
   name=esc(utility_names[f.split('/')[1]])
   body=re.sub(r'(<a\b[^>]*href="/tools/ami-calculator"[^>]*>AMI Income Calculator</a>)\s*(?:&mdash;|—)\s*verify 80% and 150% county income limits',r'\1',body)
   body=re.sub(r'(<a\b[^>]*href="/tools/payback-simulator"[^>]*>Payback Simulator</a>)\s*(?:&mdash;|—)\s*estimate annual bill savings and break-even timeline',r'\1',body)
   body=re.sub(r'(<a\b[^>]*href="/tools/contractor-checklist"[^>]*>Contractor Checklist</a>)\s*(?:&mdash;|—)\s*verify licensing, AHRI certificates, and pre-approval steps',r'\1',body)
   body=body.replace('<span class="status-label">Verified December 31, 2026</span> against official utility and program portals.',
                     '<span class="status-label">Verified December 31, 2026</span>')
   body=body.replace('U.S. Energy Information Administration (EIA), Form EIA-861 (2024 Residential Customer Data) &amp; American Gas Association (AGA) 2024 Statistics Database',
                     'Customer data for '+name+': EIA-861 and American Gas Association (2024)')
   body=body.replace('Checked December 31, 2026 against the official utility and program pages linked in the table.','Checked December 31, 2026.')
   body=body.replace('<span class="status-label">Checked December 31, 2026</span> against the official utility and program pages linked in the table.</p>','<span class="status-label">Checked December 31, 2026</span></p>')
   if f=='utilities/duke-energy-progress/index.html':
    body=body.replace('State overview:','Duke Energy Progress customers, see:')
  content=content[:start]+body+content[end:]
 footer=re.search(r'<footer\b[^>]*>.*?</footer>',content,re.S)
 if footer:
  ft=footer.group(0)
  spanish=bool(re.search(r'<html\b[^>]*lang="es',content,re.I))
  statement='Rebate Atlas no tiene actualmente ninguna afiliación activa.' if spanish else 'Rebate Atlas currently has no active affiliate partnerships.'
  if statement not in BeautifulSoup(ft,'html.parser').get_text(' ',strip=True):
   op=ft.index('>')+1
   ft=ft[:op]+'<p>'+statement+'</p>'+ft[op:]
 if footer:content=content[:footer.start()]+ft+content[footer.end():]
 if content!=original:write(f,content)

print(json.dumps({'utilities':len(utilities),'jurisdictions':len(set(c for u in utilities for c in u['states'])),'sitemap_added':len(added),'sitemap_total':len(existing)}))
