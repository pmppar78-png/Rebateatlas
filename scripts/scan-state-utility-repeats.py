
#!/usr/bin/env python3
"""Scan body prose on state, utility, and metro pages for repeated sentences."""
import argparse,json,re,unicodedata,collections
from pathlib import Path
from bs4 import BeautifulSoup

def pages(root):
 return sorted(p for d in ['states','utilities','metro'] for p in (root/d).glob('*/index.html'))

def scan(root):
 root=Path(root)
 ps=pages(root)
 data=json.loads((root/'data/rebates-2027.json').read_text())
 names=set()
 for s in data['states']:
  names.add(s['name'])
  names.add(s['slug'].replace('-',' '))
  for u in s.get('utilities',[]):
   if u.get('name'):names.add(u['name'])
 names.update(['District of Columbia','Washington, D.C.','Washington DC','D.C.'])
 utility=root/'data/utility-directory.json'
 soups={}
 for p in ps:
  soup=BeautifulSoup(p.read_text(),'html.parser')
  soups[p]=soup
  h=soup.find('h1')
  if h and p.parent.parent.name in ['utilities','metro']:
   title=' '.join(h.get_text(' ',strip=True).split())
   base=re.split(r'\s+(?:energy\s+)?(?:rebates?|incentives?|savings|programs?)\b|:|\s+[-–—]\s+',title,flags=re.I)[0].strip()
   if len(base)>2:names.add(base)
  if p.parent.parent.name=='metro':
   names.add(p.parent.name.replace('-',' '))
 # Include city names from utility directory records.
 def collect(o):
  if isinstance(o,dict):
   for k,v in o.items():
    if k in ['name','short_name'] and isinstance(v,str) and 2<len(v)<100:names.add(v)
    elif isinstance(v,(dict,list)):collect(v)
  elif isinstance(o,list):
   for v in o:collect(v)
 if utility.exists():collect(json.loads(utility.read_text()))
 nr=re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(n) for n in sorted(names,key=len,reverse=True))+r')(?!\w)',re.I)

 def norm(s):
  s=unicodedata.normalize('NFKC',s).translate(str.maketrans({'’':"'",'‘':"'",'“':'"','”':'"'}))
  s=nr.sub('{name}',s)
  s=re.sub(r'\d+(?:[,.]\d+)*','{n}',s)
  s=s.lower().replace('"','').replace("'","")
  s=re.sub(r'\s+([,.;:!?])',r'\1',s)
  return ' '.join(s.split())

 groups=collections.defaultdict(list)
 excluded=collections.defaultdict(list)
 for p,soup in soups.items():
  f=str(p.relative_to(root))
  main=soup.find('main') or soup.body
  for e in main.select('script,style,noscript,template'):e.decompose()
  for el in main.find_all(['p','li','dd','dt','div','section','blockquote']):
   if el.find_parent(['table','nav','header','footer','h1','h2','h3','h4','h5','h6','aside']):continue
   # Keep only direct content; nested blocks are scanned separately.
   frag=BeautifulSoup(str(el),'html.parser')
   top=frag.find(el.name)
   for child in list(top.find_all(['p','li','dd','dt','div','section','blockquote','ul','ol','table','h1','h2','h3','h4','h5','h6','aside','nav'])):
    if child.parent is not None:child.decompose()
   for br in top.find_all('br'):br.replace_with(' ')
   text=' '.join(top.get_text(' ').split())
   if not text:continue
   marked=BeautifulSoup(str(top),'html.parser')
   for a in marked.find_all('a'):a.replace_with(' [[LINK]] ')
   mt=' '.join(marked.get_text(' ').split())
   chain=[el]+list(el.parents)
   classes=' '.join(' '.join(c.get('class',[]))+' '+str(c.get('id','')) for c in chain if getattr(c,'get',None)).lower()
   source=any(k in classes for k in ['official-sources','source-list','sources-list','citations'])
   sentences=[x.strip() for x in re.split(r'(?<=[.!?])\s+',text) if x.strip()]
   marked_sentences=[x.strip() for x in re.split(r'(?<=[.!?])\s+',mt) if x.strip()]
   for j,s in enumerate(sentences):
    words=[w for w in s.split() if any(c.isalnum() for c in w)]
    if len(words)<9:continue
    n=norm(s)
    item={'file':f,'sentence':s,'tag':el.name}
    skip=''
    if source:skip='sources'
    elif re.match(r'^(?:By Paul Paradis|Last reviewed|Reviewed\b|Updated\b)',s,re.I):skip='byline'
    elif text.startswith('Tools:'):skip='tools'
    elif len(marked_sentences)==len(sentences):
     ms=marked_sentences[j]
     rem=ms.replace('[[LINK]]',' ')
     remaining=[w for w in rem.split() if any(c.isalnum() for c in w)]
     if '[[LINK]]' in ms and (len(remaining)<4 or re.match(r'^(?:See|Sources?|Official sources?|Read more|Learn more|Details|References?)\b.{0,80}$',rem,re.I)):
      skip='citation'
    if not skip and re.match(r'^(?:Sources?|Official sources?)\s*:',s,re.I):skip='sources'
    (excluded if skip else groups)[n].append(item)
 def result(g):
  out=[]
  for n,items in g.items():
   fs=sorted(set(x['file'] for x in items))
   if len(fs)>=2:out.append({'normalized':n,'count':len(fs),'items':items})
  return sorted(out,key=lambda x:(-x['count'],x['normalized']))
 return {'pages':dict(collections.Counter(p.parent.parent.name for p in ps)),'repeats':result(groups),'excluded':result(excluded)}

if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
 ap.add_argument('--json')
 a=ap.parse_args()
 r=scan(a.root)
 if a.json:Path(a.json).write_text(json.dumps(r,indent=2,ensure_ascii=False))
 print('pages',r['pages'])
 print('repeated prose groups',len(r['repeats']),'occurrences',sum(len(x['items']) for x in r['repeats']),'excluded shared groups',len(r['excluded']))
