import test from 'node:test';
import assert from 'node:assert/strict';
import { FOUR_WHEEL_MICROMOUSE_V1 as reference } from '../js/wiring-bench/wiring-configurations.js';
import { resolveMotorConfiguration } from '../js/wiring-bench/wiring-motor-configuration.js';
import { validateWiring } from '../js/wiring-bench/wiring-validator.js';
import { hardware } from '../js/wiring-bench/hardware-definitions.js';
import { ConnectionGraph } from '../js/wiring-bench/connection-graph.js';
import { autoWireMotors } from '../js/wiring-bench/wiring-motor-autowire.js';
import { motorConnectionDetails } from '../js/wiring-bench/wiring-motor-diagnostics.js';

// Independent literal expectations, rather than importing the resolver's channels.
const channels = [
    ['DRIVER1.AO1', 'DRIVER1.AO2'], ['DRIVER1.BO1', 'DRIVER1.BO2'],
    ['DRIVER2.AO1', 'DRIVER2.AO2'], ['DRIVER2.BO1', 'DRIVER2.BO2']
];
const otherWires = reference.connections.filter(connection => connection.category !== 'motors');
const motorWires = (assignments = [0, 1, 2, 3], polarity = 0) => assignments.flatMap((channel, i) =>
    ['POS', 'NEG'].map((lead, j) => ({ id: `motor-${i}-${j}`, source: `MOTOR${i + 1}.${lead}`,
        destination: channels[channel][j ^ ((polarity >> i) & 1)] })));
const reverse = wires => wires.map(wire => ({ ...wire, source: wire.destination, destination: wire.source })).reverse();
const permutations = items => items.length ? items.flatMap(item =>
    permutations(items.filter(other => other !== item)).map(rest => [item, ...rest])) : [[]];

test('empty and one through four complete motors score 0, 2, 4, 6, 8 out of 30', () => {
    for (let count = 0; count <= 4; count++) {
        const result = validateWiring(motorWires().slice(0, count * 2), reference);
        assert.equal(result.correctCount, count * 2);
        assert.equal(result.totalRequired, 30);
        assert.equal(result.categoryProgress.motors.correctCount, count * 2);
        assert.equal(result.missingConnections.length, 30 - count * 2);
        assert.equal(result.isValid, false);
    }
});

test('M1 accepts A on either board with either polarity and drawing direction', () => {
    for (const [channel, polarity] of [[0, 0], [0, 1], [2, 0], [2, 1]]) {
        const wires = motorWires([channel], polarity);
        for (const input of [wires, reverse(wires)]) {
            const result = validateWiring(input, reference);
            assert.equal(result.correctCount, 2);
            assert.equal(result.categoryProgress.motors.correctCount, 2);
            assert.equal(result.incorrectConnections.length, 0);
        }
    }
});

test('all 384 channel/polarity permutations accept 64 A/B-compliant configurations and reject 320', () => {
    let checked = 0, accepted = 0;
    for (const assignment of permutations([0, 1, 2, 3])) for (let polarity = 0; polarity < 16; polarity++) {
        const motors = motorWires(assignment, polarity);
        const validMotors = assignment.filter((channel, i) => channel % 2 === i % 2).length;
        const expectedCount = validMotors * 2;
        const resolved = resolveMotorConfiguration(motors, reference);
        assert.equal(resolved.connections.length, 30);
        assert.deepEqual(resolved.connections.slice(0, 22), otherWires);
        resolved.connections.slice(22).forEach((connection, i) => {
            if (assignment[Math.floor(i / 2)] % 2 === Math.floor(i / 2) % 2) {
                assert.equal(connection.source, motors[i].source);
                assert.equal(connection.destination, motors[i].destination);
            }
            else assert.ok(connection.destination.startsWith('@unresolved-motor:'));
        });
        const partial = validateWiring(motors, reference);
        assert.equal(partial.correctCount, expectedCount);
        assert.equal(motorConnectionDetails(motors, reference, partial).filter(row => row.matches).length, expectedCount);
        // Exercise actual graph fit, stable IDs and matching with all connector
        // setups, wire directions, order and colors for each configuration.
        for (const drivers of ['m', 'f']) for (const motorsSetting of ['m', 'f']) {
            const settings = { drivers, motors: motorsSetting };
            for (const input of [[...otherWires, ...motors], reverse([...otherWires, ...motors])]) {
                const graph = new ConnectionGraph(hardware(settings));
                for (const { source, destination } of input) {
                    const genders = [source, destination].map(id => graph.terminal(id).gender);
                    const jumperType = genders[0] !== genders[1] ? 'male-female' :
                        genders[0] === 'm' ? 'female-female' : 'male-male';
                    graph.add({ source, destination, jumperType, color: '#abcdef' });
                }
                const result = validateWiring(graph.connections(), reference);
                assert.equal(result.isValid, validMotors === 4, JSON.stringify({ assignment, polarity, settings }));
                assert.equal(result.correctCount, 22 + expectedCount);
                assert.equal(result.totalRequired, 30);
                assert.deepEqual(Object.keys(result), ['isValid', 'totalRequired', 'correctCount',
                    'missingConnections', 'incorrectConnections', 'duplicateConnections', 'categoryProgress']);
            }
        }
        checked++;
        if (validMotors === 4) accepted++;
    }
    assert.equal(checked, 384);
    assert.equal(accepted, 64);
    assert.equal(checked - accepted, 320);
});

