#!/usr/bin/env python3
"""Quote-, state-name-, and number-normalized sentence repeats across tech hubs.
Flags sentences of 7 or more words shared by 2 or more hubs."""
import argparse,json,re,unicodedata
from pathlib import Path
from collections import defaultdict
from bs4 import BeautifulSoup

def scan(root):
 root=Path(root)
 data=json.loads((root/'data/rebates-2027.json').read_text())
 names=set()
 for s in data['states']:
  names.update([s['name'],s['slug']])
 names.update(['Washington, D.C.','Washington DC','Washington D.C.','District of Columbia','D.C.'])
 nr=re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(n) for n in sorted(names,key=len,reverse=True))+r')(?!\w)',re.I)
 owners=defaultdict(set);examples={};pages=0
 for tech in ['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates']:
  for p in sorted((root/tech).glob('*/index.html')):
   pages+=1;slug=tech+'/'+p.parent.name
   soup=BeautifulSoup(p.read_text(),'html.parser')
   main=soup.main or soup.body
   for e in main.select('script,style,nav,header,footer,.status-strip,.byline,.review-notice,.sources-verified'):
    e.decompose()
   for e in main.find_all(['p','li','h2','h3','h4','div','td']):
    if e.name=='div' and e.find(['p','li','div','h2','h3','h4','table','td']):continue
    if e.find_parent(['p','li','td']) and e.name!='li':continue
    if e.name=='li' and e.find_parent('td'):continue
    t=' '.join(e.get_text(' ',strip=True).split())
    if re.match(r'^Tools:',t,re.I) or re.match(r'^(?:Review date:\s*)?(?:Last reviewed|Updated)\b',t,re.I):continue
    if not t:continue
    for sent in re.split(r'(?<=[.!?])\s+(?=[A-Z0-9$"“‘\'(])',t):
     n=unicodedata.normalize('NFKC',sent)
     n=n.translate(str.maketrans({'’':"'",'‘':"'",'“':'"','”':'"','–':'-','—':'-'}))
     n=nr.sub('{NAME}',n)
     n=re.sub(r'\$?\d+(?:[.,]\d+)*(?:\s*%)?', '{N}',n)
     n=n.lower()
     n=n.replace('"','').replace("'","")
     n=re.sub(r'\s+([.,!?;:])',r'\1',n)
     n=' '.join(n.split())
     n=n.strip(' .!?;:"')
     words=re.findall(r"\{name\}|\{n\}|[a-z0-9]+(?:[-'][a-z0-9]+)*",n)
     if len(words)<7:continue
     owners[n].add(slug);examples.setdefault(n,sent)
 rows=[{'normalized':n,'example':examples[n],'hubs':sorted(h),'count':len(h)} for n,h in owners.items() if len(h)>=2]
 rows.sort(key=lambda x:(-x['count'],x['normalized']))
 return {'pages':pages,'shared_sentences':len(rows),'affected_hubs':len(set(h for x in rows for h in x['hubs'])),'repeats':rows}

if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
 ap.add_argument('--json')
 a=ap.parse_args()
 r=scan(a.root)
 if a.json:Path(a.json).write_text(json.dumps(r,indent=2,ensure_ascii=False))
 print('Pages:',r['pages'],'Shared sentences:',r['shared_sentences'],'Affected hubs:',r['affected_hubs'])
 if not a.json:
  for x in r['repeats']:print(x['count'],x['example'],', '.join(x['hubs']))
