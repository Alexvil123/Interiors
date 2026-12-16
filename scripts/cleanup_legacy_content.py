"""Apply the approved copy, link and footer cleanup to the static export."""
from pathlib import Path
import re, json

ROOT=Path(__file__).resolve().parents[1]
replacements={
 'Enter Residence 02 →':'Explore residential interiors →',
 'The City Residence':'The City Apartment',
 'Residence 02':'Residential collection',
 'Residence 01':'Residential Interiors',
 'Transition from villa to apartment':'Transition to the residential interior collection',
 'We design contemporary interiors with sculptural furniture, layered light and tactile materials for homes with lasting character.':'We design contemporary interiors with sculptural furniture, layered light and tactile materials for spaces with lasting character.',
 'GALAXY INTERIORS designs contemporary homes around daily rituals, from morning tea by the window to dinner with the whole family.':'GALAXY INTERIORS shapes homes, workplaces and commercial spaces through thoughtful planning, crafted joinery, considered materials and light.',
 'Residential interiors in timber, stone and linen.':'Residential and commercial interiors. Thoughtfully designed.',
 'Residential interiors and bespoke joinery':'Residential · Commercial · Renovation',
 'RESIDENTIAL INTERIORS AND BESPOKE JOINERY':'RESIDENTIAL · COMMERCIAL · RENOVATION',
 'Discover GALAXY INTERIORS, a study in contemporary residential design, considered spaces, material, and light. Explore the residences through immersive 3D experiences.':'Explore Galaxy Interiors: residential and commercial interior design, renovation, space planning and turnkey execution. Discover services, design concepts and practical project guidance.',
 'GALAXY INTERIORS contemporary residential design':'Galaxy Interiors residential and commercial interior design',
 'Interior design for contemporary homes, from teak joinery to handwoven textiles.':'Residential and commercial interior design, renovation, space planning and turnkey execution.',
 'GALAXY INTERIORS is an immersive 3D experience of contemporary residential design. Please turn on JavaScript to explore it.':'Galaxy Interiors creates residential and commercial interiors. Enable JavaScript to explore the interactive room tours.',
 'Galaxy Interiors designs homes around the people who live in them.':'Galaxy Interiors designs homes, workplaces and commercial spaces around the people who use them.',
 'Where do you put your keys when you come home? Which chair catches the morning light? A floor plan tells us what fits. The answers tell us what belongs.':'How does a family move through the morning? Where does a team need quiet? How do customers enter, browse and gather? A floor plan tells us what fits. The brief tells us what belongs.',
 'Our work begins with those habits. We build the layout around them, then choose materials for their texture, their upkeep and the way they change through the day.':'We begin with people, routines and business needs. Layouts, service requirements and material choices are developed together, so each space works as carefully as it looks.',
 'Explore the rooms behind the details.':'Explore the spaces behind the details.',
 'A double-height volume makes a striking first impression. The challenge is bringing two people close enough for an ordinary conversation.':'A practical apartment living room brings seating, a marble-look TV wall and everyday storage into one clear plan. Daylight from the balcony gives the room its natural focus.',
 'The low, upholstered seating defines a generous conversation area without dividing the floor. Slender steel chair frames let the eye travel through to the stairs.':'Comfortable seating leaves a clear route from the entrance to the balcony. Fitted drawers conceal devices and cables, while warm cove lighting and a ceiling fan suit the room’s everyday scale.',
 'A room within a room.':'Everyday living, thoughtfully arranged.',
 'Three studies in scale, light and the way a room is used. Choose a residence to explore its brief and material palette.':'Three residential design concepts in layout, light and material. Explore each study to understand the brief, practical decisions and palette.',
 'Close architectural photograph of a fitted drawer corner, countertop junction, concealed hardware and led channel':'Fitted drawer detail with concealed hardware and integrated lighting',
 'Cabinetmaker fitting premium cabinet hardware in a tidy workshop, hands and tools accurately drawn':'Cabinetmaker fitting hardware in a joinery workshop',
 'Premium indian 3bhk living room with tv wall, compact dining area, comfortable seating and balcony':'Apartment living room with a TV wall, dining area and balcony',
 'Inside the residence':'Inside the apartment',
 'Interactive 3D model of the villa. Drag to rotate.':'Interactive interior model. Drag to rotate.',
 'Complete building overview':'Complete interior overview',
 'Reinforced concrete shell':'Wall and partition layout',
 'Marble Carrara White finish':'Floor finish layout',
 'Insulated pitched roof':'Ceiling structure overview',
 'en_US':'en_IN'
}

