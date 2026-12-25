import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('workspace pages have one relative module entry, no inline code, and resolved imports',()=>{
 const visited=new Set();
 function visit(file){
  file=path.resolve(file);if(visited.has(file))return;visited.add(file);
  const source=fs.readFileSync(file,'utf8');
  for(const match of source.matchAll(/^import .*?from ['"]([^'"]+)['"]/gm)){
   assert.ok(match[1].startsWith('.'),match[1]);visit(path.resolve(path.dirname(file),match[1]));
  }
 }
 for(const workspace of ['ac-workbench','circuit-studio','motor-lab','wiring-bench']){
  const html=fs.readFileSync(`orion-${workspace}.html`,'utf8');
  assert.equal((html.match(/<script\b/g)||[]).length,1);
  const entry=/<script type="module" src="(\.[^"]+)"><\/script>/.exec(html);assert.ok(entry);
  assert.ok(!/\son\w+\s*=|javascript:/i.test(html));visit(entry[1]);
 }
});
