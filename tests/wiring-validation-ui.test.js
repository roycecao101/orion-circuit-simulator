// Exercise the actual editor and validation panel; SVG geometry needs a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initializeWiring } from '../js/wiring-bench/wiring-editor.js';
import { FOUR_WHEEL_MICROMOUSE_V1 as reference } from '../js/wiring-bench/wiring-configurations.js';
import { hardware } from '../js/wiring-bench/hardware-definitions.js';
import { ConnectionGraph } from '../js/wiring-bench/connection-graph.js';
import { STORAGE_KEY } from '../js/wiring-bench/wiring-storage.js';

function completeSave(settings = { drivers: 'm', motors: 'm' }) {
    const graph = new ConnectionGraph(hardware(settings));
    for (const connection of reference.connections) {
        const genders = [connection.source, connection.destination].map(id => graph.terminal(id).gender);
        const jumperType = genders[0] !== genders[1] ? 'male-female' : genders[0] === 'm' ? 'female-female' : 'male-male';
        graph.add({ source: connection.source, destination: connection.destination, jumperType, color: '#123456' });
    }
    return { version: 1, profile: 'orion-large-car', ...settings, wires: graph.connections() };
}

function setup(savedValue) {
    const elements = new Map(), saved = new Map(), events = new Map();
    if (savedValue !== undefined) saved.set(STORAGE_KEY, savedValue);
    class Element {
        constructor(tag = 'div') {
            this.tag = tag;
            this.children = [];
            this.dataset = {};
            this.attributes = {};
            this.style = { setProperty() {} };
            this.classList = { toggle() {}, remove() {}, add() {} };
            this.value = '';
            this.clientWidth = 600;
            this.files = [];
        }
        set innerHTML(value) { this.html = value; }
        get innerHTML() { return this.html || ''; }
        insertAdjacentHTML() {}
        append(...children) { this.children.push(...children); }
        replaceChildren() { this.children = []; }
        setAttribute(name, value) { this.attributes[name] = value; }
        getBoundingClientRect() { return { left: 10, right: 100, top: 10, height: 25 }; }
        addEventListener(type, listener) { this['on' + type] = listener; }
        click() { if (!this.disabled) return this.onclick?.({ target: this }); }
    }
    const html = fs.readFileSync('orion-wiring-bench.html', 'utf8');
    for (const match of html.matchAll(/<(\w+)\b([^>]*\bid=(?:"([^"]+)"|([^\s>]+))[^>]*)>/g))
        elements.set(match[3] || match[4], new Element(match[1]));
    Object.assign(globalThis, {
        document: {
            getElementById: id => { assert.ok(elements.has(id), 'Missing element: ' + id); return elements.get(id); },
            createElement: tag => new Element(tag)
        },
        window: { addEventListener(type, listener) { events.set(type, listener); } },
        localStorage: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) }
    });
    initializeWiring();
    const $ = id => elements.get(id);
    const pin = (component, label) => $('board').children.find(child => child.dataset.name === component)
        .children.find(child => child.className?.startsWith('pin') && child.textContent === label);
    const importSave = async data => {
        $('file').files = [{ size: 100, text: async () => JSON.stringify(data) }];
        await $('file').onchange({ target: $('file') });
    };
    return { $, pin, saved, importSave, keyDown: key => events.get('keydown')({ key }) };
}

