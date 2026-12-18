"""Curated, page-specific scroll narratives using each page's own concept imagery."""
from pathlib import Path
import re,json

ROOT=Path(__file__).resolve().parents[1]
STORIES={
'services':('Find the space. Follow its story.', [('Live','A home shaped around daily life.'),('Work','Spaces that support people and business.'),('Transform','Bring the design and execution together.')]),
'living-room-interiors':('From a room to a place to live.', [('Make room','Seating and circulation come first.'),('Frame the everyday','Bring the TV wall, display and fitted storage together.'),('Set the atmosphere','Let materials and layered light complete the room.')]),
'kitchen-design':('A kitchen, built around your day.', [('Trace the movement','Prepare, cook and serve with a clear route between them.'),('Give everything a place','Let cabinetry answer the way you use the kitchen.'),('Resolve the close-up','Worktops, lighting and hardware bring the plan into focus.')]),
'bedroom-interiors':('A quieter room. A richer everyday.', [('Create calm','Begin with the bed, daylight and comfortable movement.'),('Make space','Bring dressing and storage into the same visual language.'),('Soften the evening','Texture and bedside light change the way the room feels.')]),
'wardrobes-and-joinery':('Behind every beautiful front.', [('An inventory','Start with the things the wardrobe needs to hold.'),('An arrangement','Give everyday pieces and occasional items their own place.'),('A crafted finish','Consider the shutters, hardware and smallest junction.')]),
'dining-room-interiors':('More than a place at the table.', [('Gather','Arrange the table around conversation and easy movement.'),('Keep close','Let crockery and serving storage support the meal.'),('Stay longer','Bring warmth through surfaces, upholstery and light.')]),
'pooja-room-and-units':('A moment of stillness, made spatial.', [('Find its place','A compact niche or a dedicated room begins with a considered location.'),('Frame the ritual','Plan the platform, storage and daily use together.'),('Let light settle','Materials and gentle illumination create a quiet focus.')]),
'kids-room-interiors':('A little world, with room to grow.', [('Room to imagine','Balance sleeping, play and clear movement.'),('Room to focus','Give study and accessible storage a considered place.'),('Room to grow','Plan adaptable furniture around changing routines.')]),
'home-office-interiors':('From a spare corner to a focused day.', [('Find the focus','Position the desk around daylight and a comfortable view.'),('Clear the surface','Bring cables, books and equipment into fitted storage.'),('Work into the evening','Balance task light with a calm room atmosphere.')]),
'whole-home-interiors':('One home. A connected story.', [('The shared spaces','Begin where the household gathers and moves.'),('The personal spaces','Let bedrooms and storage answer individual routines.'),('The connecting details','Carry materials and lighting through the home.')]),
'office-interiors':('A workplace, from arrival to focus.', [('First impressions','Welcome people with a clear reception and arrival route.'),('Everyday work','Balance collaboration, concentration and useful support spaces.'),('A shared identity','Bring the workplace together through materials and light.')]),
'retail-showroom-interiors':('From first glance to closer look.', [('Attract','Give the arrival and first display a clear point of view.'),('Discover','Let circulation guide customers through the collection.'),('Remember','Resolve display lighting, materials and brand detail together.')]),
'restaurant-cafe-interiors':('The setting is part of the occasion.', [('Arrive','Create an inviting threshold and a clear first impression.'),('Settle in','Balance seating, atmosphere and the service route.'),('Serve well','Bring front-of-house experience and working detail together.')]),
'home-renovation':('Keep the character. Rewrite the everyday.', [('Look again','Understand what is worth retaining before changing the room.'),('Rework','Let new arrangements solve the existing friction points.'),('Bring together','Connect retained character with the new material language.')]),
'bathroom-interiors':('An everyday ritual, thoughtfully framed.', [('Plan the space','Separate movement, wet use and practical storage.'),('Layer the surfaces','Consider stone, tile and the way junctions meet.'),('Finish with light','Let mirrors, fittings and illumination work together.')]),
'bathrooms-and-lighting':('Surface. Reflection. Light.', [('Arrange','Plan the room around use and clear movement.'),('Reflect','Bring the vanity and mirror into proportion.'),('Illuminate','Balance practical task lighting with atmosphere.')]),
'design-and-3d-visualisation':('From an idea to a room you can see.', [('Imagine','Translate the brief into an initial spatial direction.'),('Explore','Compare the arrangement and the visual character.'),('Resolve','Use the selected views to discuss materials and detail.')]),
'turnkey-interiors':('The idea. The making. The space.', [('Set the direction','Establish the layout, scope and agreed priorities.'),('Coordinate the making','Bring drawings, materials and site responsibilities together.'),('Bring it home','Review the installation and handover against the agreed scope.')]),
'projects':('Three perspectives on contemporary living.', [('City living','A compact home with fitted detail and a clear daily rhythm.'),('Garden living','A softer relationship with daylight and the outdoors.'),('Private living','A quieter study in rest, storage and material warmth.')]),
'city-loft':('A city home, revealed in layers.', [('Open the room','Consider how the living spaces connect.'),('Shape the everyday','Let fitted elements make the available space useful.'),('Find the character','Bring contrast, texture and light into balance.')]),
'garden-apartment':('Follow the daylight home.', [('Let it in','Give natural light and the outside view a central role.'),('Live around it','Arrange gathering and resting spaces around that openness.'),('Carry the warmth','Timber and soft textures connect the spaces.')]),
'private-suite':('A retreat, from threshold to detail.', [('Slow the pace','Begin with a room that feels composed and restful.'),('Make it personal','Resolve dressing, bedside use and fitted storage.'),('Quiet the detail','Let softness, texture and gentle lighting finish the story.')]),
'process':('From the first conversation to the last detail.', [('Listen','Understand the people, the place and the priorities.'),('Resolve','Bring the layout, design and technical decisions together.'),('Realise','Coordinate the making, review and handover.')]),
'discovery-and-brief':('A good room begins with a good question.', [('The people','Understand routines, priorities and the way the space is used.'),('The place','Read the plan, the existing conditions and the constraints.'),('The brief','Bring the important decisions into one shared direction.')]),
'layout-and-concept':('Before the finishes, find the flow.', [('Read the plan','Understand movement, daylight and the available area.'),('Test the arrangement','Compare how the proposed layout supports daily use.'),('Set the direction','Bring spatial decisions and material mood together.')]),
'detailed-design':('A design becomes a set of decisions.', [('Draw the junction','Resolve how surfaces and components meet.'),('Select the material','Use samples to refine the intended character.'),('Coordinate the detail','Bring cabinetry, lighting and site information together.')]),
'site-and-installation':('Where the drawing meets the room.', [('Prepare','Check site readiness and the agreed sequence.'),('Coordinate','Bring the trades and fitted components together.'),('Review','Check the installed result against the approved detail.')]),
'final-walkthrough':('The final look is a closer look.', [('Walk through','Review the room in use, from doors to lighting.'),('Record the detail','Note outstanding items and agree the next steps.'),('Settle in','Bring care information and handover records together.')]),
'project-planning':('Turn an intention into a clear brief.', [('Set priorities','Decide what the project should solve first.'),('Build the scope','Separate essentials, options and specialist requirements.'),('Plan the commitment','Discuss the quotation, timing and agreed stages together.')]),
'materials-and-finishes':('A room is felt in its materials.', [('Look at the surface','Compare tone, grain and the way the finish meets light.'),('Understand the making','Look behind the finish at the substrate and hardware.'),('Bring them together','Approve related materials as a coordinated palette.')]),
'warranty-and-aftercare':('A considered space deserves considered care.', [('Know the material','Understand the care needed by the selected surfaces.'),('Keep the records','Bring product details and agreed coverage into the handover.'),('Plan the aftercare','Confirm the right contact and process for future concerns.')]),
'about':('People. Materials. A point of view.', [('Listen first','Start with the person who will live or work in the space.'),('Look closely','Understand the material, the light and the way things are made.'),('Design together','Let practical choices and visual character support each other.')]),
'contact':('Your next space starts with a conversation.', [('Your space','Tell us where the project is and what you want to change.'),('Your priorities','Share the routines, references and details that matter.'),('Your brief','Review your ideas and choose how to share the prepared brief.')]),
}
STORY_IMAGES={
 'about':[
  ('story-about-consultation-v1.webp','Design discussion over an apartment floor plan and tactile samples at a walnut studio table','65% 55%'),
  ('story-about-materials-v1.webp','Marble, walnut, limestone, linen and olive upholstery samples in a daylight material library','60% 50%'),
  ('story-about-finished-v1.webp','Contemporary living and dining concept with an ivory sofa, plum armchair and walnut cabinetry','53% 50%'),
 ],
 'contact':[
  ('story-contact-space-v1.webp','Contemporary apartment foyer with walnut storage, a teal bench and a view into the living room','55% 50%'),
  ('story-contact-priorities-v1.webp','Floor plan, textile swatches, oak and limestone samples arranged as a project moodboard','55% 55%'),
  ('story-contact-brief-v1.webp','Prepared project folder with a floor plan, interior sketch and finish samples on an oak desk','60% 55%'),
 ]
}
assets='<link rel="stylesheet" href="/assets/visual-story.css?v=2"><script defer src="/assets/visual-story.js?v=2"></script>'
count=0
for folder in ('services','projects','process','planning','about','contact'):
 for path in (ROOT/folder).rglob('index.html'):
  text=path.read_text(encoding='utf-8')
  if '</main>' not in text:
   path.write_text(text.replace(assets,''),encoding='utf-8')
   continue
  key=path.parent.name
  title,beats=STORIES[key]
  match=re.search(r'<script id="dg-demo-data" type="application/json">(.*?)</script>',text,re.S)
  demos=json.loads(match.group(1)) if match else []
  if key in STORY_IMAGES:
   frames=[dict(title=t,copy=c,image='/assets/images/'+STORY_IMAGES[key][i][0],alt=STORY_IMAGES[key][i][1],position=STORY_IMAGES[key][i][2],width=1536,height=1024) for i,(t,c) in enumerate(beats)]
  else:
   if len(demos)<3:raise ValueError(f'{path}: provide three real visual assets before creating a story')
   frames=[dict(title=t,copy=c,image=demos[i]['image'],alt=demos[i].get('alt',demos[i]['title'])) for i,(t,c) in enumerate(beats)]
  data='<script id="gx-visual-story-data" type="application/json">'+json.dumps(dict(title=title,frames=frames,kind=folder),ensure_ascii=False).replace('</','<\\/')+'</script>'
  text=re.sub(r'<script id="gx-visual-story-data" type="application/json">.*?</script>','',text,flags=re.S)
  text=re.sub(r'/assets/visual-story\.(css|js)\?v=\d+',r'/assets/visual-story.\1?v=2',text)
  if '/assets/visual-story.js' not in text:text=text.replace('</head>',assets+'</head>',1)
  text=text.replace('</main>',data+'</main>',1)
  path.write_text(text,encoding='utf-8')
  count+=1
print(f'Built {count} page-specific visual narratives; redirect aliases skipped.')
