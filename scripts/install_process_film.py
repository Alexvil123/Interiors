"""Restore the homepage hero and place the new film in the process overview."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
home = root / 'index.html'
html = home.read_text(encoding='utf-8')
html = re.sub(r'<link rel="stylesheet" href="/assets/hero-video\.css[^"<>]*"\s*/?>', '', html)
html = re.sub(r'<link rel="preload" as="image" href="/assets/hero-video/poster\.webp"\s*/?>', '', html)
html = re.sub(r'/assets/navigation\.js\?v=[^" ]+', '/assets/navigation.js?v=hero-restored-1', html)
html = re.sub(r'/assets/galaxy-loader\.js\?v=[^" ]+', '/assets/galaxy-loader.js?v=4', html)
home.write_text(html, encoding='utf-8')

page = root / 'process' / 'index.html'
html = page.read_text(encoding='utf-8')
section = '''<!-- PROCESS FILM START -->
<section class="scroll-film" id="room-transformation" data-scroll-film data-webm="/assets/video/room-transformation/room.webm" data-mp4="/assets/video/room-transformation/room.mp4" aria-labelledby="sf-title">
  <div class="sf-stage">
    <div class="sf-copy">
      <p class="sf-kicker">From possibility to place</p>
      <h2 id="sf-title">Watch a room<br><i>come together.</i></h2>
      <p class="sf-description">A room takes shape through its finishes, furniture and light. Explore how each layer changes the whole.</p>
      <ol class="sf-steps" aria-label="Room transformation stages">
        <li aria-current="step"><b>01</b><span>The space</span></li>
        <li><b>02</b><span>Materials</span></li>
        <li><b>03</b><span>Furniture</span></li>
        <li><b>04</b><span>Light &amp; detail</span></li>
      </ol>
    </div>
    <figure class="sf-view">
      <div class="sf-picture">
        <img src="/assets/video/room-transformation/poster.webp" alt="A sunlit living room before its transformation" width="1920" height="1080" loading="lazy" decoding="async">
        <video muted playsinline preload="none" poster="/assets/video/room-transformation/poster.webp" aria-label="An empty room gains stone and walnut finishes, ivory furniture and warm lighting"></video>
      </div>
      <figcaption class="sf-caption"><span>Illustrative room transformation</span><span class="sf-percent" aria-hidden="true">0%</span></figcaption>
      <div class="sf-line" aria-hidden="true"><span></span></div>
      <p class="sf-instruction">Scroll to bring the room to life. Scroll up to revisit each stage.</p>
    </figure>
  </div>
</section>
<!-- PROCESS FILM END -->
'''
html = re.sub(r'<!-- PROCESS FILM START -->.*?<!-- PROCESS FILM END -->\s*', '', html, flags=re.S)
html = html.replace('<div class="art-focus">', section + '<div class="art-focus">', 1)
if '/assets/scroll-film.css' not in html:
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/scroll-film.css?v=1"><script defer src="/assets/scroll-film.js?v=1"></script></head>')
page.write_text(html, encoding='utf-8')
print('Restored 3D homepage hero; installed 1080p scroll film on /process/.')
