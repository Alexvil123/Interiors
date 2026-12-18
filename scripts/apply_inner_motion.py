"""Attach the additive motion layer only to static inner pages. Idempotent."""
from pathlib import Path

root=Path(__file__).resolve().parents[1]
include='<link rel="stylesheet" href="/assets/inner-motion.css?v=1"><script defer src="/assets/inner-motion.js?v=1"></script>'
count=0
for folder in ('services','projects','process','planning','about','contact'):
    for path in (root/folder).rglob('index.html'):
        text=path.read_text(encoding='utf-8')
        if '/assets/inner-motion.js' not in text:
            path.write_text(text.replace('</head>',include+'</head>',1),encoding='utf-8')
        count+=1
print(f'Inner motion attached to {count} pages; homepage untouched.')
