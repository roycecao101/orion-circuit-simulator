import { hardware } from './hardware-definitions.js';
import { ConnectionGraph } from './connection-graph.js';
import { FOUR_WHEEL_MICROMOUSE_V1 } from './wiring-configurations.js';

// Build a replacement snapshot before changing the editor, so conflicts are atomic.
export function autoWireMotors(wiring, color) {
    const components = hardware(wiring);
    const motorTerminals = new Set(components.filter(component => component.type === 'motor')
        .flatMap(component => component.terminals.map(terminal => terminal.id)));
    const graph = new ConnectionGraph(components).restore(wiring.wires);
    for (const wire of graph.connections()) {
        if (motorTerminals.has(wire.source) || motorTerminals.has(wire.destination)) graph.remove(wire.id);
    }
    for (const { source, destination } of FOUR_WHEEL_MICROMOUSE_V1.connections.filter(connection => connection.category === 'motors')) {
        for (const endpoint of [source, destination]) {
            if (graph.occupied(endpoint))
                throw new Error(`${endpoint} is occupied by a non-motor connection. Remove that wire first.`);
        }
        const genders = [source, destination].map(id => graph.terminal(id).gender);
        const jumperType = genders[0] !== genders[1] ? 'male-female' :
            genders[0] === 'm' ? 'female-female' : 'male-male';
        graph.add({ source, destination, jumperType, color });
    }
    return { ...wiring, wires: graph.serialize() };
}
