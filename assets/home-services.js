/* Additional service discovery only. Hero, gallery and pinned scene code stays intact. */
(() => {
 const insert = () => {
  const anchor=document.querySelector('.gx-cta');
  if (!anchor || document.querySelector('.gx-discovery')) return Boolean(anchor);
  const section=document.createElement('section');
  section.className='gx-discovery';section.id='design-services';
  section.setAttribute('aria-labelledby','gx-discovery-title');
  section.innerHTML=`<div class="gx-discovery-heading"><p class="gx-discovery-kicker">THE SPACES WE SHAPE</p><h2 id="gx-discovery-title" class="font-serif">For the way you live.<br><em>And the way you work.</em></h2><p>A complete home, a place of business or a thoughtful renovation. Find the right starting point for your space.</p></div>
  <div class="gx-discovery-sectors">
   <article class="gx-discovery-sector"><a class="gx-discovery-image" href="/services/#residential" aria-label="Explore residential interiors"><img src="/assets/images/expanded-home-residential.jpg" srcset="/assets/images/phone/expanded-home-residential.webp 1536w, /assets/images/expanded-home-residential.jpg 3000w" sizes="(max-width:600px) 512px, 3000px" alt="Walnut and sage-grey apartment living room with a rust accent chair" width="1536" height="1024" loading="lazy" decoding="async"></a><div><p class="gx-discovery-kicker">01 / RESIDENTIAL</p><h3 class="font-serif">A home, considered.</h3><p>Living rooms, kitchens, bedrooms, wardrobes, dining, pooja spaces, kids’ rooms and complete homes.</p><a class="gx-discovery-link" href="/services/#residential">Explore home interiors <span aria-hidden="true">↗</span></a></div></article>
   <article class="gx-discovery-sector"><a class="gx-discovery-image" href="/services/#commercial" aria-label="Explore commercial interiors"><img src="/assets/images/expanded-home-commercial.jpg" srcset="/assets/images/phone/expanded-home-commercial.webp 1536w, /assets/images/expanded-home-commercial.jpg 3000w" sizes="(max-width:600px) 512px, 3000px" alt="Contemporary office lounge with cobalt chairs and an ivory reception counter" width="1536" height="1024" loading="lazy" decoding="async"></a><div><p class="gx-discovery-kicker">02 / COMMERCIAL</p><h3 class="font-serif">A place with purpose.</h3><p>Offices and workspaces, retail and showrooms, restaurants and cafés. Spaces shaped around people and business.</p><a class="gx-discovery-link" href="/services/#commercial">Explore commercial interiors <span aria-hidden="true">↗</span></a></div></article>
  </div>
  <div class="gx-discovery-support"><div><p class="gx-discovery-kicker">FROM IDEA TO INSTALLATION</p><h3 class="font-serif">The support your space needs.</h3></div><nav aria-label="Renovation and execution services"><a href="/services/home-renovation/">Home renovation <span aria-hidden="true">↗</span></a><a href="/services/bathroom-interiors/">Bathroom interiors <span aria-hidden="true">↗</span></a><a href="/services/design-and-3d-visualisation/">Design & 3D visualisation <span aria-hidden="true">↗</span></a><a href="/services/turnkey-interiors/">Turnkey execution <span aria-hidden="true">↗</span></a></nav></div>
  <div class="gx-discovery-bottom"><p>Planning a project? Start with your city, floor plan and priorities. Service availability and site requirements are confirmed during briefing.</p><a class="gx-discovery-link" href="/planning/project-planning/">Explore the planning guide <span aria-hidden="true">↗</span></a></div><p class="gx-discovery-note">Illustrative interior design concepts.</p>`;
  anchor.before(section);
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
   const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}
   }),{rootMargin:'0px 0px -6% 0px',threshold:0});
   section.querySelectorAll('.gx-discovery-heading,.gx-discovery-sector,.gx-discovery-support,.gx-discovery-bottom').forEach(el=>{el.classList.add('gx-discovery-reveal');observer.observe(el);});
   section.addEventListener('focusin',()=>section.querySelectorAll('.gx-discovery-reveal').forEach(el=>el.classList.add('is-visible')));
  }
  const refresh=()=>dispatchEvent(new Event('resize'));
  section.querySelectorAll('img').forEach(img=>{if(!img.complete)img.addEventListener('load',refresh,{once:true});});
  requestAnimationFrame(refresh);
  return true;
 };
 if(insert())return;
 const observer=new MutationObserver(()=>{if(insert())observer.disconnect();});
 observer.observe(document.body,{childList:true,subtree:true});
})();