test('delete mode targets one wire, supports terminals and paths, and preserves undo and validation', () => {
    const complete = completeSave();
    const { $, pin, saved, keyDown } = setup(JSON.stringify(complete));
    const firstId = complete.wires[0].id;
    const clickWire = id => $('lines').onclick({ target: { dataset: { wireId: id } } });
    assert.equal($('list').children[0].children.at(-1).textContent, 'Delete wire');
    clickWire(firstId);
    assert.equal($('count').textContent, 30, 'Clicking a wire outside delete mode does not delete it');
    $('delete-wire').click();
    assert.equal($('delete-wire').attributes['aria-pressed'], 'true');
    assert.equal($('cancel').disabled, false);
    assert.match($('message').textContent, /Delete mode/);
    assert.match($('lines').innerHTML, /class="wire-hit" data-wire-id="wire1"/);
    pin('Driver 1', 'VCC').click();
    assert.equal($('count').textContent, 29);
    assert.equal($('validation-count').textContent, '29/30 correct connections');
    assert.equal($('wiring-validation').dataset.state, 'incomplete');
    assert.equal(JSON.parse(saved.get(STORAGE_KEY)).wires.some(wire => wire.id === firstId), false);
    clickWire(complete.wires[1].id);
    assert.equal($('count').textContent, 28);
    assert.equal($('validation-count').textContent, '28/30 correct connections');
    $('undo').click();
    $('undo').click();
    assert.equal($('wiring-validation').dataset.state, 'complete');
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), complete);
    keyDown('Escape');
    assert.equal($('delete-wire').attributes['aria-pressed'], 'false');
    assert.doesNotMatch($('lines').innerHTML, /wire-hit/);
    $('delete-wire').click();
    $('cancel').click();
    assert.equal($('board').dataset.deleteMode, 'false');
    $('delete-wire').click();
    $('delete-wire').click();
    assert.equal($('board').dataset.deleteMode, 'false');
    $('delete-wire').click();
    $('colors').children[1].click();
    assert.equal($('board').dataset.deleteMode, 'false');
    $('delete-wire').click();
    $('type').children[0].click();
    assert.equal($('board').dataset.deleteMode, 'false');
    $('clear').click();
    assert.equal($('delete-wire').disabled, true);
    pin('MCU', '5V').click();
    pin('Battery', '+ 3').click();
    assert.equal($('count').textContent, 1);
    $('delete-wire').click();
    pin('Battery', '+ 3').click();
    assert.equal($('count').textContent, 0);
    assert.equal($('delete-wire').disabled, true);
    assert.equal($('delete-wire').attributes['aria-pressed'], 'false');
    $('undo').click();
    assert.equal($('count').textContent, 1);
    assert.equal($('delete-wire').disabled, false);
});

test('an empty M1 terminal starts reconnecting to Board 1 after deleting a wire', () => {
    const complete = completeSave();
    const { $, pin, saved } = setup(JSON.stringify(complete));
    $('type').children[2].click(); // Female–female fits motor and driver posts.
    $('delete-wire').click();
    pin('M1', '+').click();
    assert.equal($('count').textContent, 29);
    assert.equal($('board').dataset.deleteMode, 'true');
    pin('M1', '+').click();
    assert.equal($('board').dataset.deleteMode, 'false');
    assert.equal($('delete-wire').attributes['aria-pressed'], 'false');
    assert.doesNotMatch($('lines').innerHTML, /wire-hit/);
    assert.match($('message').textContent, /M1 · \+ selected/);
    pin('Driver 1', 'AO1').click();
    assert.equal($('count').textContent, 30);
    assert.equal($('wiring-validation').dataset.state, 'complete');
    const restored = JSON.parse(saved.get(STORAGE_KEY)).wires;
    assert.ok(restored.some(wire => wire.source === 'MOTOR1.POS' && wire.destination === 'DRIVER1.AO1'));
    $('undo').click();
    assert.equal($('count').textContent, 29);
    $('undo').click();
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), complete);
});

