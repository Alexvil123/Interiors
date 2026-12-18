from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
pages=[root/'index.html']+[p for d in ('services','projects','process','planning','about','contact') for p in (root/d).rglob('index.html')]
count=0
for p in pages:
 s=p.read_text(encoding='utf-8')
 t=re.sub(r'brand-light\.(css|js)\?v=\d+',r'brand-light.\1?v=13',s)
 if p==root/'index.html' and '/assets/brand-light.js' not in t:
  t=t.replace('</head>','<link rel="stylesheet" href="/assets/brand-light.css?v=13"><script defer src="/assets/brand-light.js?v=13"></script></head>',1)
 if t!=s:p.write_text(t,encoding='utf-8');count+=1
print(f'Footer lighting cache version updated on {count} pages.')