pages=[p for p in ROOT.rglob('*.html') if not any(x in p.parts for x in ('output','.git','node_modules'))]
content_files=pages+[ROOT/'_next/static/chunks/31sraomfi6j1f.js']
for p in content_files:
 s=p.read_text(encoding='utf-8')
 for old,new in replacements.items():s=s.replace(old,new)
 # Old room links should use the same names as the current service menu.
 if p.suffix=='.html':
  labels={'Kitchen design':'Modular Kitchen','Wardrobes and joinery':'Wardrobes &amp; Storage','Whole-home interiors':'Full Home Interiors','Bathrooms and lighting':'Bathroom Interiors'}
  for old,new in labels.items():s=re.sub(r'(?<=>)'+re.escape(old)+r'(?=<)',new,s)
  s=s.replace('href="/services/bathrooms-and-lighting/"','href="/services/bathroom-interiors/"')
 p.write_text(s,encoding='utf-8')

# Broaden shared process examples without changing their five-stage structure.
process_copy={
 'process/discovery-and-brief/index.html':{
  'Describe an ordinary morning in the home, including the small irritations. Two people trying to use the same mirror or shoes gathering near a narrow door reveal more about the design problem than a list of preferred colours. Bring photographs of those places as they are today.':'Describe how the space is used on an ordinary day. A family sharing a narrow entrance, a team searching for a quiet meeting spot or customers waiting beside a busy counter reveal more than a list of preferred colours. Bring photographs and explain the activities the layout needs to support.',
  'An additional work room may change the footprint. The fabric on a reading chair can be chosen later.':'An additional bedroom, meeting room or service counter may change the footprint. Upholstery colours can be chosen later.',
  'Who lives here, who visits and what might change over the next few years.':'Who lives, works or visits here, peak occupancy and what might change over the next few years.'},
 'process/layout-and-concept/index.html':{
  'Start with the objects people use: a bed, a dining table, a sofa and the doors around them. Trace the routes people actually follow. An option may seat more guests but leave a difficult route to the kitchen. A second arrangement might give up a chair and make daily movement much easier.':'Start with the activities and the objects they require: beds and sofas, workstations and meeting tables, display units or dining seats. Trace everyday routes and door clearances. Compare privacy, accessibility, staff movement and customer circulation alongside furniture capacity.',
  'Use tape on the floor to check the footprint of an island or a large sofa.':'Use tape on the floor to check a kitchen island, workstation, display fixture or seating group.'},
 'process/final-walkthrough/index.html':{
  'Walk through the completed rooms as you would use them, from opening the front door to switching off the bedside lamp.':'Walk through the finished space as its users would: arriving, working, cooking, browsing, dining or settling in. Check the agreed scope against the everyday experience.',
  'Open drawers fully, close cabinet doors, try the lighting scenes and sit at the worktop. Check whether the intended appliances fit and whether their plugs and shut-offs remain accessible. These simple actions reveal issues that are easy to miss when viewing a finished room from the entrance.':'Open drawers and cabinet doors, test agreed lighting scenes and check furniture clearances. Review appliance or equipment fit, access to plugs and shut-offs, circulation and the operation of fitted elements. Record observations against the approved scope; specialist systems need their appointed testing and commissioning.',
  'Leave with a useful home record':'Leave with a useful project record'},
 'process/index.html':{
  'A room-by-room brief, priorities and scope.':'A space-by-space brief, priorities, users and scope.',
  'Which layout feels right for daily life?':'Which layout best supports the people and activities?',
  'Lighting positions, appliances and finish junctions are coordinated before work starts.':'Lighting positions, appliances or equipment and finish junctions are coordinated before work starts.',
  'We look at doors, drawers, lighting scenes and the way furniture sits in the finished rooms.':'We review doors, drawers, lighting and furniture in use, alongside the circulation and operational needs of the finished space.'}}
for name,copy in process_copy.items():
 p=ROOT/name;s=p.read_text(encoding='utf-8')
 for old,new in copy.items():
  assert old in s,(name,old)
  s=s.replace(old,new)
 p.write_text(s,encoding='utf-8')

