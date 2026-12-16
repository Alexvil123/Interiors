"""Install/update distinct service panorama sections without touching existing motion."""
from pathlib import Path
from html import escape
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
SERVICES = {
    'kitchen-design': ('Modular Kitchen', 'A kitchen, from every angle.', 'Glossy mauve cabinetry, white worktops and warm task lighting, brought together in one fitted kitchen.'),
    'living-room-interiors': ('Living Room Interiors', 'A new perspective on living.', 'Explore the marble TV wall, fluted panelling and fitted display details that shape this living room.'),
    'bedroom-interiors': ('Bedroom Interiors', 'Step into a softer setting.', 'An upholstered bed, a backlit feature wall and coordinated storage create a complete bedroom concept.'),
    'wardrobes-and-joinery': ('Wardrobes & Storage', 'Storage, beautifully resolved.', 'Look around the fitted wardrobes, illuminated display sections and dressing details.'),
    'dining-room-interiors': ('Dining Room Interiors', 'A setting to gather around.', 'Explore the dining arrangement, fitted crockery storage and layered lighting as one space.'),
    'pooja-room-and-units': ('Pooja Room & Units', 'A quiet space, thoughtfully made.', 'View the mandir, carved feature panel and carefully integrated storage from around the room.'),
    'kids-room-interiors': ('Kids’ Room Interiors', 'Room for imagination.', 'See how the bed, study corner, toy shelves and fitted storage work together in a playful room.'),
    'home-office-interiors': ('Home Office Interiors', 'A place to find your focus.', 'Explore a fitted desk, illuminated shelving and practical storage designed around a working day.'),
    'whole-home-interiors': ('Full Home Interiors', 'One home. A connected vision.', 'Look around a coordinated living and dining concept, with cabinetry, finishes and light carried throughout.'),
    'office-interiors': ('Office & Workspace Interiors', 'A fresh view of the workplace.', 'Explore the reception, collaborative seating and meeting-space connections within a contemporary office.'),
    'retail-showroom-interiors': ('Retail & Showroom Interiors', 'See the space behind the brand.', 'Look around the display counters, illuminated cabinets and consultation area of a boutique showroom.'),
    'restaurant-cafe-interiors': ('Restaurant & Café Interiors', 'Take a seat. Look around.', 'Discover the dining atmosphere, upholstered seating and crafted counter details of a contemporary café.'),
    'home-renovation': ('Home Renovation', 'A renewed sense of space.', 'Explore a renovation concept that brings fitted storage, fresh finishes and considered lighting together.'),
    'bathroom-interiors': ('Bathroom Interiors', 'Every detail, in perspective.', 'Look around the floating vanity, stone-effect wall finishes, shower enclosure and recessed storage.'),
    'design-and-3d-visualisation': ('Design & 3D Visualisation', 'Experience the idea around you.', 'Explore a room concept in 360° to understand the relationship between finishes, furniture and light.'),
    'turnkey-interiors': ('Turnkey Interior Execution', 'The complete picture.', 'Explore a coordinated interior concept, from fitted joinery and floor finishes to the ceiling and lighting.'),
    'services-overview': ('Interior Design Studio', 'Explore a world of interiors.', 'Step inside a display apartment concept and discover how fitted details, colour and light come together.'),
}


def after_section(source, section_id):
    """Find the actual closing tag, including any nested section elements."""
    start = re.search(r'<section\b[^>]*\bid="' + re.escape(section_id) + r'"[^>]*>', source)
    if not start:
        raise ValueError(f'Missing placement section: {section_id}')
    depth = 1
    for tag in re.finditer(r'</?section\b[^>]*>', source[start.end():]):
        depth += -1 if tag.group().startswith('</') else 1
        if depth == 0:
            return start.end() + tag.end()
    raise ValueError(f'Unclosed placement section: {section_id}')


def install():
    records = []
    for slug, (label, title, description) in SERVICES.items():
        page = ROOT / 'services' / ('' if slug == 'services-overview' else slug) / 'index.html'
        asset = f'/assets/images/panoramas/{slug}-360.webp'
        image = ROOT / asset.lstrip('/')
        if not image.exists():
            raise FileNotFoundError(image)
        source = page.read_text(encoding='utf-8')
        source = re.sub(r'<!-- service-panorama:start -->.*?<!-- service-panorama:end -->', '', source, flags=re.S)
        source = re.sub(r'<link[^>]+href="/assets/service-panorama\.css[^" ]*"[^>]*>', '', source)
        source = re.sub(r'<script[^>]+src="/assets/service-panorama\.js[^" ]*"[^>]*></script>', '', source)
        section = f'''<!-- service-panorama:start --><section class="service-panorama" id="service-panorama" aria-labelledby="service-panorama-title"><header class="service-panorama-heading"><div><p class="kicker">Inside the space · 360°</p><h2 id="service-panorama-title">{escape(title)}</h2></div><p>{escape(description)}</p></header><div class="service-panorama-viewer"></div><noscript><img src="{asset}" alt="Panoramic {escape(label.lower())} design concept" loading="lazy" width="1774" height="887"></noscript></section><!-- service-panorama:end -->'''
        # Detail pages: directly after the three design studies.
        # Overview: directly after the residential/commercial/execution catalogues.
        insertion = after_section(source, 'execution' if slug == 'services-overview' else 'design-demos')
        source = source[:insertion] + section + source[insertion:]
        resource = f'<link rel="stylesheet" href="/assets/service-panorama.css?v=1"><script defer src="/assets/service-panorama.js?v=2" data-image="{asset}" data-label="{escape(label, quote=True)}" data-alt="360 degree {escape(label.lower(), quote=True)} interior design concept"></script>'
        source = source.replace('</head>', resource + '</head>', 1)
        page.write_text(source, encoding='utf-8')
        records.append({'page': '/' + page.relative_to(ROOT).parent.as_posix() + '/', 'label': label, 'image': asset, 'sha256': hashlib.sha256(image.read_bytes()).hexdigest(), 'bytes': image.stat().st_size})
    assert len({record['sha256'] for record in records}) == len(SERVICES), 'Repeated panorama image'
    (ROOT / 'assets/service-panoramas.json').write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'Installed {len(records)} distinct service panoramas. No image is reused.')


if __name__ == '__main__':
    install()
