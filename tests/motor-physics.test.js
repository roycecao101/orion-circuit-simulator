import test from 'node:test';import assert from 'node:assert/strict';
import {advanceMotor} from '../js/motor/motor-physics.js';
const params={mode:0,side:0,volts:9,duty:65,load:20};
const initial=()=>({w:0,angle:0});
test('original averaged motor equations at first integration step',()=>{const s=advanceMotor(initial(),params,.005);assert.ok(Math.abs(s.i-9*.65/5.5)<1e-14);assert.equal(s.w,.018*s.i*.005/.000033);assert.equal(s.r,s.w*60/(2*Math.PI*10))});
test('forward/reverse symmetry, pivots, coast, brake and steady load',()=>{
 const run=p=>{const s=initial();for(let i=0;i<2000;i++)advanceMotor(s,{...params,...p},.005);return s};
 assert.equal(run({mode:0}).r,-run({mode:1}).r);assert.equal(run({mode:2,side:0}).r,-run({mode:2,side:1}).r);
 assert.ok(run({load:80}).r<run({load:0}).r);const s=run({}),b={...s};advanceMotor(s,{...params,mode:4},.005);advanceMotor(b,{...params,mode:5},.005);assert.equal(s.i,0);assert.ok(b.w<s.w);assert.ok(Number.isFinite(b.r));
});