test('panel follows editor creation, validation button, removal, undo, clear, restore, import and connector changes', async t => {
    t.mock.method(console, 'table', () => {});
    t.mock.method(console, 'info', () => {});
    let { $, pin, saved, importSave } = setup();
    assert.equal($('validation-count').textContent, '0/30 correct connections');
    assert.equal($('validation-progress').value, 0);
    assert.equal($('validation-progress').max, 30);
    assert.equal($('validation-missing').children.length, 30);
    assert.deepEqual($('validation-categories').children.map(child => child.textContent), [
        'Board 1: 0/9', 'Board 2: 0/9', 'Battery: 0/4', 'Motor: 0/8'
    ]);
    // Select the driver first to exercise reversed endpoints in the editor.
    pin('Driver 1', 'AIN1').click();
    pin('MCU', 'A0 PA0').click();
    assert.equal($('validation-count').textContent, '1/30 correct connections');
    $('validate-wiring').click();
    assert.equal($('validation-count').textContent, '1/30 correct connections');
    assert.match($('lines').innerHTML, /<path/);
    assert.equal(JSON.parse(saved.get(STORAGE_KEY)).wires.length, 1);
    $('list').children[0].children.at(-1).click();
    assert.equal($('validation-count').textContent, '0/30 correct connections');
    $('undo').click();
    assert.equal($('validation-count').textContent, '1/30 correct connections');
    $('clear').click();
    assert.equal($('validation-count').textContent, '0/30 correct connections');

    const complete = completeSave();
    await importSave(complete);
    assert.equal($('wiring-validation').dataset.state, 'complete');
    assert.equal($('validation-status').textContent, 'Reference Configuration Matched');
    assert.equal($('validation-description').textContent,
        'All 30 required connections match the Four-Wheel Micromouse V1 configuration.');
    assert.match($('validation-warning').textContent, /Board 1 VCC → STM32 A4/);
    assert.match($('validation-warning').textContent, /does not verify electrical safety/);
    assert.equal($('validation-assumptions').children.length, 4);

    $('list').children[0].children.at(-1).click();
    assert.equal($('wiring-validation').dataset.state, 'incomplete');
    assert.equal($('validation-count').textContent, '29/30 correct connections');
    assert.notEqual($('validation-status').textContent, 'Reference Configuration Matched');
    $('undo').click();
    assert.equal($('wiring-validation').dataset.state, 'complete');

    // Extra wire uses free female sockets and the existing male-male selection.
    $('type').children[0].click();
    pin('MCU', '5V').click();
    pin('Battery', '+ 3').click();
    assert.equal($('wiring-validation').dataset.state, 'incorrect');
    assert.equal($('validation-count').textContent, '30/30 correct connections');
    assert.equal($('validation-incorrect-count').textContent, 1);
    assert.match($('validation-incorrect').children[0].textContent, /Unexpected: STM32 · 5V ↔ Battery · \+ 3/);
    assert.notEqual($('validation-status').textContent, 'Reference Configuration Matched');
    $('undo').click();
    assert.equal($('wiring-validation').dataset.state, 'complete');

    await importSave({});
    assert.match($('message').textContent, /Could not import/);
    assert.equal($('wiring-validation').dataset.state, 'complete', 'Invalid imports preserve current wiring');
    await importSave({ ...complete, wires: complete.wires.slice(1) });
    assert.equal($('validation-count').textContent, '29/30 correct connections');
    $('undo').click();
    assert.equal($('wiring-validation').dataset.state, 'complete');
    $('drivers').value = 'f';
    $('drivers').onchange();
    assert.equal($('wiring-validation').dataset.state, 'incomplete');
    assert.equal($('validation-count').textContent, '0/30 correct connections');
    $('undo').click();
    assert.equal($('wiring-validation').dataset.state, 'complete');

    ({ $, pin, saved, importSave } = setup(JSON.stringify(complete)));
    assert.equal($('wiring-validation').dataset.state, 'complete', 'Saved reference wiring validates on initialization');
    $('clear').click();
    assert.equal($('wiring-validation').dataset.state, 'incomplete');
    assert.equal($('validation-count').textContent, '0/30 correct connections');

    ({ $, saved } = setup('{broken'));
    assert.equal($('validation-count').textContent, '0/30 correct connections');
    assert.match($('message').textContent, /Saved wiring could not be restored/);
    $('validate-wiring').click();
    assert.equal(saved.get(STORAGE_KEY), '{broken', 'Manual validation does not overwrite a corrupt saved configuration');
});

