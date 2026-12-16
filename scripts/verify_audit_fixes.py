"""Read-only checks for the repaired static site and preserved motion assets."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote,urljoin
import json,collections,hashlib,urllib.request,concurrent.futures
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'output/remediation-2026-12-16'
class Page(HTMLParser):
 def __init__(self):super().__init__();self.assets=[];self.links=[];self.ids=[];self.meta={};self.canonical=[];self.h1=0;self.demos=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='h1':self.h1+=1
  if a.get('id'):self.ids.append(a['id'])
  if tag=='meta':self.meta[a.get('name',a.get('property',a.get('http-equiv','')))]=a.get('content','')
  if tag=='a':self.links.append(a.get('href',''))
  if tag=='link'and a.get('rel')=='canonical':self.canonical.append(a.get('href'))
  if tag=='img'and a.get('src'):self.assets.append(a['src'])
  if tag=='script'and a.get('src'):self.assets.append(a['src'])
  if tag=='link'and a.get('rel')=='stylesheet':self.assets.append(a['href'])
  if 'dg-card'in a.get('class','').split():self.demos+=1
rows=[];errors=[];targets=set();photo_pages=collections.defaultdict(set)
for f in [ROOT/'index.html',*ROOT.glob('*/index.html'),*ROOT.glob('*/*/index.html')]:
 if 'output'in f.parts:continue
 route='/'if f==ROOT/'index.html'else'/'+f.parent.relative_to(ROOT).as_posix()+'/'
 s=f.read_text(encoding='utf8');p=Page();p.feed(s)
 if 'refresh'in p.meta:continue
 targets.add(route)
 if p.h1!=1:errors.append([route,'h1',p.h1])
 if len(p.canonical)!=1 or not p.canonical[0].startswith('http'):errors.append([route,'canonical',p.canonical])
 if not p.meta.get('og:title')or not p.meta.get('og:image'):errors.append([route,'social metadata'])
 if len(set(p.ids))!=len(p.ids):errors.append([route,'duplicate IDs'])
 if route.startswith(('/projects/','/services/','/process/','/planning/'))and p.demos<3:errors.append([route,'minimum demos',p.demos])
 for src in p.assets:
  u=urlsplit(src)
  if not src.startswith('/'):continue
  target=ROOT/unquote(u.path.lstrip('/'))
  if not target.is_file():errors.append([route,'missing asset',src])
  else:
   targets.add(u.path)
   if target.suffix in ('.jpg','.webp','.png')and'/images/'in src and not any(x in target.name for x in ['galaxy-','cloud-']):photo_pages[hashlib.sha256(target.read_bytes()).hexdigest()].add(route)
 for href in p.links:
  u=urlsplit(urljoin(route,href))
  if u.scheme or u.netloc:continue
  target=ROOT/unquote(u.path.lstrip('/'));target=target/'index.html'if u.path.endswith('/')else target
  if not target.is_file():errors.append([route,'missing link',href])
 rows.append({'route':route,'demos':p.demos,'canonical':p.canonical[0]if p.canonical else None,'refinement':s.count('<!-- AUDIT REFINEMENT START -->')})
duplicates=[sorted(v)for v in photo_pages.values()if len(v)>1]
if duplicates:errors.append(['cross-page duplicate photos',duplicates])
def check(url):
 try:
  with urllib.request.urlopen('http://127.0.0.1:8010'+url,timeout=15)as r:return {'url':url,'status':r.status}
 except Exception as e:return {'url':url,'error':str(e)}
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as pool:results=list(pool.map(check,sorted(targets)))
errors += [r for r in results if r.get('status')!=200]
baseline=json.loads((OUT/'baseline.json').read_text());preserved={}
for name in ['assets/motion.js','assets/motion.css','assets/brand-light.js','assets/brand-light.css','assets/navigation.js','assets/navigation.css','assets/home-section-motion.js','assets/home-section-motion.css','_next/static/chunks/44yc3rrrxvbae.js','_next/static/chunks/3g-3vm1p7v36q.js']:
 old=baseline.get(name);preserved[name]='unchanged'if old is None or hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==old else'changed'
result={'pages':len(rows),'httpTargets':len(targets),'errors':errors,'crossPageDuplicatePhotos':duplicates,'minimumDemoPages':sum(r['demos']>=3 for r in rows),'existingMotionAssets':preserved,'rows':rows}
(OUT/'source-verification.json').write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps({k:v for k,v in result.items()if k not in ('rows',)},indent=2))
raise SystemExit(bool(errors))
