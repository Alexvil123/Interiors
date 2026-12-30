/* Native, keyboard-accessible concept viewer, with a no-JS gallery fallback. */
(() => {
 const source=document.getElementById('dg-demo-data');
 const gallery=document.querySelector('.dg-gallery');
 if(!source||!gallery)return;
 let items;
 try{items=JSON.parse(source.textContent);}catch{return;}
 // Working-room pages use a full-size design selector, rather than a card grid.
 if(document.querySelector('.art-gallery-atelier')){
  const cards=[...gallery.querySelectorAll('.dg-card')];
  const tabs=document.createElement('div');tabs.className='art-demo-tabs';
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Choose a design study');
  gallery.querySelector('.dg-heading').after(tabs);
  const buttons=items.map((item,i)=>{
   const button=document.createElement('button');button.type='button';button.id='art-demo-tab-'+i;
   button.setAttribute('role','tab');button.setAttribute('aria-controls','art-demo-panel-'+i);
   const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');
   const title=document.createElement('span');title.textContent=item.title;button.append(number,title);tabs.append(button);
   cards[i].id='art-demo-panel-'+i;cards[i].setAttribute('role','tabpanel');cards[i].setAttribute('aria-labelledby',button.id);
   return button;
  });
  const select=(active,focus=false)=>{
   cards.forEach((card,i)=>card.classList.toggle('is-active',i===active));
   buttons.forEach((button,i)=>{button.setAttribute('aria-selected',String(i===active));button.tabIndex=i===active?0:-1;});
   if(focus)buttons[active].focus();
  };
  buttons.forEach((button,i)=>{
   button.addEventListener('click',()=>select(i));
   button.addEventListener('keydown',event=>{
    let next=i;
    if(event.key==='ArrowRight')next=(i+1)%cards.length;
    else if(event.key==='ArrowLeft')next=(i+cards.length-1)%cards.length;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=cards.length-1;
    else return;
    event.preventDefault();select(next,true);
   });
  });
  select(0);gallery.classList.add('dg-atelier-ready');
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!reduced&&'IntersectionObserver' in window){
  gallery.classList.add('dg-motion-ready');
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(entry.isIntersecting){entry.target.classList.add('is-shown');observer.unobserve(entry.target);}
  }),{threshold:.08});
  gallery.querySelectorAll('.dg-card').forEach(card=>observer.observe(card));
  gallery.addEventListener('focusin',event=>event.target.closest('.dg-card')?.classList.add('is-shown'));
 }
 const modal=document.createElement('dialog');
 if(typeof modal.showModal!=='function')return;
 modal.className='dg-modal';modal.setAttribute('aria-labelledby','dg-modal-title');
 modal.setAttribute('data-lenis-prevent','');
 modal.innerHTML='<div class="dg-modal-top"><span class="dg-modal-count"></span><button class="dg-close" type="button" aria-label="Close design preview">Close ×</button></div><div class="dg-modal-body"><img class="dg-modal-image" alt=""><div class="dg-modal-copy"><p class="dg-modal-type">Illustrative design concept</p><h2 id="dg-modal-title"></h2><p class="dg-modal-description"></p><div class="dg-materials"><strong>Materials &amp; focus</strong><span></span></div><ul></ul><a class="dg-brief">Use this idea in my brief <span aria-hidden="true">↗</span></a></div></div><div class="dg-modal-bottom"><span class="dg-modal-caption">Concept imagery for design discussion. Dimensions, finishes and deliverables are confirmed during briefing.</span><div class="dg-modal-controls"><button class="dg-prev" type="button" aria-label="Previous design demo">←</button><button class="dg-next" type="button" aria-label="Next design demo">→</button></div></div>';
 document.body.append(modal);
 let index=0,opener=null;
 const set=indexToShow=>{
  index=(indexToShow+items.length)%items.length;
  const item=items[index];
  modal.querySelector('.dg-modal-count').textContent=`Demo ${String(index+1).padStart(2,'0')} / ${String(items.length).padStart(2,'0')}`;
  modal.querySelector('#dg-modal-title').textContent=item.title;
  const picture=modal.querySelector('.dg-modal-image');picture.sizes=item.sizes||'';picture.srcset=item.srcset||'';picture.src=item.image;picture.alt=item.alt;
  modal.querySelector('.dg-modal-description').textContent=item.description;
  modal.querySelector('.dg-materials span').textContent=item.materials;
  const list=modal.querySelector('ul');list.replaceChildren(...item.details.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
  modal.querySelector('.dg-brief').href=item.brief;
  modal.scrollTop=0;
 };
 gallery.querySelectorAll('.dg-view').forEach((button,i)=>button.addEventListener('click',()=>{
  opener=button;set(i);modal.showModal();window.__gxLenis?.stop?.();
 }));
 const close=()=>modal.close();
 modal.querySelector('.dg-close').addEventListener('click',close);
 modal.querySelector('.dg-prev').addEventListener('click',()=>set(index-1));
 modal.querySelector('.dg-next').addEventListener('click',()=>set(index+1));
 modal.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'){event.preventDefault();set(index-1);}
  if(event.key==='ArrowRight'){event.preventDefault();set(index+1);}
 });
 modal.addEventListener('click',event=>{if(event.target===modal){const r=modal.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}});
 modal.addEventListener('close',()=>{window.__gxLenis?.start?.();opener?.focus({preventScroll:true});});
})();
