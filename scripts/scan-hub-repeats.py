#!/usr/bin/env python3

from pathlib import Path
from bs4 import BeautifulSoup,Comment,NavigableString
from collections import defaultdict,Counter
import re,json,unicodedata

import argparse
ap=argparse.ArgumentParser(description='Find repeated 9+ word sentences across all visible body text of technology hubs.')
ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
ap.add_argument('--json')
args=ap.parse_args()
R=Path(args.root)
techs=['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates']
hubs=sorted(p for t in techs for p in (R/t).glob('*/index.html'))
data=json.loads((R/'data/rebates-2027.json').read_text())
names=set()
for s in data['states']:names.update([s['name'],s['slug'].replace('-',' ')])
names.update(['Washington, D.C.','Washington DC','Washington D.C.','District of Columbia','D.C.'])
nr=re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(n) for n in sorted(names,key=len,reverse=True))+r')(?!\w)',re.I)

def norm(s):
 s=unicodedata.normalize('NFKC',s).translate(str.maketrans({'’':"'",'‘':"'",'“':'"','”':'"','–':'-','—':'-'}))
 s=nr.sub('{name}',s)
 s=re.sub(r'\$?\d+(?:[.,]\d+)*(?:\s*%)?', '{n}',s)
 s=s.lower().replace('"','').replace("'","")
 s=re.sub(r'\s+([.,!?;:])',r'\1',s)
 return ' '.join(s.split()).strip(' .!?;:"')

inline={'a','abbr','b','bdi','bdo','br','cite','code','data','em','i','kbd','mark','q','s','samp','small','span','strong','sub','sup','time','u','var','label'}
groups=defaultdict(lambda:{'hubs':set(),'cats':set(),'example':''})
exact=defaultdict(set)

def category(el):
 chain=[el]+list(el.parents)
 for p in chain:
  nm=getattr(p,'name',None)
  if nm in ['table']:return 'table'
  if nm in ['h1','h2','h3','h4','h5','h6']:return 'heading'
  if nm in ['nav','header','footer']:return nm
 cls=' '.join(' '.join(p.get('class',[]))+' '+str(p.get('id','')) for p in chain if getattr(p,'get',None))
 if 'source' in cls.lower():return 'sources'
 if 'byline' in cls:return 'byline'
 if 'review-notice' in cls:return 'review notice'
 return 'prose'

for p in hubs:
 slug=str(p.relative_to(R).parent)
 soup=BeautifulSoup(p.read_text(),'html.parser')
 body=soup.body
 for e in body.find_all(['script','style','template']):e.decompose()
 blocks=defaultdict(list)
 order=[]
 for node in body.descendants:
  if not isinstance(node,NavigableString) or isinstance(node,Comment):continue
  parent=node.parent
  while parent is not body and parent is not None and parent.name in inline:
   parent=parent.parent
  if parent is None:parent=body
  key=id(parent)
  if key not in blocks:order.append(parent)
  blocks[key].append(str(node))
 for el in order:
  t=' '.join(' '.join(blocks[id(el)]).split())
  for s in re.split(r'(?<=[.!?])\s+',t):
   words=[w for w in s.split() if any(c.isalnum() or c=='$' for c in w)]
   if len(words)<9:continue
   n=norm(s);g=groups[n]
   g['hubs'].add(slug)
   cat=category(el)
   if cat=='prose' and t.startswith('Tools:'):cat='tools'
   g['cats'].add(cat)
   if not g['example']:g['example']=s
   exact[s].add(slug)

rows=[{'count':len(g['hubs']),'categories':sorted(g['cats']),'example':g['example'],'normalized':n,'hubs':sorted(g['hubs'])} for n,g in groups.items() if len(g['hubs'])>1]
rows.sort(key=lambda x:(','.join(x['categories']),-x['count'],x['example']))
if args.json:Path(args.json).write_text(json.dumps({'pages':len(hubs),'repeats':rows},indent=2,ensure_ascii=False))
print('PAGES',len(hubs),'REPEATED GROUPS',len(rows))
print(dict(Counter(','.join(x['categories']) for x in rows)))
if not args.json:
 for x in rows:print(x['count'],x['categories'],x['example'],', '.join(x['hubs']))
