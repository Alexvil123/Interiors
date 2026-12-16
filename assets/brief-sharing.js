/* A local, reviewable worksheet. Destination links come only from studio-profile.json. */
(() => {
 const brief=document.querySelector('#brief');if(!brief)return;
 const status=document.querySelector('#status');status?.setAttribute('role','status');status?.setAttribute('aria-live','polite');
 const preview=document.createElement('section');preview.className='gx-brief-summary';preview.hidden=true;preview.setAttribute('aria-label','Review and share your project brief');
 preview.innerHTML='<p><strong>Your project brief is ready.</strong><br>Review your details, then choose how to share. Preparing a brief does not send an enquiry.</p><pre class="gx-brief-text" style="white-space:pre-wrap;font:14px/1.8 Arial,sans-serif;margin:22px 0;color:#eee7d8"></pre><div class="gx-share-actions"><button type="button" data-share>Share project brief ↗</button><button type="button" data-copy>Copy brief</button><button type="button" data-download>Download a copy ↓</button><a data-email hidden>Email the studio ↗</a><a data-whatsapp hidden target="_blank" rel="noopener">WhatsApp the studio ↗</a></div>';
 brief.after(preview);let text='';
 const ready=()=>{text='Galaxy Interiors — Project brief\n\n'+Array.from(new FormData(brief)).filter(([,v])=>String(v).trim()).map(([label,v])=>label+': '+String(v).trim()).join('\n\n');preview.querySelector('pre').textContent=text;};
 brief.addEventListener('submit',async event=>{
  event.preventDefault();ready();preview.hidden=false;status.textContent='Your brief is ready. Choose a sharing option below; nothing has been sent.';
  const profile=await(window.galaxyStudioProfile||fetch('/assets/studio-profile.json').then(r=>r.json()).catch(()=>({})));
  const email=preview.querySelector('[data-email]'),wa=preview.querySelector('[data-whatsapp]');
  if(profile.email){email.hidden=false;email.href='mailto:'+profile.email+'?subject='+encodeURIComponent('Interior project enquiry')+'&body='+encodeURIComponent(text);}
  if(profile.whatsapp){wa.hidden=false;wa.href='https://wa.me/'+profile.whatsapp.replace(/\D/g,'')+'?text='+encodeURIComponent(text);}
  preview.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
 });
 for(const name of ['input','change'])brief.addEventListener(name,()=>{if(!preview.hidden)ready();});
 async function copy(){ready();try{await navigator.clipboard.writeText(text);status.textContent='Brief copied. Paste it into your conversation with the studio.';}catch{status.textContent='Copy is unavailable. Download a copy or select the brief text.';}}
 preview.querySelector('[data-copy]').addEventListener('click',copy);
 preview.querySelector('[data-share]').addEventListener('click',async()=>{ready();if(!navigator.share){await copy();return;}try{await navigator.share({title:'Galaxy Interiors — Project brief',text});status.textContent='Sharing completed using the app you selected.';}catch(error){if(error.name!=='AbortError')status.textContent='Sharing is unavailable. Copy or download your brief instead.';}});
 preview.querySelector('[data-download]').addEventListener('click',()=>{ready();const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Galaxy-Interiors-project-brief.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Your copy is downloaded. You can also copy or share the brief above.';});
})();
