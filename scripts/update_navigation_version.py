from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
pages=[root/'index.html']+[p for d in ('services','projects','process','planning','about','contact') for p in (root/d).rglob('index.html')]
for page in pages:
 text=page.read_text(encoding='utf-8')
 updated=re.sub(r'/assets/navigation\.(css|js)\?v=[^"\s]+',r'/assets/navigation.\1?v=mega-current-20261217',text)
 if updated!=text:page.write_text(updated,encoding='utf-8')
print('Updated shared navigation cache version.')
