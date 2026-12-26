import test from 'node:test';
import assert from 'node:assert/strict';
import { FOUR_WHEEL_MICROMOUSE_V1 as reference } from '../js/wiring-bench/wiring-configurations.js';
import { validateWiring } from '../js/wiring-bench/wiring-validator.js';
import { hardware } from '../js/wiring-bench/hardware-definitions.js';
import { ConnectionGraph } from '../js/wiring-bench/connection-graph.js';

const wires = () => reference.connections.map((connection, index) => ({
    id: 'wire' + index, source: connection.source, destination: connection.destination, color: '#59ecc4'
}));

test('reference matches every supplied header mapping and uses distinct physical ground sockets', () => {
    const terminals = hardware().flatMap(component => component.terminals);
    const label = id => terminals.find(terminal => terminal.id === id)?.label;
    const actual = reference.connections.map(connection =>
        `${connection.source.split('.')[0]} ${label(connection.source)} -> ${connection.destination.split('.')[0]} ${label(connection.destination)}`);
    assert.deepEqual(actual, [
        'DRIVER1 VCC -> STM32 A4 PC1', 'DRIVER1 GND 1 -> STM32 GND 2',
        'DRIVER1 PWMA -> STM32 A3 PB0', 'DRIVER1 AIN1 -> STM32 A0 PA0',
        'DRIVER1 AIN2 -> STM32 A1 PA1', 'DRIVER1 STBY -> STM32 A2 PA4',
        'DRIVER1 BIN1 -> STM32 D2 PA10', 'DRIVER1 BIN2 -> STM32 D3 PB3',
        'DRIVER1 PWMB -> STM32 D4 PB5', 'DRIVER2 VCC -> STM32 3V3',
        'DRIVER2 GND 1 -> STM32 GND 1', 'DRIVER2 PWMA -> STM32 D5 PB4',
        'DRIVER2 AIN1 -> STM32 D7 PA8', 'DRIVER2 AIN2 -> STM32 D8 PA9',
        'DRIVER2 STBY -> STM32 D11 PA7', 'DRIVER2 BIN1 -> STM32 D9 PC7',
        'DRIVER2 BIN2 -> STM32 D10 PB6', 'DRIVER2 PWMB -> STM32 D6 PB10',
        'BATTERY + 1 -> DRIVER1 VM', 'BATTERY − 1 -> DRIVER1 GND 2',
        'BATTERY + 2 -> DRIVER2 VM', 'BATTERY − 2 -> DRIVER2 GND 2',
        'MOTOR1 + -> DRIVER1 AO1', 'MOTOR1 − -> DRIVER1 AO2',
        'MOTOR2 + -> DRIVER1 BO1', 'MOTOR2 − -> DRIVER1 BO2',
        'MOTOR3 + -> DRIVER2 AO1', 'MOTOR3 − -> DRIVER2 AO2',
        'MOTOR4 + -> DRIVER2 BO1', 'MOTOR4 − -> DRIVER2 BO2'
    ]);
    const endpoints = reference.connections.flatMap(connection => [connection.source, connection.destination]);
    assert.equal(new Set(endpoints).size, 60, 'No physical socket is required twice');
    assert.equal(reference.assumptions.length, 4);
});

test('empty wiring returns 0/30 with all category totals and missing connections', () => {
    const result = validateWiring([], reference);
    assert.equal(result.isValid, false);
    assert.equal(result.correctCount, 0);
    assert.equal(result.totalRequired, 30);
    assert.deepEqual(result.missingConnections.slice(0, 22), reference.connections.slice(0, 22));
    assert.ok(result.missingConnections.slice(22).every(connection =>
        connection.destination.startsWith('@unresolved-motor:') && connection.message.includes('unused driver channel')));
    assert.deepEqual(Object.values(result.categoryProgress).map(progress => progress.totalRequired), [9, 9, 4, 8]);
    assert.ok(Object.values(result.categoryProgress).every(progress => progress.correctCount === 0 && !progress.isComplete));
    assert.deepEqual(result.incorrectConnections, []);
    assert.deepEqual(result.duplicateConnections, []);
});

test('one correct wire scores 1/30; direction, color, drawing metadata and wire order are ignored', () => {
    const wire = wires()[3]; // STM32 A0 and Board 1 AIN1
    assert.equal(validateWiring([wire], reference).correctCount, 1);
    const reversed = { ...wire, source: wire.destination, destination: wire.source, color: '#ff0000', path: 'unrelated' };
    assert.equal(validateWiring([reversed], reference).correctCount, 1);
    const reordered = wires().reverse().map(wire => ({ ...wire, source: wire.destination, destination: wire.source, color: '#000000' }));
    assert.equal(validateWiring(reordered, reference).isValid, true);
});

test('incorrect pins remain missing and yield stable endpoint diagnostics', () => {
    const wrong = { ...wires()[3], destination: 'STM32.PA1' };
    const result = validateWiring([wrong], reference);
    assert.equal(result.correctCount, 0);
    assert.equal(result.missingConnections.length, 30);
    assert.deepEqual(result.incorrectConnections, [{ wireId: wrong.id, source: 'DRIVER1.AIN1', destination: 'STM32.PA1' }]);
});

test('duplicates never increase the score, including reversed and unexpected pairs', () => {
    const correct = wires()[0];
    const duplicate = { ...correct, id: 'duplicate', source: correct.destination, destination: correct.source };
    const wrong = { id: 'wrong', source: 'STM32.5V', destination: 'BATTERY.POS3' };
    const result = validateWiring([correct, duplicate, wrong, { ...wrong, id: 'wrong-copy' }], reference);
    assert.equal(result.correctCount, 1);
    assert.equal(result.incorrectConnections.length, 1);
    assert.equal(result.duplicateConnections.length, 2);
    assert.equal(result.duplicateConnections[0].originalWireId, correct.id);
    assert.equal(result.isValid, false);
    assert.equal(validateWiring([...wires(), duplicate], reference).isValid, false);
});

