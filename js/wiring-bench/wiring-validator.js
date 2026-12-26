import { resolveMotorConfiguration } from './wiring-motor-configuration.js';

// Only stable source/destination IDs participate in reference matching.
// Physical fit remains the responsibility of ConnectionGraph and the editor.
function pairKey(source, destination) {
    if (typeof source !== 'string' || !source || typeof destination !== 'string' || !destination)
        throw new TypeError('Connections require stable source and destination IDs.');
    return JSON.stringify([source, destination].sort());
}

/**
 * Compare a wire snapshot with a reference without mutating either input.
 * Incorrect connections are unique unexpected pairs; duplicateConnections
 * contains each extra occurrence of any pair, including unexpected pairs.
 */
export function validateWiring(wires, configuration) {
    configuration = resolveMotorConfiguration(wires, configuration);
    const required = new Map();
    const categoryProgress = Object.fromEntries(configuration.categories.map(category =>
        [category.id, { label: category.label, totalRequired: 0, correctCount: 0, isComplete: false }]));
    for (const connection of configuration.connections) {
        const key = pairKey(connection.source, connection.destination);
        if (required.has(key))
            throw new Error('Reference configuration contains a duplicate connection.');
        if (!Object.hasOwn(categoryProgress, connection.category))
            throw new Error('Reference connection has an unknown category.');
        required.set(key, connection);
        categoryProgress[connection.category].totalRequired++;
    }

    const seen = new Map(), matched = new Set();
    const incorrectConnections = [], duplicateConnections = [];
    for (const wire of wires) {
        const key = pairKey(wire.source, wire.destination);
        const diagnostic = { wireId: wire.id, source: wire.source, destination: wire.destination };
        if (seen.has(key)) {
            duplicateConnections.push({ ...diagnostic, originalWireId: seen.get(key).id });
            continue;
        }
        seen.set(key, wire);
        const expected = required.get(key);
        if (expected) {
            matched.add(key);
            categoryProgress[expected.category].correctCount++;
        }
        else
            incorrectConnections.push(diagnostic);
    }
    for (const progress of Object.values(categoryProgress))
        progress.isComplete = progress.correctCount === progress.totalRequired;
    const missingConnections = [...required].filter(([key]) => !matched.has(key)).map(([, connection]) => ({ ...connection }));
    return {
        isValid: missingConnections.length === 0 && incorrectConnections.length === 0 && duplicateConnections.length === 0,
        totalRequired: required.size,
        correctCount: matched.size,
        missingConnections,
        incorrectConnections,
        duplicateConnections,
        categoryProgress
    };
}