# Footer: use the existing animated link component for all four Explore routes.
p=ROOT/'_next/static/chunks/31sraomfi6j1f.js';s=p.read_text(encoding='utf-8')
s=s.replace('href:"#residence-slides",children:"Residential Interiors"','href:"/services/#residential",children:"Residential Interiors"')
s=s.replace('href:"#residence-02",children:"Residential collection"','href:"/services/#commercial",children:"Commercial Interiors"')
start=s.index('g=(0,t.jsxs)("div",{className:',s.index('95930,e=>'))
end=s.index(',A[9]=g',start)
part=s[start:end]
children=part.index('children:[x,')
assert part.endswith(']})')
items=[{'label':'Residential Interiors','href':'/services/#residential'},{'label':'Commercial Interiors','href':'/services/#commercial'},{'label':'Renovation & Execution','href':'/services/#execution'},{'label':'View All Projects','href':'/projects/'}]
array='['+','.join('{label:'+json.dumps(x['label'])+',href:'+json.dumps(x['href'])+'}' for x in items)+']'
part=part[:children]+'children:[x,...'+array+'.map(c)]})'
part=part.replace('className:"flex flex-col gap-4','className:"gx-footer-explore flex flex-col gap-4',1)
s=s[:start]+part+s[end:]
# Add explicit layout hooks, while preserving all original animation selectors.
s=s.replace('className:"grid gap-10 lg:grid-cols-[1fr_auto]','className:"gx-footer-content grid gap-10 lg:grid-cols-[1fr_auto]',1)
s=s.replace('className:"grid grid-cols-2 gap-8 text-sm md:gap-12 lg:min-w-[360px]','className:"gx-footer-links grid grid-cols-2 gap-8 text-sm md:gap-12 lg:min-w-[360px]',1)
# The existing footer contact actions should be real links, even without an interceptor.
old='(0,t.jsx)("button",{type:"button","data-hover-reveal":!0,onClick:()=>R(!0),className:"footer-reveal block py-1 text-left'
new='(0,t.jsx)("a",{href:"/contact/","aria-label":"Contact","data-hover-reveal":!0,className:"footer-reveal block py-1 text-left'
assert old in s;s=s.replace(old,new,1)
s=s.replace('(0,t.jsxs)("button",{type:"button",onClick:O,className:"footer-reveal flex items-center','(0,t.jsxs)("a",{href:"/contact/#brief","aria-label":"Design enquiries",className:"footer-reveal flex items-center',1)
# Use a stable accessible name for the animated link's duplicate visual layers.
footer_start=s.index('95930,e=>');footer_end=s.index('20399,e=>',footer_start)
segment=s[footer_start:footer_end].replace('href:a,target:a.startsWith','"aria-label":i,href:a,target:a.startsWith')
s=s[:footer_start]+segment+s[footer_end:]
p.write_text(s,encoding='utf-8')

# Mirror the footer link content in initial server markup; React keeps the same links.
p=ROOT/'index.html';s=p.read_text(encoding='utf-8')
fstart=s.index('<footer');fend=s.index('</footer>',fstart)+9;foot=s[fstart:fend]
foot=foot.replace('href="#residence-slides"','href="/services/#residential"').replace('href="#residence-02"','href="/services/#commercial"').replace('>Residential collection</a>','>Commercial Interiors</a>')
second=re.search(r'<a[^>]*href="/services/#commercial"[^>]*>Commercial Interiors</a>',foot)
assert second
base=second.group(0)
extras=base.replace('/services/#commercial','/services/#execution').replace('Commercial Interiors','Renovation &amp; Execution')+base.replace('/services/#commercial','/projects/').replace('Commercial Interiors','View All Projects')
foot=foot[:second.end()]+extras+foot[second.end():]
foot=foot.replace('class="grid gap-10 lg:grid-cols-[1fr_auto]','class="gx-footer-content grid gap-10 lg:grid-cols-[1fr_auto]',1).replace('class="grid grid-cols-2 gap-8 text-sm md:gap-12 lg:min-w-[360px]','class="gx-footer-links grid grid-cols-2 gap-8 text-sm md:gap-12 lg:min-w-[360px]',1)
foot=re.sub(r'<button type="button"([^>]*)>Contact</button>',r'<a href="/contact/" aria-label="Contact"\1>Contact</a>',foot)
# Preserve the animated enquiry indicator inside a semantic contact link.
foot=re.sub(r'<button type="button"([^>]*)>(.*?)Design enquiries(.*?)</button>',r'<a href="/contact/#brief" aria-label="Design enquiries"\1>\2Design enquiries\3</a>',foot,flags=re.S)
s=s[:fstart]+foot+s[fend:]
# The server-rendered About paragraph has individually wrapped words.
about_start=s.find('class="about-stage');about_end=s.find('id="residence-slides"',about_start)
if about_start>=0 and about_end>about_start:
 about=s[about_start:about_end].replace('>homes</span>','>spaces</span>');s=s[:about_start]+about+s[about_end:]
s=s.replace('<meta name="theme-color" content="#ffffff"','<meta name="theme-color" content="#12171f"')
s=s.replace('\\"name\\":\\"theme-color\\",\\"content\\":\\"#ffffff\\"','\\"name\\":\\"theme-color\\",\\"content\\":\\"#12171f\\"')
p.write_text(s,encoding='utf-8')

# Retire the obsolete service URL while preserving incoming links and brief parameters.
old=ROOT/'services/bathrooms-and-lighting/index.html'
old.write_text('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bathroom Interiors | Galaxy Interiors</title><meta name="robots" content="noindex,follow"><link rel="canonical" href="/services/bathroom-interiors/"><meta http-equiv="refresh" content="0;url=/services/bathroom-interiors/"><style>body{margin:0;padding:10vh 8vw;background:#12171f;color:#f5f0e7;font:18px/1.6 Arial,sans-serif}a{color:#fdd224}</style><script>location.replace('/services/bathroom-interiors/'+location.search+location.hash)</script></head><body><h1>Bathroom Interiors</h1><p>This service has a new home.</p><a href="/services/bathroom-interiors/">Explore Bathroom Interiors →</a></body></html>''',encoding='utf-8')
print('Cleaned shared copy, captions, service links, metadata and animated footer content.')
