// Diagnostics retain exact IDs: aliases such as A01/AO1 must remain visible.
export const MOTOR_DIAGNOSTICS_VERSION = 'motor-wiring-debug-v1';

export const motorDiagnosticColumns = {
    motorId: 'Motor ID',
    motorTerminal: 'Motor terminal',
    actualDriverId: 'Actual connected driver ID',
    actualDriverTerminal: 'Actual connected driver terminal',
    expectedDriverId: 'Expected driver ID',
    expectedDriverTerminal: 'Expected driver terminal',
    matches: 'Matches',
    wireId: 'Wire ID',
    duplicate: 'Duplicate'
};

export function motorConnectionDetails(wires, configuration, result) {
    const isMotor = id => /^MOTOR[^.]*\./.test(id);
    const expected = new Map();
    for (const connection of configuration.connections) {
        for (const [motor, other] of [[connection.source, connection.destination], [connection.destination, connection.source]]) {
            if (isMotor(motor)) expected.set(motor, other);
        }
    }
    // Track occurrences of the validator's duplicate pairs, even without wire IDs.
    const pair = connection => JSON.stringify([connection.source, connection.destination].sort());
    const duplicatePairs = new Set(result.duplicateConnections.map(pair));
    const seen = new Set(), actual = new Map();
    for (const wire of wires) {
        const key = pair(wire), duplicate = seen.has(key) && duplicatePairs.has(key);
        seen.add(key);
        for (const [motor, other] of [[wire.source, wire.destination], [wire.destination, wire.source]]) {
            if (!isMotor(motor)) continue;
            if (!actual.has(motor)) actual.set(motor, []);
            actual.get(motor).push({ wire, other, duplicate });
        }
    }
    const rows = [];
    for (const motor of new Set([...expected.keys(), ...actual.keys()])) {
        const [motorId, motorTerminal] = motor.split('.');
        const [expectedDriverId, expectedDriverTerminal] = (expected.get(motor) || '').split('.');
        for (const entry of actual.get(motor) || [null]) {
            const [actualDriverId, actualDriverTerminal] = (entry?.other || '').split('.');
            const duplicate = entry?.duplicate || false;
            rows.push({
                motorId, motorTerminal,
                actualDriverId: actualDriverId || '—',
                actualDriverTerminal: actualDriverTerminal || '—',
                expectedDriverId: expectedDriverId || '—',
                expectedDriverTerminal: expectedDriverTerminal || '—',
                matches: !!entry && expected.has(motor) && entry.other === expected.get(motor) && !duplicate,
                wireId: entry?.wire.id || '—',
                duplicate
            });
        }
    }
    return rows;
}

export function motorConsoleRows(details) {
    return details.map(row => Object.fromEntries(Object.entries(motorDiagnosticColumns)
        .map(([key, label]) => [label, row[key]])));
}
