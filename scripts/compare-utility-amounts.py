#!/usr/bin/env python3
"""Compare hub/state utility dollar amounts against /utilities/<slug>/ pages,
and compare each hub's table with its own prose."""
import argparse, json, re
from pathlib import Path
from collections import defaultdict
from bs4 import BeautifulSoup

MONEY=re.compile(r'\$(\d[\d,]*(?:\.\d+)?)')
CATS=[
 ('water',r'water[ -]heaters?|\bHPWHs?\b'),
 ('thermostat',r'thermostats?'),
 ('insulation',r'insulation|air[ -]sealing|weatherization'),
 ('duct',r'duct(?:work|s)? sealing|duct sealing'),
 ('windows',r'\bwindows?\b'),
 ('solar',r'\bsolar\b|photovoltaic'),
 ('battery',r'batter(?:y|ies)'),
 ('ev',r'\bEV\b|electric vehicles?'),
 ('furnace',r'\bfurnaces?\b|\bboilers?\b'),
 ('ac',r'central air|air[ -]conditioners?|\bA/C\b|\bcentral AC\b'),
 ('heat',r'heat[ -]pumps?|\bHVAC\b|mini[ -]splits?|ductless|heating and cooling|heating & cooling'),
]
CR=re.compile('|'.join('(?P<'+c+'>'+p+')' for c,p in CATS),re.I)
EXTRA={
'peco':['PECO'],'ppl-electric':['PPL'],'duquesne-light':['Duquesne'],
'chugach-electric':['Chugach'],'oppd':['OPPD','Omaha Public Power District'],
'duke-energy-indiana':['Duke Energy'],'duke-energy-florida':['Duke Energy'],
'aps':['APS'],'srp':['SRP'],'tep':['TEP'],'fpl':['FPL','Florida Power and Light'],
'pge':['PG&E','Pacific Gas and Electric'],'sce':['SCE'],'sdge':['SDG&E'],
'ladwp':['LADWP'],'smud':['SMUD'],'con-edison':['Con Edison','ConEd'],
'bge':['BGE','Baltimore Gas and Electric'],'pseg':['PSE&G','PSEG'],
'pseg-long-island':['PSEG Long Island'],'lge-ku':['LG&E'],'oge':['OG&E'],
'delmarva-power-de':['Delmarva Power','Delmarva'],'pepco-dc':['Pepco'],'pepco-md':['Pepco'],
'firstenergy-pa':['FirstEnergy'],'ugi-utilities':['UGI'],
'centerpoint-energy-houston':['CenterPoint'],'centerpoint-energy-minnesota':['CenterPoint'],
'xcel-energy-colorado':['Xcel Energy','Xcel'],'xcel-energy-minnesota':['Xcel Energy','Xcel'],
}
FED=re.compile(r'\bHEAR\b|\bHOMES\b|\bIRS\b|\b25[CD]\b|\b30C\b|federal|\bAMI\b|area median|Weatherization Assistance|\bWAP\b',re.I)

def clean(x): return ' '.join(str(x).replace('\xa0',' ').split())
def txt(e): return clean(e.get_text(' ',strip=True))
def value(s):
 f=float(s.rstrip(',').replace(',',''))
 return str(int(f)) if f.is_integer() else str(f)
def sentences(t): return re.split(r'(?<=[.!?])\s+(?=[A-Z$])',clean(t))

def category(t,m):
 tlen=len(t)
 after=t[m.end():min(tlen,m.end()+100)]
 before=t[max(0,m.start()-100):m.start()]
 # Skip other money values in a range or tier list immediately following this one.
 rest=re.sub(r'^(?:(?:\s*(?:/\s*|[-–—,]|\bto\b|\bor\b|\band\b)\s*)(?:up to\s*)?\$\d[\d,]*(?:\.\d+)?)+','',after)
 a=CR.search(rest)
 if a:
  prefix=rest[:a.start()]
  stop=re.search(r'[;,.|]|\$(?:\d)',prefix)
  if not stop and len(prefix)<65:
   # Avoid attaching an amount to the next clause's subject.
   if not re.search(r'\b(?:while|because|and the)\b',prefix,re.I):
    return a.lastgroup
 bs=list(CR.finditer(before))
 if bs:
  b=bs[-1]
  tail=before[b.end():]
  if not MONEY.search(tail) and ';' not in tail and len(tail)<85:
   return b.lastgroup
 # A preceding amount may share this measure: "$400 or $500 ... heat pump"
 return None

