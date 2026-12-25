import test from 'node:test';
import assert from 'node:assert/strict';
import {hardware} from '../js/motor/hardware-definitions.js';
import {ConnectionGraph} from '../js/motor/connection-graph.js';
import {parseWiring,toEditor,fromEditor,loadWiring} from '../js/motor/wiring-storage.js';
const graph=settings=>new ConnectionGraph(hardware(settings));
const wire=(source,destination,jumperType)=>({source,destination,jumperType,color:'#67e8f9'});
test('hardware IDs, GPIO header mapping and eight battery sockets',()=>{
 const c=hardware(),ts=c.flatMap(c=>c.terminals);assert.equal(c.length,8);assert.equal(new Set(ts.map(t=>t.id)).size,ts.length);assert.equal(ts.find(t=>t.id==='STM32.PA10').label,'D2 PA10');assert.equal(c.at(-1).terminals.length,8);
 for(const t of ts)assert.ok(t.role&&['m','f'].includes(t.gender));
});
for(const [name,settings,a,b,type] of [
 ['male-male',undefined,'STM32.PA0','BATTERY.POS1','male-male'],
 ['male-female',undefined,'STM32.PA0','DRIVER1.AIN1','male-female'],
 ['female-female',undefined,'MOTOR1.POS','DRIVER1.AO1','female-female'],
 ['reversed mixed',undefined,'DRIVER1.AIN1','STM32.PA0','male-female'],
 ['female sockets',{drivers:'f',motors:'f'},'MOTOR1.POS','DRIVER1.AO1','male-male']
])test(name,()=>{const g=graph(settings),w=g.add(wire(a,b,type));assert.equal(w.sourceGender,g.terminal(a).gender==='m'?'f':'m');assert.equal(g.connectedTo(a),b);assert.equal(g.connections().length,1)});
test('reject incompatible, self, duplicate and occupied sockets; removal frees socket',()=>{
 const g=graph();assert.throws(()=>g.add(wire('STM32.PA0','DRIVER1.AIN1','female-female')),/require/);assert.throws(()=>g.add(wire('STM32.PA0','STM32.PA0','male-male')),/different/);
 const w=g.add(wire('STM32.PA0','DRIVER1.AIN1','male-female'));
 assert.throws(()=>g.add(wire('DRIVER1.AIN1','STM32.PA0','male-female')),/already/);
 assert.throws(()=>g.add(wire('STM32.PA0','DRIVER2.AIN1','male-female')),/occupied/);
 g.remove(w.id);assert.equal(g.occupied('STM32.PA0'),false);
});
test('groups traverse wires and shared rails without joining battery polarities',()=>{
 const g=graph();g.add(wire('STM32.PA0','BATTERY.POS1','male-male'));g.add(wire('BATTERY.POS2','DRIVER1.VM','male-female'));
 const group=g.groups().find(g=>g.includes('STM32.PA0'));assert.ok(group.includes('DRIVER1.VM'));assert.ok(group.includes('BATTERY.POS4'));assert.ok(!group.includes('BATTERY.NEG1'));
});
test('serialization, atomic restoration, migration and corrupted data rejection',()=>{
 const state={drivers:'m',motors:'m',w:[{a:'MCU · A0 PA0',b:'Driver 1 · AIN1',color:'#67e8f9'}]};
 const saved=fromEditor(state);assert.deepEqual(parseWiring(JSON.stringify(saved)),saved);assert.deepEqual(fromEditor(toEditor(saved)),saved);
 assert.equal(loadWiring({getItem:k=>k==='orion-large-car-wiring-1'?JSON.stringify(state):null}).w.length,1);
 for(const raw of ['{','{}',JSON.stringify({...saved,version:8}),JSON.stringify({...saved,wires:[{...saved.wires[0],color:'url(x)'}]}),JSON.stringify({...saved,wires:[{...saved.wires[0],source:'missing'}]})])assert.throws(()=>parseWiring(raw));
 const g=graph();g.restore(saved.wires);assert.throws(()=>g.restore([...saved.wires,...saved.wires]));assert.equal(g.connections().length,1);
 const clone=g.connections();clone[0].source='bad';assert.notEqual(g.connections()[0].source,'bad');
});
