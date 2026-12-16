"""Build the three-demo galleries without rewriting existing page content."""
from pathlib import Path
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlencode
import json
import re
import shutil
from demo_content import PAGES

ROOT = Path(__file__).resolve().parents[1]
BEGIN = '<!-- DESIGN DEMOS START -->'
END = '<!-- DESIGN DEMOS END -->'

class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.offsets = [0]
        for line in source.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.in_main = False
        self.depth = 0
        self.sections = []
        self.images = []
        self.heading = []
        self.in_h1 = False
    def position(self):
        line, col = self.getpos()
        return self.offsets[line - 1] + col
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'main': self.in_main = True
        if not self.in_main: return
        if tag == 'h1': self.in_h1 = True
        if tag == 'img':
            image = attrs.get('src', '')
            if image and image not in self.images:
                self.images.append(image)
        if tag == 'section':
            if self.depth == 0:
                self.section_start = self.position()
                self.section_class = attrs.get('class', '')
            self.depth += 1
    def handle_endtag(self, tag):
        if tag == 'h1': self.in_h1 = False
        if tag == 'main': self.in_main = False
        if self.in_main and tag == 'section':
            self.depth -= 1
            if self.depth == 0:
                self.sections.append((self.section_start, self.position() + len('</section>'), self.section_class))
    def handle_data(self, data):
        if self.in_main and self.in_h1: self.heading.append(data.strip())

def render(path, heading, intro, examples, page):
    title = ' '.join(filter(None, page.heading))
    records = []
    cards = []
    for index, example in enumerate(examples):
        record = dict(example)
        image = record['image']
        record['image'] = '/assets/images/demo-' + image[4:] + '.jpg' if isinstance(image, str) and image.startswith('new:') else page.images[image]
        record['alt'] = record['title'] + ' — ' + record['materials'] + '; illustrative ' + title.lower() + ' study'
        params = {'reference': title + ' — ' + record['title']}
        if path.startswith('services/'):
            params['scope'] = title
        record['brief'] = '/contact/?' + urlencode(params) + '#brief'
        records.append(record)
        e = lambda key: escape(record[key], quote=True)
        details = ''.join('<li>' + escape(text) + '</li>' for text in record['details'])
        cards.append(f'''<article class="dg-card" data-demo="{index + 1}">
<div class="dg-card-top"><span>Demo {index + 1:02d} / 03</span><span>Illustrative concept</span></div>
<button class="dg-view" type="button" aria-label="Open {e('title')} design demo" aria-haspopup="dialog"><img src="{e('image')}" alt="{e('alt')}" loading="lazy" decoding="async" width="1200" height="900"><span class="dg-view-label">Explore this idea <b aria-hidden="true">↗</b></span></button>
<h3>{e('title')}</h3><p class="dg-description">{e('description')}</p>
<div class="dg-materials"><strong>Materials &amp; focus</strong>{e('materials')}</div>
<ul class="dg-details">{details}</ul>
<a class="dg-brief" href="{e('brief')}">Use this idea in my brief <span aria-hidden="true">↗</span></a>
</article>''')
    data = json.dumps(records, ensure_ascii=False).replace('</', '<\\/')
    return f'''{BEGIN}
<section class="dg-gallery" id="design-demos" aria-labelledby="dg-title">
<header class="dg-heading"><div><p class="dg-eyebrow">Explore the possibilities / 03 design demos</p><h2 id="dg-title">{escape(heading)}</h2></div><p class="dg-intro">{escape(intro)}</p></header>
<div class="dg-grid">{''.join(cards)}</div>
<p class="dg-disclaimer">Illustrative design concepts, not completed client projects. Images explain design direction; dimensions, materials, site suitability and the agreed deliverables are confirmed during briefing.</p>
</section><script id="dg-demo-data" type="application/json">{data}</script>
{END}''', records

def main():
    backup = ROOT / 'output/design-demos-backup'
    audit = []
    for path, (heading, intro, examples) in PAGES.items():
        target = ROOT / path / 'index.html'
        source = target.read_text(encoding='utf-8')
        destination = backup / path / 'index.html'
        if not destination.exists():
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(target, destination)
        source = re.sub(re.escape(BEGIN) + '.*?' + re.escape(END), '', source, flags=re.S)
        source = re.sub(r'<a class="dg-jump".*?</a>', '', source, flags=re.S)
        page = Page(source); page.feed(source)
        gallery, records = render(path, heading, intro, examples, page)
        # Keep the existing hero and introduction intact, then introduce examples.
        anchor = next((section for section in page.sections[:4] if 'manifest' in section[2].split()), page.sections[0])
        source = source[:anchor[1]] + gallery + source[anchor[1]:]
        hero_end = page.sections[0][1]
        if hero_end < anchor[1]:
            source = source[:hero_end] + '<a class="dg-jump" href="#design-demos"><span>Explore 3 design demos</span><span>View ideas ↓</span></a>' + source[hero_end:]
        if '/assets/design-demos.css' not in source:
            source = source.replace('</head>', '<link rel="stylesheet" href="/assets/design-demos.css?v=2"><script src="/assets/design-demos.js?v=2" defer></script></head>', 1)
        for record in records:
            image_path = ROOT / record['image'].lstrip('/')
            if not image_path.is_file():
                raise FileNotFoundError(image_path)
        target.write_text(source, encoding='utf-8')
        audit.append({'page': '/' + path + '/', 'demos': records})
    output = ROOT / 'output/design-demos-manifest.json'
    output.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding='utf-8')
    print(f'Updated {len(audit)} pages with {sum(len(p["demos"]) for p in audit)} demos.')

if __name__ == '__main__': main()
