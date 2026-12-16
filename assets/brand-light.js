/* A local spotlight over the studio wordmark, shared across all pages. */
(() => {
 const isHome=Boolean(document.querySelector('script[src*="/_next/"]'));
 if(isHome)return;
 const mount=()=>{
  if(document.querySelector('.gx-brand-light'))return true;
  const footer=document.querySelector('.studio-footer');
  if(!footer)return false;
  const band=document.createElement('section');
  band.className='gx-brand-light';band.setAttribute('aria-label','Design. Craft. Transform.');
  const words='<span class="gx-phrase-word">Design</span><span class="gx-phrase-dot">·</span><span class="gx-phrase-word gx-phrase-craft">Craft</span><span class="gx-phrase-dot">·</span><span class="gx-phrase-word">Transform</span>';
  band.innerHTML='<div class="gx-brand-light-surface" tabindex="0" role="img" aria-label="Design. Craft. Transform. Move the cursor to illuminate the lettering."><span class="gx-brand-light-base" aria-hidden="true">'+words+'</span><span class="gx-brand-light-glow" aria-hidden="true">'+words+'</span></div>';
  footer.prepend(band);
  const surface=band.firstElementChild;
  const sweep=surface.lastElementChild.cloneNode(true);
  sweep.className='gx-brand-light-sweep';surface.append(sweep);
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal=()=>band.classList.add('is-revealed');
  if(!reducedMotion&&'IntersectionObserver' in window){
   band.classList.add('has-reveal');
   const entryObserver=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){reveal();entryObserver.disconnect();}
   },{threshold:.15});
   entryObserver.observe(band);
   surface.addEventListener('focus',reveal);
  }else reveal();
  let frame=0,point=null;
  const draw=()=>{
   frame=0;if(!point)return;
   const rect=surface.getBoundingClientRect();
   const textRect=surface.lastElementChild.getBoundingClientRect();
   surface.style.setProperty('--gx-text-x',(point.x-textRect.left)+'px');
   surface.style.setProperty('--gx-text-y',(point.y-textRect.top)+'px');
   surface.style.setProperty('--gx-light-x',Math.max(0,Math.min(rect.width,point.x-rect.left))+'px');
   surface.style.setProperty('--gx-light-y',Math.max(0,Math.min(rect.height,point.y-rect.top))+'px');
  };
  const light=event=>{point={x:event.clientX,y:event.clientY};surface.classList.add('is-lit');if(!frame)frame=requestAnimationFrame(draw);};
  surface.addEventListener('pointerenter',light);
  surface.addEventListener('pointermove',light,{passive:true});
  surface.addEventListener('pointerdown',light,{passive:true});
  const dim=()=>surface.classList.remove('is-lit');
  surface.addEventListener('pointerleave',dim);
  surface.addEventListener('pointercancel',dim);
  surface.addEventListener('pointerup',event=>{if(event.pointerType==='touch')dim();});
  surface.addEventListener('focus',()=>{for(const key of ['--gx-light-x','--gx-light-y','--gx-text-x','--gx-text-y'])surface.style.setProperty(key,'50%');surface.classList.add('is-lit');});
  surface.addEventListener('blur',dim);
  document.fonts?.ready.then(()=>dispatchEvent(new Event('resize')));
  requestAnimationFrame(()=>dispatchEvent(new Event('resize')));
  return true;
 };
 if(mount())return;
 const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
 observer.observe(document.body,{childList:true,subtree:true});
})();
