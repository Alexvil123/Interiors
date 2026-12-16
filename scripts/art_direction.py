"""Art-direct the page families without replacing the site's motion system."""
from pathlib import Path
from html import escape
import json
import re
import shutil

ROOT=Path(__file__).resolve().parents[1]
# hero, gallery, headline, emphasis, service identity, accent, page focus
PAGES={
 'projects':('cover','directory','Spaces with','a point of view.','The concept portfolio','#bca375','Homes / Rooms / Details'),
 'projects/city-loft':('cover','folio','City living.','Considered.','The City Apartment / Residential concept','#cb9270','Gather / Work / Dine'),
 'projects/garden-apartment':('portrait','folio','Let the outside','in.','The Garden Apartment / Residential concept','#9ba98a','Daylight / Natural texture / Room to pause'),
 'projects/private-suite':('cover','folio','A quieter kind','of luxury.','The Private Suite / Residential concept','#b59c88','Rest / Dress / Reset'),
 'services':('split','directory','Every space.','Its own story.','The interior collection','#e4bc56','Residential / Commercial / Renovation'),
 'services/living-room-interiors':('cover','editorial','Make room','for living.','Living Room Interiors','#bc8b68','Seating / Media walls / Layered light'),
 'services/kitchen-design':('split','atelier','Good design.','On the daily.','Modular Kitchen','#6c93ac','Preparation / Cooking / Storage'),
 'services/bedroom-interiors':('portrait','editorial','The art of','slowing down.','Bedroom Interiors','#bc9298','Bedside / Dressing / A softer light'),
 'services/wardrobes-and-joinery':('portrait','atelier','Made to fit.','Made for you.','Wardrobes & Storage','#ad9a75','Hanging / Folding / Hidden detail'),
 'services/dining-room-interiors':('cover','salon','Stay a little','longer.','Dining Room Interiors','#bd795d','Gathering / Serving / Display'),
 'services/pooja-room-and-units':('arch','sanctuary','A space for','stillness.','Pooja Room & Units','#d4b16c','Ritual / Light / Quiet craftsmanship'),
 'services/kids-room-interiors':('split','play','Little worlds.','Big possibilities.','Kids’ Room Interiors','#d58e70','Play / Learn / Grow'),
 'services/home-office-interiors':('split','atelier','Space to think.','Room to focus.','Home Office Interiors','#87a393','Work surface / Storage / Comfort'),
 'services/whole-home-interiors':('cover','folio','One home.','Entirely yours.','Full Home Interiors','#c4ad87','Living / Dining / Bedrooms / Kitchen'),
 'services/office-interiors':('split','commerce','A better place','to do good work.','Office & Workspace Interiors','#8aa1bd','Welcome / Focus / Collaborate'),
 'services/retail-showroom-interiors':('portrait','commerce','Make space','for your brand.','Retail & Showroom Interiors','#9eae8d','Discover / Browse / Connect'),
 'services/restaurant-cafe-interiors':('cover','hospitality','Set the mood.','Make them stay.','Restaurant & Café Interiors','#b7746e','Arrival / Service / Atmosphere'),
 'services/home-renovation':('split','editorial','Keep the character.','Change the everyday.','Home Renovation','#be9978','Retain / Rework / Renew'),
 'services/bathroom-interiors':('portrait','sanctuary','Your everyday','retreat.','Bathroom Interiors','#91aaa0','Wet zones / Vanity / Calm light'),
 'services/design-and-3d-visualisation':('split','atelier','Before it is built,','see it clearly.','Design & 3D Visualisation','#89a8c5','Layout / Visualisation / Material study'),
 'services/turnkey-interiors':('split','sequence','The idea. The detail.','The finished space.','Turnkey Interior Execution','#c8ac79','Coordinate / Make / Install'),
 'process':('split','sequence','A thoughtful process.','A considered result.','From brief to handover','#b4b0a1','Discover / Design / Detail / Deliver / Review'),
 'process/discovery-and-brief':('portrait','sequence','First,','we listen.','01 / Discovery & brief','#b5ad96','Routines / Priorities / A shared brief'),
 'process/layout-and-concept':('split','sequence','See the space','differently.','02 / Layout & concept','#9bada2','Scale / Movement / Material direction'),
 'process/detailed-design':('portrait','sequence','Nothing left','to guesswork.','03 / Detailed design','#bda381','Junctions / Specifications / Coordination'),
 'process/site-and-installation':('split','sequence','Where the drawings','become real.','04 / Site & installation','#b7a28a','Survey / Craft / Fit'),
 'process/final-walkthrough':('cover','sequence','Every detail.','One final look.','05 / Final walkthrough','#a9b5a3','Test / Record / Care'),
 'planning/project-planning':('guide','notebook','A clear plan.','A confident start.','The project library / Budget & planning','#c9a56e','Scope / Phasing / The proposal'),
 'planning/materials-and-finishes':('guide','notebook','Look closer.','Choose thoughtfully.','The project library / Materials & finishes','#a3ad92','Construction / Surface / Texture'),
 'planning/warranty-and-aftercare':('guide','notebook','Care beyond','completion.','The project library / Warranty & aftercare','#91a5ae','Operation / Maintenance / Project records'),
 'about':('cover','none','Good spaces begin','with people.','About Galaxy Interiors','#baa883','People / Place / Purpose'),
 'contact':('contact','none','','','Begin your project','#d6b66b','Your space / Your priorities / Your next step'),
}