test('all mixed channel, mixed driver and repeated output pairs fail for every motor', () => {
    const outputs = channels.flat();
    for (let motor = 1; motor <= 4; motor++) for (const positive of outputs) for (const negative of outputs) {
        const channelType = motor % 2 === 1 ? 'A' : 'B';
        const valid = positive !== negative && positive.includes('.' + channelType + 'O') &&
            channels.some(channel => channel.includes(positive) && channel.includes(negative));
        const wires = [
            { source: `MOTOR${motor}.POS`, destination: positive },
            { source: `MOTOR${motor}.NEG`, destination: negative }
        ];
        for (const input of [wires, reverse(wires)]) {
            const result = validateWiring(input, reference);
            assert.equal(result.categoryProgress.motors.correctCount, valid ? 2 : 0);
            assert.equal(result.incorrectConnections.length, valid ? 0 : 2);
        }
    }
});

test('all 3712 repeated-channel/polarity configurations fail, with every claimant unsatisfied', () => {
    let checked = 0;
    for (let n = 0; n < 256; n++) {
        const assignment = [0, 1, 2, 3].map(i => (n >> (2 * i)) & 3);
        if (new Set(assignment).size === 4) continue;
        const validMotors = assignment.filter((channel, i) => channel % 2 === i % 2 &&
            assignment.filter(other => other === channel).length === 1).length;
        for (let polarity = 0; polarity < 16; polarity++) {
            const wires = [...otherWires, ...motorWires(assignment, polarity)];
            const result = validateWiring(wires, reference);
            assert.equal(result.isValid, false);
            assert.equal(result.correctCount, 22 + validMotors * 2);
            assert.equal(result.categoryProgress.motors.correctCount, validMotors * 2);
            assert.equal(result.missingConnections.length, 8 - validMotors * 2);
            assert.deepEqual(validateWiring(reverse(wires), reference).categoryProgress, result.categoryProgress);
            checked++;
        }
    }
    assert.equal(checked, 3712);
});

test('incomplete and conflicting motors retain two unreachable requirements without copying invalid wires', () => {
    const valid = motorWires([0]);
    const cases = [[], valid.slice(0, 1),
        [...valid, { source: 'MOTOR1.POS', destination: 'DRIVER2.BO1' }],
        [...valid, { source: 'STM32.5V', destination: 'DRIVER1.AO1' }],
        [...valid, { source: 'MOTOR1.EXTRA', destination: 'DRIVER2.BO1' }],
        [{ source: 'MOTOR1.POS', destination: 'STM32.5V' }, valid[1]],
        [{ source: 'MOTOR1.POS', destination: 'DRIVER1.A01' }, valid[1]],
        [{ source: 'MOTOR1.POS', destination: '@unresolved-motor:MOTOR1.POS' }, valid[1]]
    ];
    const terminals = new Set(hardware().flatMap(component => component.terminals.map(terminal => terminal.id)));
    for (const wires of cases) {
        const resolved = resolveMotorConfiguration(wires, reference);
        const missing = resolved.connections.filter(connection => connection.category === 'motors');
        assert.equal(missing.length, 8);
        assert.equal(new Set(missing.map(connection => connection.destination)).size, 8);
        for (const connection of missing) {
            assert.ok(!terminals.has(connection.destination));
            assert.ok(!wires.some(wire => [wire.source, wire.destination].includes(connection.destination)));
            assert.match(connection.message, /M[1-4] · [＋+−].*unused driver channel/);
        }
        const result = validateWiring(wires, reference);
        assert.equal(result.correctCount, 0);
        assert.equal(result.totalRequired, 30);
        assert.equal(result.missingConnections.filter(connection => connection.source.startsWith('MOTOR1.')).length, 2);
    }
});

test('resolver preserves frozen inputs, all 22 non-motor pairs and the Auto Wire Motors preset', () => {
    const freeze = object => {
        if (object && typeof object === 'object') {
            Object.values(object).forEach(freeze);
            Object.freeze(object);
        }
        return object;
    };
    const original = structuredClone(reference), frozen = freeze(structuredClone(reference));
    const wires = freeze(motorWires([2, 3, 0, 1], 15));
    const resolved = resolveMotorConfiguration(wires, frozen);
    assert.notEqual(resolved, frozen);
    assert.notEqual(resolved.connections, frozen.connections);
    assert.equal(validateWiring(wires, frozen).correctCount, 8);
    assert.deepEqual(frozen, original);
    assert.deepEqual(reference, original);
    const auto = autoWireMotors({ version: 1, profile: 'orion-large-car', drivers: 'm', motors: 'm', wires: [] }, '#123456');
    assert.deepEqual(auto.wires.map(({ source, destination }) => ({ source, destination })),
        original.connections.slice(22).map(({ source, destination }) => ({ source, destination })));
    assert.equal(validateWiring([...otherWires, ...auto.wires], reference).correctCount, 30);
    assert.deepEqual(reference, original);
});
