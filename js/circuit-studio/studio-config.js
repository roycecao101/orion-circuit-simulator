import { pins } from './studio-components.js';
// Validate before topology traversal or rendering, including untrusted JSON.
export function validateCircuit(c) {
    if (!c || !Array.isArray(c.parts) || !Array.isArray(c.wires) || c.parts.length > 100 || c.wires.length > 500)
        throw Error('Invalid circuit: maximum 100 parts and 500 wires.');
    const keys = new Set();
    for (const a of c.parts) {
        if (!a || typeof a.id !== 'string' || !/^[RVISGJ][0-9]{1,6}$/.test(a.id) || a.t !== a.id[0] || keys.has(a.id + 'a') || ![0, 90, 180, 270].includes(a.r) || ![a.v, a.x, a.y].every(v => Number.isFinite(v) && Math.abs(v) <= 1e9) || a.t === 'R' && a.v < 1e-6 || a.t === 'S' && ![0, 1].includes(a.v))
            throw Error('Invalid component: check IDs, values, and rotation.');
        for (const k of pins(a))
            keys.add(k);
    }
    if (c.wires.some(w => !Array.isArray(w) || w.length !== 2 || w.some(k => !keys.has(k))))
        throw Error('Invalid wire: terminal does not exist.');
    return c;
}
export function parseConfiguration(data) {
    if (data?.studio !== 1)
        throw Error('Unsupported Studio JSON version.');
    validateCircuit(data);
    return { parts: data.parts.map(({ id, t, x, y, r, v }) => ({ id, t, x, y, r, v })), wires: data.wires.map(w => [...w]) };
}