test('motor details follow displayed motor IDs and log the loaded reference only on Validate Wiring', t => {
    const table = t.mock.method(console, 'table', () => {});
    const info = t.mock.method(console, 'info', () => {});
    const { $, pin, saved } = setup(JSON.stringify(completeSave()));
    assert.equal(table.mock.callCount(), 0);
    assert.equal(info.mock.callCount(), 0);
    assert.match($('validation-loaded-configuration').textContent, /four-wheel-micromouse-v1.*motor-wiring-debug-v1/);
    const tableRows = () => $('validation-motor-details').children.map(row => row.children.map(cell => cell.textContent));
    assert.equal(tableRows().length, 8);
    assert.ok(tableRows().every(row => row[6] === 'Yes'));
    for (const [motor, location] of [['M1', 'Front left'], ['M2', 'Rear left'], ['M3', 'Front right'], ['M4', 'Rear right']]) {
        assert.match($('board').children.find(child => child.dataset.name === motor).innerHTML, new RegExp(motor + ' · ' + location));
    }
    const before = saved.get(STORAGE_KEY);
    $('validate-wiring').click();
    assert.equal(table.mock.callCount(), 1);
    assert.equal(info.mock.callCount(), 1);
    const logged = table.mock.calls[0].arguments[0];
    assert.equal(logged.length, 8);
    assert.ok(logged.every(row => row.Matches));
    assert.equal(logged[2]['Motor ID'], 'MOTOR2');
    assert.equal(logged[2]['Expected driver ID (either board)'], 'DRIVER1 or DRIVER2');
    assert.equal(logged[4]['Expected driver terminal (either polarity)'], 'AO1 or AO2');
    const loaded = info.mock.calls[0].arguments[1];
    assert.equal(loaded.configurationId, reference.id);
    assert.match(loaded.configurationSource, /wiring-configurations\.js$/);
    assert.deepEqual(loaded.referenceConnections, reference.connections);
    assert.equal(loaded.motorProgress.correctCount, 8);
    assert.equal(saved.get(STORAGE_KEY), before);
    $('delete-wire').click();
    pin('M2', '+').click();
    assert.equal(tableRows()[2][2], '—');
    assert.equal(tableRows()[2][6], 'No');
    assert.equal(table.mock.callCount(), 1, 'Automatic updates do not log console tables');
    $('undo').click();
    assert.equal(tableRows()[2][6], 'Yes');
    $('clear').click();
    assert.ok(tableRows().every(row => row[2] === '—' && row[6] === 'No'));
    const html = fs.readFileSync('orion-wiring-bench.html', 'utf8');
    assert.match(html, /<progress id="validation-progress"[^>]*><\/progress>\s*<details id="validation-details"><summary>/);
});

// Independent literal expectations prevent auto-wiring/reference agreement from masking a bad mapping.
const expectedMotorPairs = [
    ['MOTOR1.POS', 'DRIVER1.AO1'], ['MOTOR1.NEG', 'DRIVER1.AO2'],
    ['MOTOR2.POS', 'DRIVER1.BO1'], ['MOTOR2.NEG', 'DRIVER1.BO2'],
    ['MOTOR3.POS', 'DRIVER2.AO1'], ['MOTOR3.NEG', 'DRIVER2.AO2'],
    ['MOTOR4.POS', 'DRIVER2.BO1'], ['MOTOR4.NEG', 'DRIVER2.BO2']
];
const hasMotor = wire => [wire.source, wire.destination].some(endpoint => endpoint.startsWith('MOTOR'));

for (const [name, motorIds] of [
    ['M1 alone', [1]], ['M2 alone', [2]], ['M3 alone', [3]], ['M4 alone', [4]],
    ['both left motors', [1, 2]], ['both right motors', [3, 4]], ['all four motors', [1, 2, 3, 4]]
]) for (const reversed of [false, true]) {
    const expectedCount = motorIds.length * 2;
    test(`${name} produces ${expectedCount}/8 through terminal clicks (${reversed ? 'driver' : 'motor'} first)`, () => {
        const { $, pin, saved } = setup();
        $('type').children[2].click();
        const pairs = expectedMotorPairs.filter(([motor]) => motorIds.some(id => motor.startsWith(`MOTOR${id}.`)));
        for (const [motor, driver] of pairs) {
            const [motorId, polarity] = motor.split('.'), [driverId, output] = driver.split('.');
            const endpoints = [pin(motorId.replace('MOTOR', 'M'), polarity === 'POS' ? '+' : '−'),
                pin(driverId.replace('DRIVER', 'Driver '), output)];
            if (reversed) endpoints.reverse();
            endpoints.forEach(endpoint => endpoint.click());
        }
        assert.equal($('validation-categories').children[3].textContent, `Motor: ${expectedCount}/8`);
        assert.equal($('validation-count').textContent, `${expectedCount}/30 correct connections`);
        assert.equal($('validation-incorrect-count').textContent, 0);
        const actual = JSON.parse(saved.get(STORAGE_KEY)).wires;
        assert.deepEqual(actual.map(wire => reversed ? [wire.destination, wire.source] : [wire.source, wire.destination]), pairs);
        assert.equal($('validation-motor-details').children.filter(row => row.children[6].textContent === 'Yes').length, expectedCount);
        assert.doesNotThrow(() => new ConnectionGraph(hardware()).restore(actual));
    });
}

