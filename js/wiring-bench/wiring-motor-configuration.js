const motorChannels = [
    ['DRIVER1.AO1', 'DRIVER1.AO2'],
    ['DRIVER1.BO1', 'DRIVER1.BO2'],
    ['DRIVER2.AO1', 'DRIVER2.AO2'],
    ['DRIVER2.BO1', 'DRIVER2.BO2']
];

// Resolve only the motor requirements; the reference remains the auto-wire preset.
export function resolveMotorConfiguration(wires, configuration) {
    const resolved = { ...configuration, connections: configuration.connections.map(connection => ({ ...connection })) };
    if (!configuration.connections.some(connection => connection.category === 'motors')) return resolved;

    // Sets ignore duplicate pairs here so the existing validator still diagnoses
    // each extra occurrence without awarding it any additional credit.
    const neighbors = new Map();
    for (const { source, destination } of wires) {
        for (const [a, b] of [[source, destination], [destination, source]]) {
            if (!neighbors.has(a)) neighbors.set(a, new Set());
            neighbors.get(a).add(b);
        }
    }
    const motors = Array.from({ length: 4 }, (_, i) => {
        const id = 'MOTOR' + (i + 1);
        const channelType = i % 2 === 0 ? 'A' : 'B';
        const terminals = [id + '.POS', id + '.NEG'];
        const outputs = terminals.map(terminal => [...(neighbors.get(terminal) || [])]);
        const channel = outputs.every(ends => ends.length === 1) ? motorChannels.findIndex(ends =>
            ends[0].endsWith('.' + channelType + 'O1') &&
            ends.includes(outputs[0][0]) && ends.includes(outputs[1][0]) && outputs[0][0] !== outputs[1][0]) : -1;
        const unknownTerminal = [...neighbors.keys()].some(terminal => terminal.startsWith(id + '.') && !terminals.includes(terminal));
        return { id, terminals, outputs, channel, channelType, unknownTerminal };
    });
    for (const motor of motors) {
        const valid = motor.channel !== -1 && !motor.unknownTerminal &&
            motors.filter(other => other.channel === motor.channel).length === 1 &&
            motor.outputs.every(([output]) => neighbors.get(output).size === 1);
        for (const connection of resolved.connections.filter(connection => connection.category === 'motors')) {
            const terminal = motor.terminals.find(id => id === connection.source || id === connection.destination);
            if (!terminal) continue;
            connection.source = terminal;
            if (valid) connection.destination = motor.outputs[motor.terminals.indexOf(terminal)][0];
            else {
                // Reserved namespace is outside the hardware IDs. Also avoid any
                // supplied endpoint so these requirements are always unsatisfied.
                let placeholder = '@unresolved-motor:' + terminal;
                while (neighbors.has(placeholder)) placeholder += ':';
                connection.destination = placeholder;
                connection.message = `${motor.id.replace('MOTOR', 'M')} · ${terminal.endsWith('.POS') ? '+' : '−'}: connect both leads to the two different outputs of one unused driver channel (${motor.channelType}O1/${motor.channelType}O2) on Board 1 or Board 2, in either polarity; remove conflicting wires.`;
            }
        }
    }
    return resolved;
}