def amounts(t,fallback=None):
 out=[]
 t=clean(t)
 ms=list(MONEY.finditer(t))
 for i,m in enumerate(ms):
  suffix=t[m.end():m.end()+22]
  nearby=t[max(0,m.start()-65):min(len(t),m.end()+35)]
  if re.match(r'\s*(?:per year|a year|annually|/year|/yr|/kW\b|per kW\b|per kW per)',suffix,re.I):continue
  if re.search(r'(?:save|saves|saving|savings of|charge of)\s+(?:up to\s+)?$',t[max(0,m.start()-25):m.start()],re.I):continue
  if re.match(r'\s*(?:million|billion|trillion|/\s*kWh|per\s+kWh)',suffix,re.I):continue
  c=category(t,m)
  if c is None and i:
   prev=ms[i-1]
   between=t[prev.end():m.start()]
   if re.fullmatch(r'\s*(?:[-–—/]|to|or|and)\s*',between):
    c=out[-1]['cat'] if out else None
  out.append({'v':value(m.group(1)),'cat':c or fallback,'pos':m.start()})
 return out

_amounts=amounts
def amounts(t,fallback=None):
 t=clean(t)
 out=_amounts(t,fallback)
 ms=list(MONEY.finditer(t))
 # Map each extracted amount back to its literal money token.
 j=0
 for a in out:
  while j<len(ms) and ms[j].start()<a['pos']:j+=1
  if j>=len(ms):break
  m=ms[j]
  end=m.end()
  # Include a following range or tier list.
  tier=re.match(r'(?:\s*(?:/|[-–—]|to|or|and)\s*(?:up to\s*)?\$\d[\d,]*(?:\.\d+)?)*',t[end:])
  if tier:end+=len(tier.group(0))
  after=t[end:end+110]
  # Stop at the next independently described amount.
  nxt=MONEY.search(after)
  clause=after[:nxt.start()] if nxt else after
  clause=re.split(r'[;|]',clause)[0]
  # A comma usually separates another item, except inside parenthetical text.
  first=re.split(r',\s*(?=(?:and\s+)?[A-Z])',clause)[0]
  water=re.search(r'(?:heat[ -]pump\s+)?water[ -]heaters?|\bHPWHs?\b|solar water heating',first,re.I)
  direct=re.match(r'\s*(?:/\s*\w+\s*)?(?:per\s+\w+\s+)?(?:off\s+)?(?:for|toward|on|per)?\s*',first,re.I)
  if water:
   before_w=first[:water.start()]
   if len(before_w)<75 and not re.search(r',|\band\b.*\b(?:heat|insulation)\b',before_w,re.I):
    if a['cat'] in ('heat','solar','water',None):
     a['cat']='water'
  aux=re.match(r'\s*(?:for\s+)?(?:an?\s+)?(?:HVAC\s+|A/C\s+|ASHP\s+)?(?:tune[ -]?ups?)\b|\s*for\s+(?:ENERGY STAR\s+)?appliances\b|\s*for\s+(?:a\s+)?comprehensive visit\b|\s*\)?\s*$',first,re.I)
  if re.match(r'\s*(?:for\s+)?(?:an?\s+)?(?:HVAC\s+)?tune[ -]?ups?\b',first,re.I):
   a['cat']='tuneup'
  elif re.match(r'\s*for\s+(?:ENERGY STAR\s+)?appliances\b',first,re.I):
   a['cat']='appliances'
  elif re.match(r'\s*for\s+(?:a\s+)?comprehensive visit\b',first,re.I):
   a['cat']='assessment'
  before=t[max(0,m.start()-40):m.start()]
  if re.search(r'(?:subsidized audit|home energy audit|audit cost)\s*\(?\s*$',before,re.I):
   a['cat']='assessment'
  # Household-wide HEAR caps are separate from rebates for individual measures.
  nearby=t[max(0,m.start()-15):min(len(t),m.end()+65)]
  if a['v']=='14000' and re.search(r'lifetime|household|HEAR',t,re.I):
   a['cap']=True
 # Propagate range categories to earlier members.
 for i in range(len(out)-2,-1,-1):
  a,b=out[i],out[i+1]
  between=t[a['pos']:b['pos']]
  between=MONEY.sub('',between,count=1)
  if re.fullmatch(r'\s*(?:[-–—/]|to|or|and)\s*(?:up to\s*)?',between):
   if b['cat'] in ('water','tuneup','appliances','assessment'):
    a['cat']=b['cat']
   elif a['cat'] in ('water','tuneup','appliances','assessment'):
    b['cat']=a['cat']
 for a in out:
  if a.pop('cap',False):a['cat']='hear-cap'
 return filter_amounts(t,out)

