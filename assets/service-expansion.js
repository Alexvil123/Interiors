/* Page-specific marquee copy; the shared motion implementation remains unchanged. */
(() => {
 const topics = {
  'city-loft':['The City Apartment','Fitted storage','Marble-look finishes','Everyday living'],
  'garden-apartment':['The Garden Apartment','Daylight','Balcony views','Timber & upholstery'],
  'private-suite':['The Private Suite','Soft upholstery','Fitted wardrobes','Restful lighting'],
  'kitchen-design':['Modular kitchen','Storage planning','Worktop lighting','Made for cooking'],
  'wardrobes-and-joinery':['Wardrobes & storage','Hardware','Internal organisation','Considered joinery'],
  'whole-home-interiors':['Full home interiors','Connected spaces','Coordinated details','Everyday comfort'],
  'office-interiors':['Workplaces','Focus & collaboration','Acoustic comfort','Considered details'],
  'retail-showroom-interiors':['Retail spaces','Product stories','Customer journeys','Light & display'],
  'restaurant-cafe-interiors':['Gather','Dine','Atmosphere','Thoughtful service'],
  'home-renovation':['Retain','Renew','Reimagine','A better everyday'],
  'bathroom-interiors':['Stone & water','Wet & dry','Practical storage','A calmer start'],
  'design-and-3d-visualisation':['Space planning','Materials','3D perspectives','Design details'],
  'turnkey-interiors':['Design','Coordinate','Install','Handover'],
  'project-planning':['Scope','Budget','Milestones','Clear decisions'],
  'materials-and-finishes':['Timber','Stone','Texture','Everyday function'],
  'warranty-and-aftercare':['Handover','Care','Documentation','Lasting value'],
  'pooja-room-and-units':['Daily rituals','Teak & stone','Considered light','A personal space'],
  'kids-room-interiors':['Study','Play','Rest','Room to grow']
 };
 const apply = () => {
  const key=location.pathname.split('/').filter(Boolean).pop();
  const words=topics[key];const track=document.querySelector('.m-marquee .m-track');
  if(!words||!track)return;
  const content=document.createDocumentFragment();
  for(let i=0;i<4;i++)for(const word of words){const span=document.createElement('span');span.textContent=word;const mark=document.createElement('b');mark.textContent='✦';span.append(mark);content.append(span);}
  track.replaceChildren(content);dispatchEvent(new Event('resize'));
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(apply));else requestAnimationFrame(apply);
})();
