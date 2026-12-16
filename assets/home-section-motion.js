/* Motion for service discovery and its adjacent brief CTA only. No pinning. */
(() => {
 const start = () => {
  const section=document.querySelector('.gx-discovery');
  const band=document.querySelector('.gx-cta');
  if(!section||!band)return false;
  if(section.dataset.motionReady)return true;
  section.dataset.motionReady='true';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const panel=band.querySelector('.gx-cta-inner');
  if(reduced.matches)return true;
  section.classList.add('gx-motion-discovery');
  band.classList.remove('gx-cta-reveal');
  band.classList.add('gx-motion-brief');
  section.querySelectorAll('.gx-discovery-reveal').forEach(el=>el.classList.remove('gx-discovery-reveal'));

  const masks=heading=>{
   if(!heading||heading.dataset.motionMask)return;
   heading.dataset.motionMask='true';
   const label=heading.innerText.replace(/\s+/g,' ').trim();
   heading.setAttribute('aria-label',label);
   const nodes=[...heading.childNodes];
   heading.replaceChildren();
   for(const node of nodes){
    if(node.nodeName==='BR'||!node.textContent.trim())continue;
    const mask=document.createElement('span');mask.className='gx-motion-mask';mask.setAttribute('aria-hidden','true');
    const line=document.createElement('span');line.className='gx-motion-line';
    line.append(node);mask.append(line);heading.append(mask);
   }
  };
  masks(section.querySelector('h2'));masks(panel.querySelector('h2'));

  const rule=document.createElement('span');rule.className='gx-motion-rule';rule.setAttribute('aria-hidden','true');
  section.querySelector('.gx-discovery-heading').append(rule);
  const items=[];
  const add=(el,delay=0)=>{if(!el)return;el.classList.add('gx-motion-item');el.style.setProperty('--gx-delay',delay+'ms');items.push(el);};
  const head=section.querySelector('.gx-discovery-heading');
  add(head.querySelector('.gx-discovery-kicker'));
  head.querySelectorAll('.gx-motion-mask').forEach((el,i)=>add(el,100+i*110));
  add(head.querySelector('p:not(.gx-discovery-kicker)'),200);
  const pictures=[...section.querySelectorAll('.gx-discovery-image')];
  pictures.forEach((picture,index)=>{
   picture.classList.add('gx-motion-picture');
   const copy=picture.parentElement.querySelector(':scope > div');
   [...copy.children].forEach((el,i)=>add(el,i*85+index*65));
  });
  const support=section.querySelector('.gx-discovery-support');
  [...support.querySelector(':scope > div').children].forEach((el,i)=>add(el,i*100));
  support.querySelectorAll('nav a').forEach((a,i)=>{
   const text=[...a.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
   if(text){const label=document.createElement('span');label.className='gx-motion-row-label';text.replaceWith(label);label.append(text);}
   const number=document.createElement('span');number.className='gx-motion-row-number';number.setAttribute('aria-hidden','true');number.textContent=String(i+1).padStart(2,'0');a.prepend(number);
   a.classList.add('gx-motion-service-row');add(a,i*95);
  });
  [...section.querySelector('.gx-discovery-bottom').children].forEach((el,i)=>add(el,i*100));
  add(panel.querySelector('.gx-cta-kicker'));
  panel.querySelectorAll('.gx-motion-mask').forEach((el,i)=>add(el,120+i*130));
  add(panel.querySelector('.gx-cta-text'),200);
  panel.querySelectorAll('.gx-cta-actions a').forEach((el,i)=>add(el,280+i*110));

  const io=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('gx-motion-entered');io.unobserve(entry.target);}
  },{rootMargin:'0px 0px -7% 0px',threshold:0});
  items.forEach(el=>io.observe(el));
  const revealFocus=event=>{
   const owner=event.currentTarget;
   owner.querySelectorAll('.gx-motion-item').forEach(el=>el.classList.add('gx-motion-entered'));
   owner.classList.add('gx-motion-focused');
  };
  section.addEventListener('focusin',revealFocus);band.addEventListener('focusin',revealFocus);

  const clamp=value=>Math.max(0,Math.min(1,value));
  let frame=0;
  const update=()=>{
   frame=0;
   if(reduced.matches)return;
   const vh=innerHeight;
   const mobile=matchMedia('(max-width:767px)').matches;
   for(const picture of pictures){
    const box=picture.getBoundingClientRect();
    if(box.top>vh*1.4||box.bottom<-vh*.4)continue;
    const open=clamp((vh*.94-box.top)/(vh*.64));
    const travel=clamp((vh-box.top)/(vh+box.height));
    picture.style.setProperty('--gx-open',open.toFixed(4));
    picture.style.setProperty('--gx-image-y',((travel-.5)*(mobile?16:28)).toFixed(2)+'px');
    picture.style.setProperty('--gx-image-scale',(1.15-travel*.065).toFixed(4));
   }
   const headBox=head.getBoundingClientRect();
   rule.style.setProperty('--gx-rule',clamp((vh*.9-headBox.top)/(vh*.48)).toFixed(4));
   const box=panel.getBoundingClientRect();
   if(box.top<vh*1.3&&box.bottom>-vh*.3){
    const progress=clamp((vh*.95-box.top)/(vh*.55));
    panel.style.setProperty('--gx-brief-progress',progress.toFixed(4));
   }
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  reduced.addEventListener('change',()=>{
   if(reduced.matches)items.forEach(el=>el.classList.add('gx-motion-entered'));
   else schedule();
  });
  section.querySelectorAll('img').forEach(img=>{if(!img.complete)img.addEventListener('load',schedule,{once:true});});
  document.fonts?.ready.then(()=>{schedule();dispatchEvent(new Event('resize'));});
  requestAnimationFrame(()=>{update();dispatchEvent(new Event('resize'));});
  return true;
 };
 if(start())return;
 const observer=new MutationObserver(()=>{if(start())observer.disconnect();});
 observer.observe(document.body,{childList:true,subtree:true});
})();
