import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evaluate} from '../js/ac-workbench/ac-solver.js';
import {DEFAULT,validate} from '../js/ac-workbench/ac-storage.js';

test('AC cutoff, resonance, power and version 1 configuration round trips',()=>{
 for(const template of ['lowpass','highpass','rlc'])for(const output of ['R','L','C']){
  const state={...DEFAULT,template,output};
  assert.deepEqual(validate(JSON.parse(JSON.stringify(state))),state);
  const r=evaluate(state,evaluate(state).critical);
  assert.ok(Math.abs(r.P-r.irms**2*state.resistance)<1e-12);
  if(template!=='rlc')assert.ok(Math.abs(r.gain-Math.SQRT1_2)<1e-12);
  else {assert.ok(Math.abs(r.z.im)<1e-8);assert.ok(Math.abs(r.phase)<1e-8 || output!=='R');}
  assert.equal(evaluate({...state,enabled:false}).irms,0);
 }
 assert.throws(()=>validate({...DEFAULT,sweepMin:DEFAULT.sweepMax}));
});

test('AC page initializes, animates and responds to sliders, templates and imports',async()=>{
 const elements=new Map(),frames=[];
 const context=new Proxy({}, {get:(o,k)=>o[k]??(()=>{})});
 class Element{
  constructor(){this.value='';this.children=[];this.style={};this.dataset={};this.listeners={};this.files=[];}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  async fire(type){for(const fn of this.listeners[type]??[])await fn({target:this});}
  setAttribute(){} append(e){this.children.push(e);}replaceChildren(){this.children=[];}
  getBoundingClientRect(){return {width:600,height:300};}getContext(){return context;}checkValidity(){return true;}
 }
 const html=fs.readFileSync('orion-ac-workbench.html','utf8');
 for(const m of html.matchAll(/\bid="([^"]+)"/g))elements.set(m[1],new Element());
 const templates=['lowpass','highpass','rlc'].map(template=>Object.assign(new Element(),{dataset:{template}}));
 Object.assign(globalThis,{document:{getElementById:id=>{assert.ok(elements.has(id),id);return elements.get(id);},createElement:()=>new Element(),createElementNS:()=>new Element(),querySelectorAll:q=>q==='[data-template]'?templates:[]},matchMedia:()=>({matches:false}),devicePixelRatio:1,requestAnimationFrame:fn=>frames.push(fn),cancelAnimationFrame(){},ResizeObserver:class{observe(){}}});
 elements.get('cycles').value=3;elements.get('traceIn').checked=true;elements.get('traceOut').checked=true;
 await import('../js/ac-workbench/ac-app.js');
 assert.equal(elements.get('circuitTitle').textContent,'RC low-pass filter');
 await templates[2].fire('click');assert.equal(elements.get('circuitTitle').textContent,'Series RLC circuit');
 elements.get('frequencySlider').value=3;await elements.get('frequencySlider').fire('input');assert.equal(elements.get('frequency').value,1000);
 await elements.get('sourceOn').fire('click');assert.equal(elements.get('circuitBadge').textContent,'SOURCE OFF');
 elements.get('file').files=[{size:10,text:async()=>JSON.stringify(DEFAULT)}];await elements.get('file').fire('change');assert.match(elements.get('notice').textContent,/imported/);
 for(const time of [100,200])for(const frame of frames.splice(0))frame(time);
});
