/* Reading choreography for the existing copy: no content replacement, scroll lock or hidden text. */
(() => {
 function init() {
  const main=document.querySelector('main.ed');
  if(!main||main.dataset.textScroll)return;
  main.dataset.textScroll='ready';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const records=new Map(), active=new Set();
  let frame=0;
  const paragraphs=main.querySelectorAll('.manifest>div>p,.manifest>p,.feature-pair>div>p,.wrap>p,.category-chapters article p,.gx-upgrade-head>p,.gx-stage-list article>p,.principles article>p,.gx-evidence-row article>p,.gx-choice-list details>p,.servicebody p,.casebody p,.stage p,.expansion-scope p,.expansion-steps article p');
  paragraphs.forEach(p=>{
   if(p.matches('.kicker,.gx-eyebrow,.gx-note')||p.closest('.vs-story,.dg-gallery,.worksheet,.contactgrid,.faq')||p.querySelector('a,button,input,select,textarea')||p.textContent.trim().split(/\s+/).length<12)return;
   const words=[];
   const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
   const nodes=[]; while(walker.nextNode())nodes.push(walker.currentNode);
   nodes.forEach(node=>{
    const fragment=document.createDocumentFragment();
    node.nodeValue.split(/(\s+)/).forEach(part=>{
     if(!part)return;
     if(/^\s+$/.test(part)){fragment.append(part);return;}
     const span=document.createElement('span');span.className='tx-word';span.textContent=part;words.push(span);fragment.append(span);
    });
    node.replaceWith(fragment);
   });
   p.classList.add('tx-reading');
   if(p.closest('.gx-workbook'))p.classList.add('tx-paper');
   records.set(p,{kind:'reading',words,read:0});
  });
  let sequenceNumber=0;
  main.querySelectorAll('.wrap').forEach(section=>{
   const heading=section.querySelector(':scope>h2');
   const list=section.querySelector(':scope>.principles,:scope>.expansion-steps');
   if(heading&&list&&list.children.length>1){
    section.classList.add('tx-sequence');list.classList.add('tx-sequence-list');
    const title=document.createElement('div');title.className='tx-sequence-title';
    const kicker=section.querySelector(':scope>.kicker');if(kicker)title.append(kicker);
    title.append(heading);section.prepend(title);
    if(!section.id)section.id='reading-sequence-'+(++sequenceNumber);
   }
  });
  main.querySelectorAll('.manifest,.category-chapters').forEach(el=>el.classList.add('tx-editorial'));
  main.querySelectorAll('.category-chapters>article').forEach((article,index)=>{
   const heading=article.querySelector(':scope>h2,:scope>div>h2');
   if(!heading)return;
   const title=document.createElement('div');title.className='tx-chapter-title';
   const kicker=article.querySelector(':scope>.kicker');if(kicker)title.append(kicker);
   title.append(heading);article.prepend(title);article.classList.add('tx-chapter');
   if(!article.id)article.id='reading-chapter-'+(index+1);
  });
  const cards=main.querySelectorAll('.tx-sequence-list>article,.gx-stage-list>article,.category-chapters>article,.expansion-checklist>li,.gx-document tbody>tr');
  cards.forEach(el=>{
   el.classList.add('tx-focus');records.set(el,{kind:'focus'});
  });
  main.querySelectorAll('.gx-plan-diagram').forEach(svg=>{
   const paths=[...svg.querySelectorAll(':scope>path[stroke]:not([stroke-dasharray])')].map(path=>{
    const length=path.getTotalLength();
    path.style.strokeDasharray=length;
    return{path,length};
   });
   if(paths.length)records.set(svg,{kind:'diagram',paths});
  });
  const update=()=>{
   frame=0;
   if(reduced.matches)return;
   const vh=innerHeight;
   // Read all layout first, then update classes and composited strokes.
   const visible=[...active].map(el=>({el,record:records.get(el),box:el.getBoundingClientRect()}));
   visible.forEach(({el,record,box})=>{
    if(record.kind==='reading'){
     const progress=Math.max(0,Math.min(1,(vh*.83-box.top)/(box.height+vh*.18)));
     const count=Math.round(progress*record.words.length);
     if(count!==record.read){
      for(let i=Math.min(count,record.read);i<Math.max(count,record.read);i++)record.words[i].classList.toggle('tx-read',i<count);
      record.read=count;
     }
    }else if(record.kind==='focus'){
     const progress=Math.max(0,Math.min(1,(vh*.82-box.top)/(box.height+vh*.22)));
     el.style.setProperty('--tx-progress',progress.toFixed(3));
     el.classList.toggle('tx-current',box.top<vh*.68&&box.bottom>vh*.25);
    }else{
     const progress=Math.max(0,Math.min(1,(vh*.92-box.top)/(box.height*.8)));
     record.paths.forEach(({path,length})=>path.style.strokeDashoffset=(length*(1-progress)).toFixed(2));
    }
   });
  };
  const schedule=()=>{if(!frame&&!reduced.matches)frame=requestAnimationFrame(update);};
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{if(entry.isIntersecting)active.add(entry.target);else active.delete(entry.target);});schedule();
  },{rootMargin:'25% 0px'});
  records.forEach((_,el)=>observer.observe(el));
  const preference=()=>{
   main.classList.toggle('tx-still',reduced.matches);
   if(reduced.matches){
    if(frame)cancelAnimationFrame(frame);frame=0;
    records.forEach((record,el)=>{
     if(record.kind==='reading'){record.words.forEach(word=>word.classList.add('tx-read'));record.read=record.words.length;}
     if(record.kind==='diagram')record.paths.forEach(({path})=>path.style.strokeDashoffset=0);
     if(record.kind==='focus')el.style.setProperty('--tx-progress','1');
    });
   }else schedule();
  };
  main.addEventListener('focusin',event=>{
   const el=event.target.closest('.tx-focus');if(el){el.classList.add('tx-current');el.style.setProperty('--tx-progress','1');}
  });
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
  main.addEventListener('toggle',schedule,true);
  document.fonts?.ready.then(schedule);
  reduced.addEventListener('change',preference);preference();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
