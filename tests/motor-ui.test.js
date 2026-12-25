// DOM contract tests, not a substitute for browser geometry verification.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
test('motor and wiring modules initialize, animate, connect, undo and restore',async()=>{
 let elements=new Map(),frames=[],saved=new Map();
 const context=new Proxy({createLinearGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{})});
 class Element{
  constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.classList={toggle(){},remove(){},add(){}};this.value='';this.clientWidth=600;this.clientHeight=330;this.files=[];}
  set innerHTML(s){this.html=s;scan(s)}get innerHTML(){return this.html||''}
  insertAdjacentHTML(_p,s){scan(s)}append(...e){this.children.push(...e)}replaceChildren(){this.children=[]}
  setAttribute(){}get lastChild(){return this.children.at(-1)}getBoundingClientRect(){return {left:10,right:100,top:10,height:25}}getContext(){return context}
  addEventListener(type, listener){this["on"+type]=listener;}
  click(){if(!this.disabled)return this.onclick?.({target:this})}
 }
 function scan(s){for(const m of s.matchAll(/<(\w+)\b([^>]*\bid=(?:"([^"]+)"|([^\s>]+))[^>]*)>/g)){let e=new Element(m[1]);e.value=/\bvalue=(?:"([^"]+)"|([^\s>]+))/.exec(m[2])?.slice(1).find(Boolean)||'';elements.set(m[3]||m[4],e)}}
 Object.assign(globalThis,{document:{getElementById:id=>{assert.ok(elements.has(id),'missing '+id);return elements.get(id)},createElement:t=>new Element(t)},window:{addEventListener(){}},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},devicePixelRatio:1,requestAnimationFrame:f=>frames.push(f)});
 scan(fs.readFileSync('orion-motor-lab.html','utf8'));await import('../js/motor/motor-app.js');assert.match(elements.get('motion').textContent,/Forward/);frames.shift()(100);assert.match(elements.get('speed').innerHTML,/RPM/);
 elements.get('pause').click();assert.match(elements.get('live').textContent,/PAUSED/);elements.get('pause').click();elements.get('modes').children[1].click();assert.equal(elements.get('motion').textContent,'Reverse');elements.get('reset').click();
 elements=new Map();scan(fs.readFileSync('orion-wiring-bench.html','utf8'));await import('../js/motor/wiring-app.js');
 const pins=elements.get('board').children.flatMap(c=>c.children).filter(c=>c.className?.startsWith('pin'));
 assert.equal(pins.length,75);
 const a=pins.find(p=>p.textContent==='A0 PA0'),b=pins.find(p=>p.textContent==='AIN1');a.click();b.click();assert.equal(elements.get('count').textContent,1);
 assert.equal(JSON.parse(saved.get('orion-motor-wiring-v1')).wires[0].source,'STM32.PA0');assert.match(elements.get('lines').innerHTML,/<path/);
 elements.get('undo').click();assert.equal(elements.get('count').textContent,0);a.click();b.click();elements.get('clear').click();assert.equal(elements.get('count').textContent,0);
 elements.get('file').files=[{size:2,text:async()=>'{}'}];await elements.get('file').onchange({target:elements.get('file')});assert.match(elements.get('message').textContent,/Could not import/);
});