def compatible_partial(g):
 tables=' '.join(c['text'] for c in g['table'])
 prose=' '.join(c['text'] for c in g['prose'])
 both=tables+' '+prose
 # Unit price versus maximum rebate, e.g. $0.20 per square foot, up to $200.
 unit=r'\$\d+(?:\.\d+)?\s*(?:per|/)\s*(?:sq|square|linear|foot|ft)'
 if re.search(unit,both,re.I):
  return True
 # Each segment is a different tier of the same published schedule.
 if re.search(r'\bper ton\b|/ton',both,re.I):
  return True
 return False

def documented_measure(c,passages):
 v=c['v'];cat=c['cat']
 source=c['text']
 # Match individual offers where the measure is stated before several
 # alternative prices, or where the same measure is given later in a tier list.
 cats_for={
  'water':r'water[ -]heaters?|HPWHs?|Rinnai',
  'heat':r'heat[ -]pumps?(?!\s+water)|HVAC|mini[ -]splits?',
  'insulation':r'insulation|air sealing|Home Comfort Trio|weatherization',
 }
 pat=cats_for[cat]
 for passage in passages:
  # Break passages into clauses when a comma introduces another offer.
  parts=re.split(r';|(?<=[.!?])\s+',passage)
  preceding_context=False
  for pi,part in enumerate(parts):
   ms=list(MONEY.finditer(part))
   for i,m in enumerate(ms):
    if value(m.group(1))!=v:continue
    after=part[m.end():]
    nextm=MONEY.search(after)
    if nextm:after=after[:nextm.start()]
    before=part[:m.start()]
    before=re.split(r'\$\d[\d,]*(?:\.\d+)?',before)[-1]
    # Forward description takes priority.
    fwd=CR.search(after)
    if re.search(pat,after,re.I):
     if cat=='water' and re.search(cats_for['water'],after,re.I):return True
     if cat!='water' and fwd and (fwd.lastgroup==cat or re.search(pat,after[:fwd.end()],re.I)):return True
    # Earlier tier descriptions: "$625 per ton ...; $1,500 per ton enhanced rebate"
    if cat=='heat' and re.search(r'per ton',after,re.I) and re.search(pat,passage,re.I):
     return True
    if cat=='water':
     label=parts[0]
     if re.search(r'heat pump water heater',label[:40],re.I) and not CR.search(after):
      return True
     if re.search(r'water heaters?.*?:',passage,re.I) and re.search(r'in.store|contractor.installed|80.gallon|50.gallon',after,re.I):
      return True
     if re.search(r'water heaters?$',label,re.I):return True
    # A measure preceding the dollar amount: "insulation rebates ... up to $10,000"
    if cat=='insulation':
     bound=before.rsplit(',',1)[-1]
     if re.search(pat,before,re.I) and not re.search(r'duct sealing pays',before,re.I):
      return True
    if cat=='heat' and re.search(pat,before,re.I) and not fwd and pi==0:
     return True
   # Label-only first portion, retained for completeness.
 return False

def filter_amounts(t,out):
 for i,a in enumerate(out):
  end=out[i+1]['pos'] if i+1<len(out) else len(t)
  seg=t[a['pos']:end]
  prev=t[max(0,a['pos']-45):a['pos']]
  if re.match(r'\$[\d,.]+\s+(?:rebate\s+)?(?:for|toward)\s+(?:an?\s+)?(?:HVAC\s+)?tune[ -]?ups?\b',seg,re.I):
   a['cat']='tuneup'
  if re.search(r'water heaters?\s*:\s*$',prev,re.I):
   a['cat']='water'
  if re.search(r'would earn\s*$',prev,re.I):
   a['calculated']=True
  if i and out[i-1].get('calculated') and re.search(r'in Tier \d or\s*$',prev,re.I):
   a['calculated']=True
 return [a for a in out if not a.pop('calculated',False)]

