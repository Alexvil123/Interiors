"""Attach the reading layer to inner pages, leaving the existing home timeline intact."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
include='<link rel="stylesheet" href="/assets/text-scroll.css?v=2"><script defer src="/assets/text-scroll.js?v=2"></script>'
count=0
for folder in ('services','projects','process','planning','about','contact'):
 for page in (root/folder).rglob('index.html'):
  text=page.read_text(encoding='utf-8')
  if '</main>' not in text:continue
  updated=re.sub(r'/assets/text-scroll\.(css|js)\?v=\d+',r'/assets/text-scroll.\1?v=2',text)
  updated=re.sub(r'/assets/service-expansion.css\?v=\d+','/assets/service-expansion.css?v=3',updated)
  if '/assets/text-scroll.js' not in updated:updated=updated.replace('</head>',include+'</head>',1)
  if updated!=text:page.write_text(updated,encoding='utf-8')
  count+=1
print(f'Text scrolling attached to {count} inner pages.')
