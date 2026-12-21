import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../js/studio-solver.js';
import { example } from '../js/studio-components.js';
import { parseConfiguration } from '../js/studio-config.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const part=(id,v=0)=>({id,t:id[0],v,x:0,y:0,r:0});
function circuit(rs,parallel=false){
 const parts=[part('V1',12),part('G1'),...rs.map((r,i)=>part('R'+(i+1),r))];
 const wires=[['V1b','G1a']];
 rs.forEach((_,i)=>{const id='R'+(i+1);wires.push([parallel||!i?'V1a':'R'+i+'b',id+'a']);if(parallel||i===rs.length-1)wires.push([id+'b','G1a']);});
 return {parts,wires};
}
for(const [title,rs,parallel,current] of [['single load',[100],false,.12],['series',[100,100],false,.06],['parallel',[100,100],true,.24]])test(title,()=>{
 const r=solve(circuit(rs,parallel));close(-r.results.V1.i,current);close(r.kclResidual,0);close(r.powerBalance,0);
});
test('equal divider',()=>close(solve(circuit([100,100])).voltage('R1b'),6));
test('balanced bridge',()=>close(solve(example(3)).results.R5.i,0));
test('open and closed switches',()=>{const c=example(4);close(solve(c).results.S1.i,.006);c.parts.find(a=>a.t==='S').v=0;close(solve(c).results.R2.i,0);close(solve(c).results.S1.i,0);});
test('current source drives resistor',()=>{const c=circuit([100]);c.parts[0]=part('I1',-.12);c.wires=c.wires.map(w=>w.map(k=>k.replace('V1','I1')));close(solve(c).results.R1.v,12);});
test('invalid circuits report diagnostics',()=>{
 const c=circuit([100]);assert.throws(()=>solve({parts:c.parts.filter(a=>a.t!=='G'),wires:[['V1a','R1a'],['V1b','R1b']]}),/ground/);
 assert.throws(()=>solve({...c,wires:[...c.wires,['V1a','V1b']]}),/shorted/);
 assert.throws(()=>solve({...c,parts:[...c.parts,part('R2',100)]}),/floating/);
 const d=structuredClone(c);d.parts.push(part('V2',6));d.wires.push(['V2a','V1a'],['V2b','V1b']);assert.throws(()=>solve(d),/conflicting/);
 c.parts[2].v=0;assert.throws(()=>solve(c),/Invalid component/);
});
test('terminal identity survives move and rotation',()=>{const c=example(3),before=solve(c);for(const a of c.parts){a.x+=70;a.y-=40;a.r=(a.r+90)%360;}assert.deepEqual(solve(c).results,before.results);});
test('all examples round trip JSON',()=>{for(let i=0;i<5;i++){const c=example(i);assert.deepEqual(parseConfiguration(JSON.parse(JSON.stringify({studio:1,...c}))),c);}});
test('malformed JSON is rejected',()=>{assert.throws(()=>parseConfiguration({studio:2}));const c=circuit([100]);c.wires.push(['R1a','missing']);assert.throws(()=>parseConfiguration({studio:1,...c}),/terminal/);});