class Compare:
 def __init__(self,root):
  self.root=Path(root)
  self.data=json.loads((self.root/'data/rebates-2027.json').read_text())
  self.states={s['slug']:s for s in self.data['states']}
  self.util={p['slug']:p for p in json.loads((self.root/'data/utility-directory.json').read_text())['pages'] if (self.root/'utilities'/p['slug']/'index.html').exists()}
  self.alias={}
  names={s['name'] for s in self.states.values()}
  for code in {s['code'] for s in self.states.values()}:
   mp=defaultdict(set)
   for slug,u in self.util.items():
    if code not in u.get('states',[]):continue
    n=u['name']; al={n,re.sub(r'\s*\([^)]*\)','',n)}
    for inside in re.findall(r'\(([^)]*)\)',n):
     if inside not in names and inside!='Upper Midwest':al.add(inside)
    al.update(EXTRA.get(slug,[]))
    for a in list(al):
     for name in names:
      if a.endswith(' '+name) and not a.startswith('Duke Energy'):
       base=a[:-len(name)].strip()
       if len(base)>=4:al.add(base)
    for a in al:
     if len(a)>1:mp[a.lower()].add(slug)
   aliases={a:next(iter(v)) for a,v in mp.items() if len(v)==1}
   pat='|'.join(re.escape(a) for a in sorted(aliases,key=len,reverse=True))
   self.alias[code]=(re.compile(r'(?<!\w)(?:'+pat+r')(?!\w)',re.I) if pat else re.compile(r'(?!)'),aliases)
  self.refs={u:self.reference(u) for u in self.util}

 def mentions(self,t,code):
  p,a=self.alias[code]
  return [(m.start(),m.end(),a[m.group().lower()]) for m in p.finditer(t)]

 def main(self,p):
  s=BeautifulSoup(Path(p).read_text(),'html.parser')
  m=s.main or s.body or s
  for e in m.select('script,style,nav,header,footer'):e.decompose()
  return m

 def reference(self,u):
  m=self.main(self.root/'utilities'/u/'index.html')
  cats=defaultdict(set); ev=defaultdict(list); allv=set()
  for e in m.find_all(['tr','p','li']):
   if e.name!='tr' and e.find_parent('tr'):continue
   if e.name=='li' and e.find('p'):continue
   if e.name=='tr':
    cells=e.find_all(['td','th'],recursive=False)
    if len(cells)<2:continue
    label=txt(cells[0]); cm=CR.search(label)
    parts=[txt(cells[1])]; fallback=cm.lastgroup if cm else None
   else:parts=sentences(txt(e));fallback=None
   for part in parts:
    for a in amounts(part,fallback):
     allv.add(a['v'])
     assigned={a['cat']} if a['cat'] else set()
     if e.name=='tr':
      labelcats={m.lastgroup for m in CR.finditer(label)}
      if len(labelcats)==1:
       # A single-purpose utility row describes one measure, even when its
       # amount cell contains several tiers.
       only=next(iter(labelcats))
       if a['cat'] is None or a['cat']==only or not CR.search(part):
        assigned.add(only)
      if only_label:=labelcats:
       if 'heat' in only_label and a['cat']=='ac' and labelcats<= {'heat','ac'}:
        assigned.add('heat')
     for cat in assigned:
      cats[cat].add(a['v'])
      evidence=txt(e)
      if evidence not in ev[cat]:ev[cat].append(evidence)
  return cats,ev,allv

 def extract(self,p,code):
  m=self.main(p); out=[]
  def add(t,u,kind,original=None):
   for a in amounts(t):
    out.append(dict(a,u=u,kind=kind,text=original or t))
  for e in m.find_all(['tr','p','li']):
   if e.name!='tr' and e.find_parent('tr'):continue
   if e.name=='li' and e.find(['p','li']):continue
   t=txt(e)
   if '$' not in t:continue
   if e.name=='tr':
    cells=e.find_all(['td','th'],recursive=False)
    if not cells:continue
    ms=self.mentions(txt(cells[0]),code)
    unique=list(dict.fromkeys(x[2] for x in ms))
    if len(unique)==1:
     u=unique[0]
     table=e.find_parent('table')
     heads=[txt(h).lower() for h in table.find_all('th')] if table else []
     idx=next((i for i,h in enumerate(heads) if re.search(r'amount|published rebate|published incentive',h)),None)
     part=txt(cells[idx]) if idx is not None and idx<len(cells) else ' '.join(txt(c) for c in cells[1:])
     # Some base tables merged adjacent columns into/out of the amount cell.
     if idx is not None and len(cells)>len([h for h in table.find('tr').find_all(['th','td'],recursive=False)]):
      part=t
     add(part,u,'table',t)
     continue
    if len(unique)>1:
     allms=self.mentions(t,code)
     for a in amounts(t):
      prev=[x for x in allms if x[0]<=a['pos'] and x[0]>=len(txt(cells[0]))]
      owners=[prev[-1][2]] if prev else unique
      for u in owners:
       out.append(dict(a,u=u,kind='table',text=t,grouped=True))
     continue
    if FED.search(txt(cells[0])):continue
   context=None
   if re.match(r'(Reported incentive range|Typical incentive|Incentive amount|Rebate amount)',t,re.I):
    parent=e.parent
    for _ in range(4):
     if parent is None:break
     h=parent.find(['h2','h3','h4'])
     if h:
      ms=self.mentions(txt(h),code)
      if ms:context=ms[0][2]
      break
     parent=parent.parent
   for seg in ([t] if e.name=='tr' else sentences(t)):
    ms=self.mentions(seg,code)
    for a in amounts(seg):
     prev=[x for x in ms if x[0]<=a['pos']]
     u=context; anchor=0
     if prev:u=prev[-1][2];anchor=prev[-1][1]
     elif ms and len(set(x[2] for x in ms))==1:u=ms[0][2]
     if not u:continue
     between=seg[anchor:a['pos']]
     if FED.search(between) or len(between)>220:continue
     # A later clause may name a different provider that has no utility page.
     other=re.findall(r'(?:^|[,;]\s*(?:and\s+)?)([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*)*)\s+(?:lists|pays|offers|provides)\b',between)
     if other:
      cand=other[-1]
      if cand.lower() not in ('hear','homes') and not self.mentions(cand,code):
       continue
     out.append(dict(a,u=u,kind='table' if e.name=='tr' else 'prose',text=seg))
  return out

 def reference_passages(self,u):
  if not hasattr(self,'_passages'):self._passages={}
  if u not in self._passages:
   out=[]
   m=self.main(self.root/'utilities'/u/'index.html')
   for e in m.find_all(['p','li','tr']):
    if e.name!='tr' and e.find_parent('tr'):continue
    if e.name=='tr':
     cells=e.find_all('td',recursive=False)
     if len(cells)>=2:out.append(txt(cells[0])+' '+txt(cells[1]))
    else:out.extend(sentences(txt(e)))
   self._passages[u]=out
  return self._passages[u]

 def run(self):
  utility=[];internal=[];undocumented=[];separate=[];count=0;pages=0
  for state,sd in self.states.items():
   paths=[self.root/t/state/'index.html' for t in ['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates','states']]
   for p in paths:
    if not p.exists():continue
    pages+=1;rel=str(p.relative_to(self.root))
    cs=self.extract(p,sd['code'])
    for c in cs:
     count+=1
     cats,ev,allv=self.refs[c['u']]
     cat=c['cat']
     expected=set(cats.get(cat,set())) if cat else set(allv)
     if c['v'] in expected:continue
     # A combined HVAC row can publish the same incentive for AC and heat pumps.
     if cat=='ac' and c['v'] in cats.get('heat',set()):continue
     entry={'page':rel,'location':c['kind'],'utility':c['u'],'category':cat,'value':c['v'],
       'reference':sorted(expected,key=float),'text':c['text'],'reference_text':ev.get(cat,[])[:2]}
     # Xcel publishes separate schedules for North and South Dakota.
     if c['u']=='xcel-energy-minnesota' and sd['code'] in ('ND','SD'):
      separate.append(dict(entry,reason='Compared with Xcel Minnesota; the two states have separate schedules'))
      continue
     # Multi-tier utility tables sometimes omit a repeated measure name.
     # Accept an amount only if a utility-page passage names the same measure.
     if c['v'] in allv and cat in ('water','heat','insulation'):
      if documented_measure(c,self.reference_passages(c['u'])):continue
     # A statewide multi-utility overview is not a utility-specific offer.
     if re.match(r'NYS Clean Heat Rebates',c['text']):
      undocumented.append(entry);continue
     if not cat:
      if c['v'] not in allv:undocumented.append(entry)
     elif not expected:
      if c['v'] not in allv:undocumented.append(entry)
     else:
      utility.append(entry)
    if '-rebates/' in rel:
     groups=defaultdict(lambda:{'table':[],'prose':[]})
     for c in cs:
      if c['cat']:groups[(c['u'],c['cat'])][c['kind']].append(c)
     # Include non-utility programs (HEAR, HOMES, state programs) in internal check.
     main=self.main(p)
     table=main.find('table')
     if table:
      for tr in table.find_all('tr'):
       cells=tr.find_all('td',recursive=False)
       if len(cells)<3:continue
       label=txt(cells[0])
       prog=re.match(r'(HEAR|HOMES)\b',label)
       if not prog:continue
       name=prog.group(1)
       for a in amounts(txt(cells[2])):
        if a['cat'] or a['v']:
         groups[(name,a['cat'] or 'heat')]['table'].append(dict(a,text=txt(cells[2]),v=a['v']))
      for e in main.find_all(['p','li']):
       if e.find_parent('table'):continue
       for seg in sentences(txt(e)):
        for name in ['HEAR','HOMES']:
         other='HOMES' if name=='HEAR' else 'HEAR'
         if re.search(r'\b'+name+r'\b',seg) and not re.search(r'\b'+other+r'\b',seg):
          for a in amounts(seg):
           if a['cat']:groups[(name,a['cat'])]['prose'].append(dict(a,text=seg))
     for (u,cat),g in groups.items():
      if not g['table'] or not g['prose']:continue
      tv={c['v'] for c in g['table']};pv={c['v'] for c in g['prose']}
      # Different tiers or a combined cap quoted separately are compatible.
      # Flag disjoint statements, or a table value absent from the utility's
      # published amounts while the prose agrees with that utility.
      refvalues=set()
      if u in self.refs:
       refvalues=set(self.refs[u][0].get(cat,set()))
      stale=bool(refvalues and (tv-refvalues) and (pv & refvalues))
      if cat=='insulation':
       pt=' '.join(c['text'] for c in g['prose'])
       tt=' '.join(c['text'] for c in g['table'])
       # A per-square-foot rate accompanied by the table's maximum is compatible.
       if all((not re.search(r'duct and air sealing',c['text'],re.I)) is False for c in g['prose']):
        continue
       if re.search(r'per square foot',pt,re.I):
        stated={value(m.group(1)) for m in MONEY.finditer(pt)}
        if tv & stated:continue
      # A page can quote compatible unit rates and caps, or different tiers
      # of the same verified utility program.
      if u in self.refs:
       allref=set(self.refs[u][2])
       if (tv|pv)<=allref:
        # Still flag a table amount categorized differently when prose has
        # the published amount for this category.
        tv_bad={v for v in tv if v not in allref}
        stale=bool(tv_bad)
        if tv & pv:
         stale=False
        elif compatible_partial(g):
         continue
      if tv!=pv and (not (tv & pv) or stale):
       internal.append({'page':rel,'utility':u,'category':cat,'table_values':sorted(tv,key=float),'prose_values':sorted(pv,key=float),
        'table':list(dict.fromkeys(c['text'] for c in g['table'])),
        'prose':list(dict.fromkeys(c['text'] for c in g['prose']))})
  def unique(rows):
   d={}
   for r in rows:d[json.dumps(r,sort_keys=True)]=r
   return list(d.values())
  return {'states':len(self.states),'pages':pages,'amounts_compared':count,
          'utility_mismatches':unique(utility),'hub_table_prose_differences':unique(internal),'undocumented_on_utility_page':unique(undocumented),'separate_state_schedules':unique(separate)}

def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
 ap.add_argument('--json')
 a=ap.parse_args()
 r=Compare(a.root).run()
 if a.json:Path(a.json).write_text(json.dumps(r,indent=2,ensure_ascii=False))
 print('States: {states}; pages: {pages}; amounts compared: {amounts_compared}'.format(**r))
 print('Utility mismatches:',len(r['utility_mismatches']),'Hub table/prose differences:',len(r['hub_table_prose_differences']))
 print('Amounts with no corresponding published amount on utility page:',len(r['undocumented_on_utility_page']))
 if not a.json:
  for x in r['utility_mismatches']:
   print(x['page'],x['location'],x['utility'],x['category'],x['value'],x['reference'],x['text'])

if __name__=='__main__':main()
