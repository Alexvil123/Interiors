// Exercise the actual worksheet controller without sending data to any destination.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes=new Map(),events=new Map();let downloaded;
const form={addEventListener:(event,fn)=>events.set(event,fn)};
const status={textContent:'',setAttribute(){}};
const actions=new Map();
for(const selector of ['pre','[data-email]','[data-whatsapp]','[data-copy]','[data-share]','[data-download]'])actions.set(selector,{hidden:true,addEventListener(event,fn){this[event]=fn;}});
const preview={hidden:true,querySelector:s=>actions.get(s),setAttribute(){},scrollIntoView(){}};
form.after=el=>assert.equal(el,preview);
const document={querySelector:s=>s==='#brief'?form:status,createElement:tag=>tag==='section'?preview:{click(){downloaded={href:this.href,name:this.download};},remove(){}},body:{append(){}}};
const values=[['Name','  Test <review>  '],['Location','Chennai'],['Scope','Modular Kitchen'],['Reference','Island study'],['Priorities','Clear aisles & task lighting'],['Email','']];
class FormData extends Array{constructor(){super(...values);}}
let copied='';
const context={document,FormData,URL,Blob,matchMedia:()=>({matches:true}),navigator:{clipboard:{writeText:async value=>{copied=value;}}},window:{galaxyStudioProfile:Promise.resolve({email:'studio@example.invalid',whatsapp:'919999999999'})},setTimeout:()=>{},console};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../assets/brief-sharing.js'),'utf8'),context);
(async()=>{
 await events.get('submit')({preventDefault(){}});
 assert.equal(preview.hidden,false);assert.equal(downloaded,undefined,'Review must not automatically download or send');
 assert.match(actions.get('pre').textContent,/Name: Test <review>/);
 assert.match(actions.get('[data-email]').href,/^mailto:studio@example.invalid\?subject=/);
 assert.match(decodeURIComponent(actions.get('[data-email]').href),/Scope: Modular Kitchen/);
 await actions.get('[data-copy]').click();assert.match(copied,/Reference: Island study/);
 actions.get('[data-download]').click();assert.equal(downloaded.name,'Galaxy-Interiors-project-brief.txt');
 const body=await(await fetch(downloaded.href)).text();assert.match(body,/Clear aisles & task lighting/);assert.doesNotMatch(body,/Email:/);
 URL.revokeObjectURL(downloaded.href);
 console.log('PASS: review, safe text, encoded destination links, copy, TXT filename and file contents; no external transmission.');
})().catch(error=>{console.error(error);process.exitCode=1;});
