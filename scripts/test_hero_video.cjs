/* Behavioral regression checks for the scroll-to-time controller, including
   reverse seeks, coalescing during decoding and reduced-motion fallback. */
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = readFileSync('assets/hero-video.js','utf8');
function harness(reduced=false) {
  const classes = new Set(), events = {}, frames=[];
  const el = () => ({style:{},dataset:{},hidden:true,setAttribute(){},textContent:'',innerHTML:''});
  const elements = Object.fromEntries(['img','.hv-track span','.hv-percent','.hv-chapter','.hv-cue','.hv-status','.hv-native-note'].map(n=>[n,el()]));
  const vevents={};
  const video={currentTime:0,duration:10,readyState:4,seeking:false,controls:false,
    addEventListener(n,f){vevents[n]=f;}, pause(){this.paused=true;},load(){}};
  elements.video=video;
  const stage={...el(),offsetHeight:900,querySelector:n=>elements[n]};
  const hero={offsetHeight:6660,querySelector:()=>null,querySelectorAll:()=>[],append(){},
    getBoundingClientRect:()=>({top:-ctx.scrollY})};
  const motion={matches:reduced,addEventListener(n,f){this.change=f;}};
  const ctx={document:{querySelector:()=>hero,createElement:()=>stage,
    documentElement:{classList:{add(...names){names.forEach(n=>classes.add(n));},
      toggle(n,on){on?classes.add(n):classes.delete(n);}}}},
    scrollY:0,matchMedia:q=>q.includes('reduced')?motion:{matches:false},
    requestAnimationFrame:f=>(frames.push(f),frames.length),
    addEventListener:(n,f)=>events[n]=f,dispatchEvent(){},setTimeout(){},Event:class{},
    ResizeObserver:class{observe(){}},Number,Math};
  vm.runInNewContext(code,ctx);
  const flush=()=>{while(frames.length) frames.shift()();};
  const scroll=y=>{ctx.scrollY=y;events.scroll();flush();};
  flush(); return {ctx,video,stage,classes,motion,scroll,flush,vevents};
}
const h=harness();
assert.equal(h.video.currentTime,0);
h.scroll(2707.2);assert.ok(Math.abs(h.video.currentTime-5)<.05);
h.scroll(1353.6);assert.ok(Math.abs(h.video.currentTime-2.5)<.05);
const frozen=h.video.currentTime;h.flush();assert.equal(h.video.currentTime,frozen);
h.video.seeking=true;h.scroll(4300);assert.equal(h.video.currentTime,frozen);
h.video.seeking=false;h.vevents.seeked();assert.ok(h.video.currentTime>7.8);
h.scroll(5500);assert.equal(h.stage.dataset.progress,'1.0000');
assert.ok(h.video.currentTime>=9.95 && h.video.currentTime<10);
assert.equal(h.video.paused,true);
const r=harness(true);assert.equal(r.video.controls,true);assert.ok(r.classes.has('hv-manual'));
r.scroll(4000);assert.equal(r.video.currentTime,0);
const e=harness();e.vevents.error();assert.ok(e.classes.has('hv-error'));assert.ok(e.classes.has('hv-manual'));
console.log('PASS: opening, forward, reverse, stop, decoder coalescing, last frame, reduced motion and error fallback');