GALLERY_TITLES={
 'projects':'Places with personality.',
 'projects/city-loft':'Daily life, beautifully planned.',
 'projects/garden-apartment':'Living with the light.',
 'projects/private-suite':'A room of your own.',
 'services':'What will your space become?',
 'services/living-room-interiors':'Room to live a little.',
 'services/kitchen-design':'A kitchen, your way.',
 'services/bedroom-interiors':'Your quieter hours.',
 'services/wardrobes-and-joinery':'Everything in its place.',
 'services/dining-room-interiors':'Good company. Better spaces.',
 'services/pooja-room-and-units':'The quiet within.',
 'services/kids-room-interiors':'Space to grow.',
 'services/home-office-interiors':'Find your focus.',
 'services/whole-home-interiors':'A story in every room.',
 'services/office-interiors':'Spaces that work.',
 'services/retail-showroom-interiors':'A place for your point of view.',
 'services/restaurant-cafe-interiors':'Made for one more cup.',
 'services/home-renovation':'A fresh chapter.',
 'services/bathroom-interiors':'A pause in the everyday.',
 'services/design-and-3d-visualisation':'See it. Shape it. Make it yours.',
 'services/turnkey-interiors':'From approved to installed.',
 'process':'Every step, considered.',
 'process/discovery-and-brief':'The questions before the drawings.',
 'process/layout-and-concept':'Room to explore.',
 'process/detailed-design':'The beauty is in the detail.',
 'process/site-and-installation':'Design meets the making.',
 'process/final-walkthrough':'Ready for everyday life.',
 'planning/project-planning':'Decisions, made clearer.',
 'planning/materials-and-finishes':'A matter of material.',
 'planning/warranty-and-aftercare':'Made to last. Cared for well.',
}

