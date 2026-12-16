// Render the exported footer's actual JSX tree into the static preview HTML.
// This keeps the compiled client component and server markup identical.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const file=path.join(root,'_next/static/chunks/31sraomfi6j1f.js');
let factories=[];
vm.runInNewContext(fs.readFileSync(file,'utf8'),{globalThis:{TURBOPACK:{push:a=>{for(let i=1;i<a.length;i+=2)if(typeof a[i+1]==='function')factories.push(a[i+1]);}}}});
const factory=factories.find(f=>f.toString().includes('footer-frame flex'));
if(!factory)throw Error('Footer module not found');
const Fragment=Symbol('fragment');
const jsx=(type,props)=>({type,props:props||{}});
let component;
const noop=()=>{}; noop.registerPlugin=noop;
factory({i:id=>id===43476?{jsx,jsxs:jsx,Fragment}:id===932?{c:n=>Array(n).fill(Symbol.for('react.memo_cache_sentinel'))}:id===71645?{useRef:()=>({current:null}),useState:v=>[v,noop]}:id===22016?{default:p=>jsx('a',p)}:{default:noop,useGSAP:noop,ScrollTrigger:{},registerPlugin:noop},s:exports=>{component=exports[2]}});
const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const voids=new Set(['img','input','br','hr','meta','link']);
function render(node){
 if(node==null||typeof node==='boolean')return '';
 if(Array.isArray(node))return node.map(render).join('');
 if(typeof node!=='object')return escape(node);
 const {type,props}=node;
 if(type===Fragment)return render(props.children);
 if(typeof type==='function')return render(type(props));
 let attrs='';
 for(let[k,v]of Object.entries(props)){
  if(['children','ref','key'].includes(k)||k.startsWith('on')||v==null||v===false)continue;
  if(k==='className')k='class';
  attrs+=' '+k+'="'+escape(v===true?'':v)+'"';
 }
 return '<'+type+attrs+'>'+ (voids.has(type)?'':render(props.children)+'</'+type+'>');
}
const markup=render(component());
if(!markup.includes('<footer'))throw Error('Footer render failed');
const index=path.join(root,'index.html');let source=fs.readFileSync(index,'utf8');
source=source.replace(/<footer\b[\s\S]*?<\/footer>/,markup);
fs.writeFileSync(index,source);console.log('Synchronized footer HTML:',markup.length,'bytes');
