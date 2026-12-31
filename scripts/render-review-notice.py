#!/usr/bin/env python3
"""Remove duplicate review-date notices; the byline retains the review date."""
import argparse,re
from pathlib import Path

OLD=re.compile(r'\s*<p class="sources-verified">\s*Last reviewed December 31, 2026\. Confirm current amounts and program status with the official source before you apply\.\s*</p>',re.S)

def render(text):
 text=OLD.sub('',text)
 text=re.sub(r'<aside\b[^>]*class="review-notice"[^>]*>.*?</aside>','',text,flags=re.S)
 return text

def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
 a=ap.parse_args();root=Path(a.root);count=0
 for tech in ['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates']:
  for p in sorted((root/tech).glob('*/index.html')):
   old=p.read_text();new=render(old)
   if old!=new:p.write_text(new)
   count+=1
 print('Hubs checked for duplicate review-date notices:',count)

if __name__=='__main__':main()
