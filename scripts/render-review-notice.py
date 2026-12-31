#!/usr/bin/env python3
"""Render one review-date notice outside the prose of every technology hub."""
import argparse,re
from pathlib import Path

NOTICE='<aside class="review-notice" aria-label="Review date"><time datetime="2026-12-31">Last reviewed: Dec 31, 2026</time> · Confirm current amounts on official pages</aside>'
OLD=re.compile(r'\s*<p class="sources-verified">\s*Last reviewed December 31, 2026\. Confirm current amounts and program status with the official source before you apply\.\s*</p>',re.S)

def render(text):
 text=OLD.sub('',text)
 text=re.sub(r'<aside class="review-notice"[^>]*>.*?</aside>','',text,flags=re.S)
 verified=re.compile(r'<p class="status-item status-verified">.*?</p>',re.S)
 if verified.search(text):
  return verified.sub(lambda m:NOTICE,text,count=1)
 strip=re.search(r'<div\b[^>]*class="status-strip"[^>]*>.*?</div>',text,re.S)
 if strip:
  return text[:strip.end()]+NOTICE+text[strip.end():]
 byline=re.search(r'<p class="byline">.*?</p>',text,re.S)
 if byline:
  return text[:byline.end()]+NOTICE+text[byline.end():]
 raise ValueError('No location for review notice')

def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('--root',default=str(Path(__file__).resolve().parents[1]))
 a=ap.parse_args();root=Path(a.root);count=0
 for tech in ['heat-pump-rebates','insulation-rebates','solar-rebates','water-heater-rebates']:
  for p in sorted((root/tech).glob('*/index.html')):
   old=p.read_text();new=render(old)
   if old!=new:p.write_text(new)
   count+=1
 print('Hubs with review-date notice:',count)

if __name__=='__main__':main()
