import { hardware, legacyLabels } from './hardware-definitions.js';
import { ConnectionGraph, jumperTypes } from './connection-graph.js';
export const STORAGE_KEY = 'orion-motor-wiring-v1', LEGACY_KEY = 'orion-large-car-wiring-1';
export function parseWiring(input) {
    const raw = typeof input === 'string' ? JSON.parse(input) : input;
    if (!raw || !['m', 'f'].includes(raw.drivers) || !['m', 'f'].includes(raw.motors))
        throw Error('Invalid connector settings.');
    const graph = new ConnectionGraph(hardware(raw));
    if (raw.version === 1 && raw.profile === 'orion-large-car') {
        if (!Array.isArray(raw.wires) || raw.wires.some(w => !w || !['m', 'f'].includes(w.sourceGender) || !['m', 'f'].includes(w.destinationGender) || typeof w.id !== 'string'))
            throw Error('Invalid wire metadata.');
        graph.restore(raw.wires);
    }
    else if (raw.version === undefined && Array.isArray(raw.w)) {
        const usedIds = new Set(raw.w.map(w => w?.id).filter(Boolean));
        let nextId = 1;
        const labels = legacyLabels(hardware(raw));
        for (const [i, w] of raw.w.entries()) {
            const normalize = k => ['Battery · +', 'Battery · −'].includes(k) ? k + ' 1' : k;
            const source = labels.get(normalize(w.a)), destination = labels.get(normalize(w.b));
            const count = [source, destination].filter(k => graph.terminal(k).gender === 'm').length;
            while (usedIds.has('wire' + nextId))
                nextId++;
            const id = w.id ?? 'wire' + nextId++;
            graph.add({ id, source, destination, color: w.color, jumperType: jumperTypes[count] });
        }
    }
    else
        throw Error('Unsupported wiring version or profile.');
    return { version: 1, profile: 'orion-large-car', drivers: raw.drivers, motors: raw.motors, wires: graph.serialize() };
}
export function fromEditor(state) { return parseWiring(state); }
export function toEditor(data) { const c = parseWiring(data), labels = new Map([...legacyLabels(hardware(c))].map(([label, id]) => [id, label])); return { drivers: c.drivers, motors: c.motors, w: c.wires.map(w => ({ a: labels.get(w.source), b: labels.get(w.destination), color: w.color, id: w.id })) }; }
export function loadWiring(storage) { const value = storage.getItem(STORAGE_KEY) ?? storage.getItem(LEGACY_KEY); return value ? toEditor(parseWiring(value)) : { drivers: 'm', motors: 'm', w: [] }; }