def apply():
 manifest={p['page'].strip('/'):p for p in json.loads((ROOT/'output/design-demos-manifest.json').read_text(encoding='utf-8'))}
 report=[]
 for path,(hero,gallery,title,emphasis,identity,accent,focus) in PAGES.items():
  target=ROOT/path/'index.html';s=target.read_text(encoding='utf-8')
  backup=ROOT/'output/art-direction-backup'/path/'index.html'
  if not backup.exists():backup.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(target,backup)
  # Re-application starts from the known complete demo version.
  s=backup.read_text(encoding='utf-8')
  attrs=f' art-page art-hero-{hero} art-gallery-{gallery}'
  s=re.sub(r'<main class="([^"]+)"',lambda m:'<main class="'+m.group(1)+attrs+'" style="--art-accent:'+accent+'" data-art-page="'+path+'"',s,count=1)
  main=s.index('<main ')
  end=s.index('</section>',main)
  hero_html=s[main:end]
  if title:
   hero_html=re.sub(r'<h1\b[^>]*>.*?</h1>','<h1>'+escape(title)+' <br><i>'+escape(emphasis)+'</i></h1>',hero_html,count=1,flags=re.S)
   hero_html=re.sub(r'<p class="kicker">.*?</p>','<p class="kicker">'+escape(identity)+'</p>',hero_html,count=1,flags=re.S)
  if hero=='guide':
   photo=manifest[path]['demos'][0]['image']
   hero_html+='<figure class="art-guide-image"><img src="'+photo+'" alt="'+escape(identity,quote=True)+' — illustrative study" fetchpriority="high"><figcaption>Consider the detail. Plan the whole.</figcaption></figure>'
  s=s[:main]+hero_html+s[end:]
  focus_items=''.join('<span>'+escape(word.strip())+'</span>' for word in focus.split('/'))
  strip='<div class="art-focus"><span class="art-focus-label">'+escape(identity.split('/')[0].strip())+'</span><div>'+focus_items+'</div><a href="#'+('design-demos' if gallery!='none' else 'art-story')+'">'+('Explore the studies' if gallery!='none' else 'Discover the studio')+' <span aria-hidden="true">↓</span></a></div>'
  # Position the focus strip outside the hero and before the original introduction.
  end=s.index('</section>',s.index('<main '))+len('</section>')
  if hero!='contact':s=s[:end]+strip+s[end:]
  s=re.sub(r'<a class="dg-jump".*?</a>','',s,flags=re.S)
  if gallery!='none':
   start=s.index('<!-- DESIGN DEMOS START -->');stop=s.index('<!-- DESIGN DEMOS END -->',start)
   demo_html=s[start:stop]
   demo_html=re.sub(r'<h2 id="dg-title">.*?</h2>','<h2 id="dg-title">'+escape(GALLERY_TITLES[path])+'</h2>',demo_html,count=1,flags=re.S)
   # Turn the copy into a separately composed editorial block.
   demo_html=re.sub(r'(<h3>.*?</h3>.*?<a class="dg-brief".*?</a>)',r'<div class="dg-copy">\1</div>',demo_html,flags=re.S)
   demo_html=demo_html.replace('Explore the possibilities / 03 design demos',{
    'folio':'The design journal / Three connected studies',
    'editorial':'Rooms with character / Three design studies',
    'salon':'Around the table / Three ways to gather',
    'sanctuary':'Spaces to pause / Three considered studies',
    'atelier':'The design atelier / Explore three directions',
    'play':'A world of their own / Three room ideas',
    'commerce':'Built around people / Three spatial studies',
    'hospitality':'The atmosphere edit / Three design studies',
    'sequence':'From intention to detail / Three practical studies',
    'notebook':'The design notebook / Three worked examples',
    'directory':'Find your direction / Three design studies',
   }[gallery])
   s=s[:start]+demo_html+s[stop:]
  # The long-form content keeps its existing reveal/parallax hooks.
  if 'class="manifest' in s:s=s.replace('class="manifest','id="art-story" class="manifest',1)
  elif hero=='contact':s=s.replace('class="worksheet"','id="art-story" class="worksheet"',1)
  s=s.replace('</head>','<link rel="stylesheet" href="/assets/art-direction.css?v=1"></head>',1)
  s=s.replace('design-demos.js?v=2','design-demos.js?v=3')
  target.write_text(s,encoding='utf-8')
  report.append({'page':'/'+path+'/','hero':hero,'gallery':gallery,'accent':accent})
 (ROOT/'output/art-direction-manifest.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
 print('Art-directed',len(report),'pages across',len(set(p['gallery'] for p in report)),'gallery compositions')

if __name__=='__main__':apply()
