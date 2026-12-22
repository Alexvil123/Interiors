"""Connect the scroll video without changing the rest of the exported homepage."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
page = root / 'index.html'
html = page.read_text(encoding='utf-8')
if '/assets/hero-video.css' not in html:
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/hero-video.css?v=1"/>'
                        '<link rel="preload" as="image" href="/assets/hero-video/poster.webp"/></head>')
html = re.sub(r'/assets/navigation.js\?v=[^" ]+', '/assets/navigation.js?v=hero-video-2', html)
html = html.replace('/assets/hero-video.css?v=1', '/assets/hero-video.css?v=2')
html = html.replace('/assets/galaxy-loader.js?v=2', '/assets/galaxy-loader.js?v=3')
page.write_text(html, encoding='utf-8')
print('Connected scroll video stylesheet, poster preload and homepage entry point.')
