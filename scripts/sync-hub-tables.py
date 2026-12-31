#!/usr/bin/env python3
"""Synchronize utility amount cells in hub tables to data/rebates-2027.json."""
import argparse, json, re, html, sys
from pathlib import Path
from bs4 import BeautifulSoup

TECHS=['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates']

def clean(s):return ' '.join(str(s).split())
def norm(s):return re.sub(r'[^a-z0-9]+','',str(s).lower())

def choose(cells,state,tech):
 first=clean(cells[0]); second=clean(cells[1]) if len(cells)>1 else ''
 fn=norm(first)
 candidates=[]
 for u in state.get('utilities',[]):
  un=u['name']
  for p in u.get('programs',[]):
   pn=p.get('name','')
   if fn in (norm(un+pn),norm(pn+un)) or (fn==norm(un) and norm(second)==norm(pn)):
    candidates.append((u,p))
 if len(candidates)==1:return candidates[0]
 return None

def amount_for(u,p,state,tech):
 amount=p.get('amount','')
 if not isinstance(amount,str):return amount
 # Keep multi-measure data intact so every technology page agrees with the source.
 return amount


def aliases_for(root,state):
 import importlib.util
 root=Path(root)
 modpath=root/'scripts/compare-utility-amounts.py'
 if not modpath.exists():modpath=Path(__file__).with_name('compare-utility-amounts.py')
 if 'compare_utility_amounts' not in sys.modules:
  spec=importlib.util.spec_from_file_location('compare_utility_amounts',modpath)
  mod=importlib.util.module_from_spec(spec)
  sys.modules['compare_utility_amounts']=mod
  spec.loader.exec_module(mod)
 return sys.modules['compare_utility_amounts']

CACHE={}
ROOT_DEFAULT=Path(__file__).resolve().parents[1]

def checker():
 if 'c' not in CACHE:
  mod=aliases_for(ROOT_DEFAULT,None)
  CACHE['c']=mod.Compare(ROOT_DEFAULT)
 return CACHE['c']

def shorten(s):
 return norm(re.sub(r'\s*\([^)]*\)','',s))

def loose_choose(values,state):
 cells0=re.split(r'\s+[—–-]\s+listed on\s+',values[0])[0]
 found={}
 for u in state.get('utilities',[]):
  aliases={u['name'],re.sub(r'\s*\([^)]*\)','',u['name']).strip()}
  for a in aliases:
   for p in u.get('programs',[]):
    pn=p.get('name','')
    variants={pn,re.sub(r'\s*\([^)]*\)','',pn).strip()}
    for v in variants:
     if norm(cells0)==norm(a+v) or (norm(cells0)==norm(a) and norm(values[1])==norm(v)):
      found[(u['name'],pn)]=(u,p)
 if len(found)==1:return next(iter(found.values()))
 return None

def sync_html(text,state,tech,only=None):
 changes=[]
 def row(m):
  raw=m.group(0)
  soup=BeautifulSoup(raw,'html.parser')
  cells=soup.find_all('td',recursive=True)
  if len(cells)!=5:return raw
  values=[clean(x.get_text(' ',strip=True)) for x in cells]
  chosen=choose(values,state,tech)
  if not chosen:
   # Some utility names were shortened in previously built tables.
   matches=[]
   for u in state.get('utilities',[]):
    aliases=[u['name'],re.sub(r'\s*\([^)]*\)','',u['name'])]
    for a in aliases:
     for p in u.get('programs',[]):
      if norm(values[0])==norm(a+p.get('name','')):
       matches.append((u,p))
   if matches and len({(u['name'],p.get('name')) for u,p in matches})==1:
    chosen=matches[0]
  if not chosen:
   checker()
   chosen=loose_choose(values,state)
  if not chosen:return raw
  u,p=chosen
  key=(state['code'],u['name'],p.get('name'))
  if only is not None and key not in only:return raw
  new=amount_for(u,p,state,tech)
  old=values[2]
  if not new or old==new:return raw
  tds=list(re.finditer(r'(<td\b[^>]*>)(.*?)(</td>)',raw,re.S|re.I))
  if len(tds)!=5:return raw
  cell=tds[2]
  changes.append({'utility':u['name'],'program':p.get('name'),'old':old,'new':new})
  return raw[:cell.start(2)]+html.escape(new,quote=False)+raw[cell.end(2):]
 # Only the main (first) table is the hub rebate table.
 tm=re.search(r'<table\b[^>]*>.*?</table>',text,re.S|re.I)
 if not tm:return text,changes
 table=re.sub(r'<tr\b[^>]*>.*?</tr>',row,tm.group(0),flags=re.S|re.I)
 return text[:tm.start()]+table+text[tm.end():],changes

def load(root):
 d=json.loads((Path(root)/'data/rebates-2027.json').read_text())
 return {s['slug']:s for s in d['states']}

def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
 ap.add_argument('--check',action='store_true')
 ap.add_argument('--selection',help='Optional JSON file limiting changes to listed utility programs')
 a=ap.parse_args()
 global ROOT_DEFAULT
 root=Path(a.root)
 ROOT_DEFAULT=root
 checker()
 states=load(root)
 only=None
 if a.selection:
  only={(x['code'],x['name'],x['program']) for x in json.loads(Path(a.selection).read_text())}
 count=0
 for state,s in states.items():
  for tech in TECHS:
   p=root/tech/state/'index.html'
   if not p.exists():continue
   old=p.read_text()
   new,ch=sync_html(old,s,tech,only)
   count+=len(ch)
   if not a.check and new!=old:p.write_text(new)
 print('Utility table cells', 'different:' if a.check else 'updated:',count)
 if a.check and count:raise SystemExit(1)

if __name__=='__main__':main()