test('30 correct connections succeed, extra wires prevent success, and removal clears success', () => {
    const complete = wires();
    const result = validateWiring(complete, reference);
    assert.equal(result.isValid, true);
    assert.equal(result.correctCount, 30);
    assert.equal(result.missingConnections.length, 0);
    assert.ok(Object.values(result.categoryProgress).every(progress => progress.isComplete));
    const extra = validateWiring([...complete, { source: 'STM32.5V', destination: 'BATTERY.POS3' }], reference);
    assert.equal(extra.correctCount, 30);
    assert.equal(extra.isValid, false);
    assert.equal(extra.incorrectConnections.length, 1);
    const removed = validateWiring(complete.slice(1), reference);
    assert.equal(removed.isValid, false);
    assert.equal(removed.correctCount, 29);
    assert.equal(removed.categoryProgress.board1.correctCount, 8);
});

test('physical battery sockets and driver ground terminals are not interchangeable for reference matching', () => {
    const input = wires();
    input[18].source = 'BATTERY.POS3';
    input[19].destination = 'DRIVER1.GND3';
    const result = validateWiring(input, reference);
    assert.equal(result.correctCount, 28);
    assert.equal(result.missingConnections.length, 2);
    assert.equal(result.incorrectConnections.length, 2);
});

for (const [motor, driver, channel] of [
    ['MOTOR1', 'DRIVER1', 'A'], ['MOTOR2', 'DRIVER1', 'B'],
    ['MOTOR3', 'DRIVER2', 'A'], ['MOTOR4', 'DRIVER2', 'B']
]) {
    test(`${motor} accepts either board and polarity but rejects the wrong channel type in either drawing direction`, () => {
        for (const [wrongDriver, positive, negative] of [
            [driver, channel + 'O2', channel + 'O1'],
            [driver === 'DRIVER1' ? 'DRIVER2' : 'DRIVER1', channel + 'O1', channel + 'O2'],
            [driver, (channel === 'A' ? 'B' : 'A') + 'O1', (channel === 'A' ? 'B' : 'A') + 'O2']
        ]) for (const reversed of [false, true]) {
            const graph = new ConnectionGraph(hardware());
            for (const [polarity, output] of [['POS', positive], ['NEG', negative]]) {
                const endpoints = [motor + '.' + polarity, wrongDriver + '.' + output];
                if (reversed) endpoints.reverse();
                graph.add({ source: endpoints[0], destination: endpoints[1], jumperType: 'female-female', color: '#123456' });
            }
            const result = validateWiring(graph.connections(), reference);
            const valid = positive.startsWith(channel);
            assert.equal(result.isValid, false);
            assert.equal(result.correctCount, valid ? 2 : 0);
            assert.equal(result.categoryProgress.motors.correctCount, valid ? 2 : 0);
            assert.equal(result.incorrectConnections.length, valid ? 0 : 2);
        }
    });
}

test('reversed right-side polarity succeeds with the other reference connections', () => {
    const input = wires();
    const oldOutputs = {
        'MOTOR3.POS': 'DRIVER2.AO2', 'MOTOR3.NEG': 'DRIVER2.AO1',
        'MOTOR4.POS': 'DRIVER2.BO2', 'MOTOR4.NEG': 'DRIVER2.BO1'
    };
    for (const wire of input) wire.destination = oldOutputs[wire.source] || wire.destination;
    const result = validateWiring(input, reference);
    assert.equal(result.isValid, true);
    assert.equal(result.correctCount, 30);
    assert.equal(result.categoryProgress.motors.correctCount, 8);
    assert.equal(result.incorrectConnections.length, 0);
    assert.equal(result.missingConnections.length, 0);
    for (const category of ['board1', 'board2', 'battery']) assert.equal(result.categoryProgress[category].isComplete, true);
});

test('all 30 reference connections retain existing connector fit rules for every connector setup', () => {
    for (const drivers of ['m', 'f']) for (const motors of ['m', 'f']) {
        const graph = new ConnectionGraph(hardware({ drivers, motors }));
        for (const wire of wires()) {
            const ends = [wire.source, wire.destination].map(id => graph.terminal(id).gender === 'm' ? 'female' : 'male');
            const jumperType = ends[0] === ends[1] ? ends.join('-') : 'male-female';
            graph.add({ ...wire, jumperType });
        }
        assert.equal(validateWiring(graph.connections(), reference).isValid, true);
        assert.throws(() => graph.add({ source: 'STM32.5V', destination: 'BATTERY.POS3', jumperType: 'female-female', color: '#123456' }), /require a male-male/);
    }
});

test('validator is pure, supports another configuration, and rejects ambiguous duplicate reference pairs', () => {
    const input = wires(), beforeWires = structuredClone(input), beforeReference = structuredClone(reference);
    validateWiring(input, reference);
    assert.deepEqual(input, beforeWires);
    assert.deepEqual(reference, beforeReference);
    const next = { categories: [{ id: 'signal', label: 'Signal' }], connections: [
        { source: 'OTHER.PIN1', destination: 'OTHER.PIN2', category: 'signal' }
    ] };
    assert.equal(validateWiring([{ source: 'OTHER.PIN2', destination: 'OTHER.PIN1' }], next).isValid, true);
    assert.throws(() => validateWiring([], { ...next, connections: [...next.connections, ...next.connections] }), /duplicate connection/);
});