test('manual motor wiring and Auto Wire Motors persist identical endpoint pairs', () => {
    const { $, pin, saved } = setup();
    $('type').children[2].click();
    for (const [motor, driver] of expectedMotorPairs) {
        const [motorId, polarity] = motor.split('.'), [driverId, output] = driver.split('.');
        pin(motorId.replace('MOTOR', 'M'), polarity === 'POS' ? '+' : '−').click();
        pin(driverId.replace('DRIVER', 'Driver '), output).click();
    }
    const manual = JSON.parse(saved.get(STORAGE_KEY));
    $('auto-wire-motors').click();
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), manual);
    assert.equal($('validation-categories').children[3].textContent, 'Motor: 8/8');
});

test('Auto Wire Motors creates eight rendered, persisted graph wires and reaches 30/30 with the other 22', () => {
    for (const drivers of ['m', 'f']) for (const motors of ['m', 'f']) {
        const settings = { drivers, motors }, initial = completeSave(settings);
        initial.wires = initial.wires.filter(wire => !hasMotor(wire));
        const { $, saved } = setup(JSON.stringify(initial));
        assert.equal($('validation-count').textContent, '22/30 correct connections');
        $('auto-wire-motors').click();
        const actual = JSON.parse(saved.get(STORAGE_KEY));
        const motorWires = actual.wires.filter(hasMotor);
        assert.deepEqual(motorWires.map(wire => [wire.source, wire.destination]), expectedMotorPairs);
        assert.deepEqual(actual.wires.filter(wire => !hasMotor(wire)), initial.wires);
        const expectedType = drivers !== motors ? 'male-female' : drivers === 'm' ? 'female-female' : 'male-male';
        assert.ok(motorWires.every(wire => wire.jumperType === expectedType));
        assert.ok(motorWires.every(wire => wire.sourceGender !== motors && wire.destinationGender !== drivers));
        assert.equal(new Set(actual.wires.map(wire => wire.id)).size, 30);
        assert.doesNotThrow(() => new ConnectionGraph(hardware(settings)).restore(actual.wires));
        assert.equal($('validation-count').textContent, '30/30 correct connections');
        assert.equal($('validation-categories').children[3].textContent, 'Motor: 8/8');
        assert.equal($('wiring-validation').dataset.state, 'complete');
        assert.equal($('validation-incorrect-count').textContent, 0);
        assert.equal($('list').children.length, 30);
        assert.equal(($('lines').innerHTML.match(/<path /g) || []).length, 60, 'Each real wire has two visible SVG strokes');
        assert.ok($('validation-motor-details').children.every(row => row.children[6].textContent === 'Yes'));
        $('undo').click();
        assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), initial, 'All eight wires are one undo action');
    }
});

