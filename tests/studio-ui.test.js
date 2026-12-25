// Checks event wiring; a real browser is still required for layout and pointer geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('Studio editing, wiring, history, probes, persistence and import',async()=>{
 const elements=new Map(),storage=new Map();let exported;
 class Element{
  constructor(tag='div'){this.tagName=tag;this.dataset={};this.style={};this.children=[];this.classList={toggle(){}};this.clientWidth=800;this.clientHeight=600;this.value='';}
  set innerHTML(s){this.html=s;scan(s);}get innerHTML(){return this.html||'';}
  append(e){this.children.push(e);}setAttribute(k,v){this[k]=v;}setPointerCapture(){}getScreenCTM(){return {inverse:()=>({})};}
  addEventListener(type, listener){this["on"+type]=listener;}
  click(){if(this.disabled)return;if(this.tagName==='a')exported=this;return this.onclick?.({target:this});}
 }
 function scan(s){for(const m of s.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){const e=new Element(m[1]);e.value=/value="([^"]*)"/.exec(m[2])?.[1]||'';elements.set(m[3],e);}}
 scan(await readFile(new URL('../orion-circuit-studio.html',import.meta.url),'utf8'));
 Object.assign(globalThis,{document:{getElementById:id=>elements.get(id),createElement:t=>new Element(t),querySelectorAll:()=>[]},window:{addEventListener(type,listener){this["on"+type]=listener;}},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)},DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}});
 const $=id=>elements.get(id);await import('../js/studio-app.js');
 assert.match($('status').textContent,/solved/);assert.equal($('parts').children.length,6);
 $('blank').click();assert.match($('status').textContent,/Empty/);
 $('parts').children[0].click();$('board').onpointerdown({clientX:80,clientY:90,target:{dataset:{},closest:()=>null}});
 assert.match($('board').innerHTML,/R1/);$('store').click();let saved=JSON.parse(storage.get('orion-studio-v1'));assert.equal(saved.parts[0].x,80);
 $('rotate').click();$('store').click();assert.equal(JSON.parse(storage.get('orion-studio-v1')).parts[0].r,90);
 $('undo').click();$('store').click();assert.equal(JSON.parse(storage.get('orion-studio-v1')).parts[0].r,0);
 $('redo').click();$('board').onpointerdown({pointerId:1,clientX:80,clientY:90,target:{dataset:{},closest:()=>({dataset:{id:'R1'}})}});$('board').onpointerup();$('remove').click();assert.match($('status').textContent,/Empty/);$('recall').click();assert.match($('board').innerHTML,/R1/);
 $('examples').onchange({target:{selectedIndex:1}});assert.match($('status').textContent,/solved/);
 $('probe').click();const pin=k=>$('board').onpointerdown({clientX:0,clientY:0,target:{dataset:{pin:k},closest:()=>null}});pin('V1a');pin('V1b');assert.match($('hint').textContent,/12 V/);
 $('wire').click();pin('V1a');pin('V1b');assert.match($('totals').innerHTML,/shorted/);$('undo').click();assert.match($('status').textContent,/solved/);
 $('save').click();assert.equal(exported.download,'orion-studio.json');
 $('file').onchange && await $('file').onchange({target:{files:[{size:10,text:async()=>'{"studio":1,"parts":[],"wires":[]}'}],value:'x'}});assert.match($('status').textContent,/Empty/);
 await $('file').onchange({target:{files:[{size:10,text:async()=>'{}'}],value:'x'}});assert.match($('hint').textContent,/Invalid Studio JSON/);
});
