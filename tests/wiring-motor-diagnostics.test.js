import test from 'node:test';
import assert from 'node:assert/strict';
import { FOUR_WHEEL_MICROMOUSE_V1 as reference } from '../js/wiring-bench/wiring-configurations.js';
import { hardware, legacyLabels } from '../js/wiring-bench/hardware-definitions.js';
import { validateWiring } from '../js/wiring-bench/wiring-validator.js';
import { motorConnectionDetails, motorConsoleRows } from '../js/wiring-bench/wiring-motor-diagnostics.js';

const motors = () => reference.connections.filter(connection => connection.category === 'motors')
    .map((connection, i) => ({ id: 'motor-wire-' + i, source: connection.source, destination: connection.destination }));
const details = wires => motorConnectionDetails(wires, reference, validateWiring(wires, reference));

test('all motor stable IDs and O output names agree across hardware, labels, reference and diagnostics', () => {
    const labels = legacyLabels(hardware());
    const terminals = new Set(hardware().flatMap(component => component.terminals.map(terminal => terminal.id)));
    for (let n = 1; n <= 4; n++) {
        assert.equal(labels.get(`M${n} · +`), `MOTOR${n}.POS`);
        assert.equal(labels.get(`M${n} · −`), `MOTOR${n}.NEG`);
    }
    for (const wire of motors()) {
        assert.ok(terminals.has(wire.source));
        assert.ok(terminals.has(wire.destination));
        assert.match(wire.destination, /^DRIVER[12]\.[AB]O[12]$/);
    }
    const wires = motors(), before = structuredClone({ wires, reference });
    assert.equal(details(wires).filter(row => row.matches).length, 8);
    const reversed = wires.map(wire => ({ ...wire, source: wire.destination, destination: wire.source }));
    assert.deepEqual(details(reversed), details(wires));
    assert.equal(validateWiring(reversed, reference).categoryProgress.motors.correctCount, 8);
    assert.deepEqual({ wires, reference }, before);
    assert.deepEqual(Object.keys(motorConsoleRows(details(wires))[0]), [
        'Motor ID', 'Motor terminal', 'Actual connected driver ID', 'Actual connected driver terminal',
        'Expected driver ID (either board)', 'Expected driver terminal (either polarity)', 'Matches', 'Wire ID', 'Duplicate'
    ]);
});

test('diagnostics show missing, wrong driver, reversed polarity, and exact zero/unknown terminal IDs', () => {
    const wires = motors();
    wires[2].destination = 'DRIVER2.BO1';
    wires[4].destination = 'DRIVER1.BO1';
    wires[5].destination = 'DRIVER1.B01';
    wires[6].destination = 'DRIVER2.A01';
    wires[7].source = 'MOTOR4.NEGATIVE';
    wires.shift();
    wires.push({ id: 'unknown', source: 'DRIVER1.AO1', destination: 'MOTOR9.POS' });
    const rows = details(wires);
    assert.equal(rows[0].actualDriverId, '—');
    assert.equal(rows[0].matches, false);
    assert.equal(rows[2].actualDriverId, 'DRIVER2');
    assert.equal(rows[2].expectedDriverId, 'DRIVER1 or DRIVER2');
    assert.equal(rows[4].actualDriverTerminal, 'BO1');
    assert.equal(rows[4].expectedDriverTerminal, 'AO1 or AO2');
    assert.equal(rows[5].actualDriverTerminal, 'B01');
    assert.equal(rows[6].actualDriverTerminal, 'A01');
    assert.equal(rows[7].actualDriverId, '—');
    assert.equal(rows.find(row => row.motorTerminal === 'NEGATIVE').expectedDriverId, '—');
    assert.equal(rows.find(row => row.motorId === 'MOTOR9').matches, false);
    assert.equal(rows.filter(row => row.matches).length, 0);
    assert.equal(validateWiring(wires, reference).categoryProgress.motors.correctCount, 0);
});

test('distinct valid motor pairs are counted and only the extra duplicate is rejected', () => {
    const wires = motors();
    wires.push({ id: 'duplicate', source: wires[0].destination, destination: wires[0].source });
    const result = validateWiring(wires, reference), rows = details(wires);
    assert.equal(result.categoryProgress.motors.correctCount, 8);
    assert.equal(result.duplicateConnections.length, 1);
    assert.equal(rows.filter(row => row.matches).length, 8);
    assert.equal(rows.filter(row => row.duplicate).length, 1);
    assert.equal(rows.find(row => row.wireId === 'duplicate').matches, false);
    assert.equal(rows[0].matches, true);
    const noIds = details(wires.map(({ source, destination }) => ({ source, destination })));
    assert.equal(noIds.filter(row => row.matches).length, 8);
    assert.equal(noIds.filter(row => row.duplicate).length, 1);
    const sameDirection = details([wires[0], { ...wires[0], id: undefined }].map(({ source, destination }) => ({ source, destination })));
    assert.equal(sameDirection[0].matches, false, 'One lead cannot satisfy a whole motor');
    assert.equal(sameDirection[1].duplicate, true);
});

test('a motor wired to a non-driver shows the actual endpoint without hiding or renaming it', () => {
    const row = details([{ id: 'wrong', source: 'STM32.GND1', destination: 'MOTOR1.POS' }])[0];
    assert.equal(row.actualDriverId, 'STM32');
    assert.equal(row.actualDriverTerminal, 'GND1');
    assert.equal(row.matches, false);
});