test('auto-wiring replaces wrong and reversed motor wires, preserves other connections, and can repeat', () => {
    const initial = completeSave();
    const motorWires = initial.wires.filter(hasMotor);
    const sources = motorWires.map(wire => wire.source).reverse();
    motorWires.forEach((wire, i) => {
        const output = wire.destination;
        wire.source = i % 2 ? output : sources[i];
        wire.destination = i % 2 ? sources[i] : output;
    });
    const { $, saved } = setup(JSON.stringify(initial));
    $('delete-wire').click(); // Auto-wiring also exits delete mode.
    $('auto-wire-motors').click();
    const applied = JSON.parse(saved.get(STORAGE_KEY));
    assert.deepEqual(applied.wires.filter(hasMotor).map(wire => [wire.source, wire.destination]), expectedMotorPairs);
    assert.deepEqual(applied.wires.filter(wire => !hasMotor(wire)), initial.wires.filter(wire => !hasMotor(wire)));
    assert.equal($('board').dataset.deleteMode, 'false');
    assert.equal($('validation-count').textContent, '30/30 correct connections');
    $('auto-wire-motors').click();
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), applied, 'Repeated use creates no duplicates');
    $('undo').click();
    $('undo').click();
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), initial);
    $('auto-wire-motors').click();
    const restored = setup(saved.get(STORAGE_KEY));
    assert.equal(restored.$('validation-count').textContent, '30/30 correct connections');
    assert.deepEqual(JSON.parse(restored.saved.get(STORAGE_KEY)), applied);
});

test('generated wires can be deleted and manually reconnected with the automatically selected jumper', () => {
    const { $, pin, saved } = setup();
    $('auto-wire-motors').click();
    assert.equal($('count').textContent, 8);
    assert.equal(($('lines').innerHTML.match(/<path /g) || []).length, 16);
    assert.equal($('validation-count').textContent, '8/30 correct connections');
    assert.equal($('validation-categories').children[3].textContent, 'Motor: 8/8');
    $('list').children[0].children.at(-1).click();
    assert.equal($('validation-categories').children[3].textContent, 'Motor: 6/8');
    pin('Driver 1', 'AO1').click();
    pin('M1', '+').click(); // Reverse drawing direction and leave the selected jumper unchanged.
    assert.equal($('count').textContent, 8);
    assert.equal($('validation-categories').children[3].textContent, 'Motor: 8/8');
    assert.ok(JSON.parse(saved.get(STORAGE_KEY)).wires.some(wire => wire.source === 'DRIVER1.AO1' && wire.destination === 'MOTOR1.POS'));
    const generated = JSON.parse(saved.get(STORAGE_KEY)).wires.find(wire => wire.source === 'MOTOR2.POS');
    $('delete-wire').click();
    assert.ok($('lines').innerHTML.includes(`data-wire-id="${generated.id}"`));
    $('lines').onclick({ target: { dataset: { wireId: generated.id } } });
    assert.equal($('count').textContent, 7);
    $('undo').click();
    assert.equal($('validation-categories').children[3].textContent, 'Motor: 8/8');
});

