import { pins } from './studio-components.js';
export function topology(c) {
    const p = {}, find = x => p[x] === x ? x : p[x] = find(p[x]), join = (a, b) => {
        let u = find(a), v = find(b);
        if (u === 'g')
            p[v] = u;
        else
            p[u] = v;
    };
    for (let a of c.parts)
        for (let k of pins(a))
            p[k] = k;
    p.g = 'g';
    for (let a of c.parts) {
        if (a.t === 'G')
            join(a.id + 'a', 'g');
    }
    for (let w of c.wires)
        join(...w);
    if (!c.parts.some(a => a.t === 'G'))
        throw Error('Add a ground reference.');
    return { find };
}
