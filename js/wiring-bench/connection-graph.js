export const jumperTypes = ['male-male', 'male-female', 'female-female'];
export class ConnectionGraph {
    constructor(components) { this.terminals = new Map(components.flatMap(c => c.terminals.map(t => [t.id, { ...t }]))); this.wires = []; }
    terminal(id) {
        const t = this.terminals.get(id);
        if (!t)
            throw Error('Unknown terminal: ' + id);
        return { ...t };
    }
    connections() { return this.wires.map(w => ({ ...w })); }
    occupied(id) { this.terminal(id); return this.wires.some(w => w.source === id || w.destination === id); }
    connectedTo(id) { this.terminal(id); const w = this.wires.find(w => w.source === id || w.destination === id); return w ? (w.source === id ? w.destination : w.source) : null; }
    add({ id, source, destination, jumperType, color, sourceGender, destinationGender }) {
        const a = this.terminal(source), b = this.terminal(destination);
        if (source === destination)
            throw Error('Choose two different terminals.');
        if (this.wires.some(w => w.source === source && w.destination === destination || w.source === destination && w.destination === source))
            throw Error('These terminals are already connected.');
        if (this.occupied(source) || this.occupied(destination))
            throw Error('A terminal is occupied. Remove its wire before reconnecting.');
        const ends = [a.gender === 'm' ? 'f' : 'm', b.gender === 'm' ? 'f' : 'm'];
        const required = ends[0] === ends[1] ? (ends[0] === 'm' ? jumperTypes[0] : jumperTypes[2]) : jumperTypes[1];
        if (jumperType !== required)
            throw Error('These terminals require a ' + required + ' jumper.');
        if (sourceGender !== undefined && sourceGender !== ends[0] || destinationGender !== undefined && destinationGender !== ends[1])
            throw Error('Invalid jumper orientation.');
        if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color))
            throw Error('Use a six-digit hex wire color.');
        if (id === undefined) {
            let n = 1;
            while (this.wires.some(w => w.id === 'wire' + n))
                n++;
            id = 'wire' + n;
        }
        if (typeof id !== 'string' || !/^[-\w]{1,80}$/.test(id) || this.wires.some(w => w.id === id))
            throw Error('Invalid or duplicate wire ID.');
        const wire = { id, source, destination, jumperType, sourceGender: ends[0], destinationGender: ends[1], color };
        this.wires.push(wire);
        return { ...wire };
    }
    remove(id) {
        const n = this.wires.findIndex(w => w.id === id);
        if (n < 0)
            throw Error('Unknown wire.');
        return this.wires.splice(n, 1)[0];
    }
    groups() {
        const edges = new Map([...this.terminals.keys()].map(k => [k, []])), rails = new Map();
        const link = (a, b) => { edges.get(a).push(b); edges.get(b).push(a); };
        for (const t of this.terminals.values())
            if (t.internalNet) {
                if (rails.has(t.internalNet))
                    link(t.id, rails.get(t.internalNet));
                else
                    rails.set(t.internalNet, t.id);
            }
        for (const w of this.wires)
            link(w.source, w.destination);
        const seen = new Set(), groups = [];
        for (const k of edges.keys())
            if (!seen.has(k)) {
                const group = [], queue = [k];
                while (queue.length) {
                    const t = queue.pop();
                    if (seen.has(t))
                        continue;
                    seen.add(t);
                    group.push(t);
                    queue.push(...edges.get(t));
                }
                groups.push(group);
            }
        return groups;
    }
    serialize() { return this.connections(); }
    restore(wires) {
        if (!Array.isArray(wires) || wires.length > 100)
            throw Error('Invalid wire list.');
        const next = new ConnectionGraph([{ terminals: [...this.terminals.values()] }]);
        for (const w of wires) {
            if (!w || typeof w !== 'object')
                throw Error('Invalid wire.');
            next.add(w);
        }
        this.wires = next.wires;
        return this;
    }
}