test('manual alternative motor assignments update on adding, deleting, reconnecting, undo and restore', () => {
    const variants = [
        output => output.replace(/O([12])$/, (_, n) => 'O' + (3 - Number(n))),
        output => output.replace(/DRIVER([12])/, (_, n) => 'DRIVER' + (3 - Number(n))),
        output => output.replace(/DRIVER([12])/, (_, n) => 'DRIVER' + (3 - Number(n)))
            .replace(/O([12])$/, (_, n) => 'O' + (3 - Number(n)))
    ];
    const beforeReference = structuredClone(reference);
    for (const variant of variants) {
        const initial = completeSave();
        initial.wires = initial.wires.filter(wire => !hasMotor(wire));
        const { $, pin, saved } = setup(JSON.stringify(initial));
        const pairs = expectedMotorPairs.map(([motor, driver]) => [motor, variant(driver)]);
        const clickPair = ([motor, driver]) => {
            const [motorId, polarity] = motor.split('.'), [driverId, output] = driver.split('.');
            pin(driverId.replace('DRIVER', 'Driver '), output).click();
            pin(motorId.replace('MOTOR', 'M'), polarity === 'POS' ? '+' : '−').click();
        };
        $('type').children[2].click();
        assert.equal($('validation-count').textContent, '22/30 correct connections');
        const expectedCells = () => $('validation-motor-details').children.map(row =>
            [row.children[4].textContent, row.children[5].textContent]);
        const allowedChoices = expectedMotorPairs.map(([, driver]) =>
            ['DRIVER1 or DRIVER2', driver.includes('.AO') ? 'AO1 or AO2' : 'BO1 or BO2']);
        assert.deepEqual(expectedCells(), allowedChoices, 'Allowed boards and outputs are visible before wiring');
        for (let motor = 0; motor < 4; motor++) {
            clickPair(pairs[2 * motor]);
            assert.equal($('validation-count').textContent, `${22 + 2 * motor}/30 correct connections`);
            clickPair(pairs[2 * motor + 1]);
            assert.equal($('validation-count').textContent, `${24 + 2 * motor}/30 correct connections`);
        }
        assert.equal($('wiring-validation').dataset.state, 'complete');
        assert.deepEqual(expectedCells(), allowedChoices, 'Alternative valid wiring retains the allowed choices');
        assert.ok($('validation-motor-details').children.every(row => row.children[6].textContent === 'Yes'));
        $('list').children[22].children.at(-1).click();
        assert.equal($('validation-count').textContent, '28/30 correct connections');
        assert.equal($('validation-categories').children[3].textContent, 'Motor: 6/8');
        assert.deepEqual(expectedCells(), allowedChoices, 'Allowed choices remain visible for incomplete motors');
        assert.equal($('validation-missing').children.length, 2);
        assert.ok($('validation-missing').children.every(row => /M1.*unused driver channel/.test(row.textContent)));
        assert.ok($('validation-missing').children.every(row => !row.textContent.includes('@unresolved')));
        clickPair(pairs[0]);
        assert.equal($('validation-count').textContent, '30/30 correct connections');
        assert.equal($('wiring-validation').dataset.state, 'complete');
        $('undo').click();
        assert.equal($('validation-count').textContent, '28/30 correct connections');
        $('undo').click();
        assert.equal($('validation-count').textContent, '30/30 correct connections');
        const restored = setup(saved.get(STORAGE_KEY));
        assert.equal(restored.$('wiring-validation').dataset.state, 'complete');
        restored.$('clear').click();
        assert.equal(restored.$('validation-count').textContent, '0/30 correct connections');
    }
    assert.deepEqual(reference, beforeReference);
});

test('an occupied output preserves all existing wiring and undo history instead of partially auto-wiring', () => {
    const initial = completeSave();
    initial.wires = initial.wires.filter(wire => !hasMotor(wire));
    const graph = new ConnectionGraph(hardware()).restore(initial.wires);
    graph.add({ source: 'STM32.5V', destination: 'DRIVER2.BO2', jumperType: 'male-female', color: '#123456' });
    graph.add({ source: 'DRIVER1.AO2', destination: 'MOTOR1.POS', jumperType: 'female-female', color: '#abcdef' });
    initial.wires = graph.connections();
    const { $, saved } = setup(JSON.stringify(initial));
    const pathsBefore = $('lines').innerHTML;
    assert.equal($('undo').disabled, true);
    $('auto-wire-motors').click(); // The conflict occurs on the eighth connection in the draft graph.
    assert.match($('message').textContent, /Could not auto-wire motors: DRIVER2\.BO2 is occupied/);
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)), initial);
    assert.equal($('lines').innerHTML, pathsBefore);
    assert.equal($('undo').disabled, true);
});

test('auto-wiring preserves an unexpected STM32/battery wire and validation still reports its error', () => {
    const initial = completeSave();
    initial.wires = initial.wires.filter(wire => !hasMotor(wire));
    const graph = new ConnectionGraph(hardware()).restore(initial.wires);
    graph.add({ source: 'STM32.5V', destination: 'BATTERY.POS3', jumperType: 'male-male', color: '#abcdef' });
    initial.wires = graph.connections();
    const { $, saved } = setup(JSON.stringify(initial));
    $('auto-wire-motors').click();
    assert.deepEqual(JSON.parse(saved.get(STORAGE_KEY)).wires.filter(wire => !hasMotor(wire)), initial.wires);
    assert.equal($('count').textContent, 31);
    assert.equal($('validation-count').textContent, '30/30 correct connections');
    assert.equal($('validation-categories').children[3].textContent, 'Motor: 8/8');
    assert.equal($('wiring-validation').dataset.state, 'incorrect');
    assert.equal($('validation-incorrect-count').textContent, 1);
});
