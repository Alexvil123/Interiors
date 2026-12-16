"""Regenerate production metadata only after real studio details are configured."""
from pathlib import Path
from urllib.parse import urlsplit
import json,subprocess,sys
ROOT=Path(__file__).resolve().parents[1]
profile=json.loads((ROOT/'assets/studio-profile.json').read_text())
url=urlsplit(profile.get('siteUrl',''));missing=[]
if url.scheme!='https' or not url.hostname or url.hostname in ('localhost','127.0.0.1') or url.hostname.endswith('.invalid'):missing.append('real HTTPS siteUrl')
if not(profile.get('email')or profile.get('phone')):missing.append('real email or phone')
if not profile.get('address'):missing.append('studio address')
if not profile.get('cities'):missing.append('confirmed service cities')
if missing:raise SystemExit('Configure assets/studio-profile.json first: '+', '.join(missing))
subprocess.run([sys.executable,str(ROOT/'scripts/apply_audit_fixes.py')],cwd=ROOT,check=True)
print('Production metadata prepared. No site was deployed or published.')
