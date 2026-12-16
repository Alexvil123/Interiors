/* Enhancements attach after the existing home has hydrated. */
(() => {
 const home=Boolean(document.querySelector('script[src*="/_next/"]'));
 const profilePromise=fetch('/assets/studio-profile.json').then(r=>r.ok?r.json():{}).catch(()=>({}));
 window.galaxyStudioProfile=profilePromise;
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
 const link=(text,url)=>{const a=make('a','',text);a.href=url;return a;};
 function mount(){
  if(home&&!document.querySelector('.galaxy-nav')?.dataset.enhanced){requestAnimationFrame(mount);return;}
  if(document.documentElement.dataset.refinements)return;
  document.documentElement.dataset.refinements='ready';
  if(home){
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    document.documentElement.classList.add('gx-reduced-home');
    const collection=make('section','gx-upgrade gx-reduced-collection');
    collection.innerHTML='<div class="gx-upgrade-head"><div><p class="gx-eyebrow">Inside the apartment</p><h2>Three rooms, one considered home.</h2></div><p>A quieter way to explore the collection, with the same rooms and design detail.</p></div><div class="gx-commercial-grid">'+[
      ['luxury-studio-living.jpg','Living, comfortably.','Ivory and walnut living room with a fluted TV wall','Seating, media storage and a clear route to the balcony.'],
      ['luxury-studio-bedroom.jpg','Slower mornings.','Dusty rose bedroom with fitted wardrobes','A restful bed wall, practical storage and soft bedside light.'],
      ['luxury-studio-kitchen.jpg','Room for the everyday.','Navy and white modular kitchen','Quartz worktops, fitted storage and considered task lighting.']
    ].map(([image,title,alt,text])=>'<article class="gx-commercial-card"><img src="/assets/images/'+image+'" alt="'+alt+'" loading="lazy"><h3>'+title+'</h3><p>'+text+'</p></article>').join('')+'</div>';
    document.querySelector('main>section:first-child')?.after(collection);
   }
   const hero=document.querySelector('main>section:first-child');
   const shortcuts=make('div','gx-hero-shortcuts');
   shortcuts.append(make('p','','Homes. Workplaces. Spaces for your business.'));
   const nav=make('nav','gx-mini-nav');nav.setAttribute('aria-label','Find your interior service');
   for(const[label,url]of [['Residential','/services/#residential'],['Commercial','/services/#commercial'],['Renovation','/services/#execution'],['Start your brief','/contact/#brief']])nav.append(link(label,url));
   shortcuts.append(nav);hero?.append(shortcuts);
   const visible=()=>shortcuts.classList.toggle('is-past-intro',scrollY>innerHeight*.35);
   addEventListener('scroll',visible,{passive:true});visible();
  }
  const footer=document.querySelector('.studio-footer,main>footer#contact');
  if(footer&&!footer.querySelector('.gx-footer-contact')){
   const row=make('div','gx-footer-contact'),copy=make('p');copy.append(make('strong','','A space worth talking about.'),document.createTextNode('Residential · Commercial · Renovation'));
   const nav=make('nav','gx-mini-nav');nav.setAttribute('aria-label','Studio contact');nav.append(link('Prepare your project brief ↗','/contact/#brief'));row.append(copy,nav);(footer.querySelector('.footer-frame')||footer).append(row);
   profilePromise.then(profile=>{
    if(profile.phone)nav.append(link('Call the studio','tel:'+profile.phone.replace(/[^+\d]/g,'')));
    if(profile.email)nav.append(link('Email the studio','mailto:'+profile.email));
    if(profile.whatsapp){const a=link('WhatsApp','https://wa.me/'+profile.whatsapp.replace(/\D/g,''));a.target='_blank';a.rel='noopener';nav.append(a);}
    if(profile.cities?.length)copy.append(make('span','',' · '+profile.cities.join(' · ')));
   });
  }
  profilePromise.then(profile=>document.querySelectorAll('[data-studio-profile]').forEach(host=>{
   if(!profile.address&&!profile.cities?.length&&!profile.team?.length&&!profile.email&&!profile.phone)return;
   host.hidden=false;
   if(profile.address)host.append(make('address','',profile.address));
   if(profile.cities?.length)host.append(make('p','','Project locations: '+profile.cities.join(', ')));
   if(profile.phone)host.append(link(profile.phone,'tel:'+profile.phone.replace(/[^+\d]/g,'')));
   if(profile.email)host.append(link(profile.email,'mailto:'+profile.email));
   for(const person of profile.team||[]){const card=make('article');card.append(make('h3','',person.name),make('p','',person.role));host.append(card);}
  }));
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver'in window){
   const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-visible');observer.unobserve(e.target);}}),{threshold:.05});
   document.querySelectorAll('.gx-upgrade').forEach(section=>{section.setAttribute('data-gx-motion','');section.querySelectorAll('.gx-item').forEach(el=>observer.observe(el));section.addEventListener('focusin',e=>e.target.closest('.gx-item')?.classList.add('is-visible'));});
  }
  requestAnimationFrame(()=>dispatchEvent(new Event('resize')));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
