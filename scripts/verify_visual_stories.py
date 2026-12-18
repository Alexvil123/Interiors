"""Check that every current inner page has a valid, distinct three-chapter narrative."""
from pathlib import Path
import json,re

root=Path(__file__).resolve().parents[1]
seen=set(); count=0
for folder in ('services','projects','process','planning','about','contact'):
 for page in (root/folder).rglob('index.html'):
  text=page.read_text(encoding='utf-8')
  if '</main>' not in text: continue
  assert text.count('/assets/visual-story.js')==1,page
  match=re.search(r'<script id="gx-visual-story-data" type="application/json">(.*?)</script>',text,re.S)
  assert match,page
  data=json.loads(match.group(1))
  assert data['title'] not in seen, data['title']
  seen.add(data['title'])
  assert len(data['frames'])==3,page
  assert len({f['title'] for f in data['frames']})==3,page
  for frame in data['frames']:
   assert frame['copy'] and frame['title'],page
   assert frame['image'],f'{page}: missing image for {frame["title"]}'
   assert (root/frame['image'].lstrip('/')).is_file(),frame['image']
  count+=1
assert 'visual-story.js' not in (root/'index.html').read_text(encoding='utf-8')
print(f'PASS: {count} unique narratives, {count*3} chapters, existing images resolved; homepage unchanged.')
