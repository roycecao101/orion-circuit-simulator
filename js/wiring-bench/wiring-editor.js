import { hardware } from './hardware-definitions.js';
import { createWireRenderer } from './wiring-renderer.js';
import { STORAGE_KEY, fromEditor, toEditor, loadWiring, parseWiring } from './wiring-storage.js';
import { FOUR_WHEEL_MICROMOUSE_V1 } from './wiring-configurations.js';
import { createWiringValidationPanel } from './wiring-validation-panel.js';
import { autoWireMotors } from './wiring-motor-autowire.js';
export function initializeWiring() {
    const definitions = hardware();
    const labels = (id, start, end) => definitions.find(component => component.id === id).terminals.slice(start, end).map(terminal => terminal.label);
    const $ = id => document.getElementById(id), pins = new Map(), colors = ['#59ecc4', '#ffbe73', '#66afff', '#fc6f7d', '#c6a1ff', '#e9f0ff', '#8793a9'], types = ['Male–male', 'Male–female', 'Female–female'];
    let state = { drivers: 'm', motors: 'm', w: [] }, hist = [], first = null, type = 1, color = colors[0], hover = null, deleting = false;
    let loadError = '';
    try {
        state = loadWiring(localStorage);
    }
    catch (e) {
        loadError = 'Saved wiring could not be restored: ' + e.message;
    }
    function say(m) { $('message').textContent = m; }
    function remember() {
        loadError = '';
        hist.push(JSON.stringify(state));
        if (hist.length > 100)
            hist.shift();
    }
    function options(id, arr, call) {
        arr.forEach((v, i) => {
            let b = document.createElement('button');
            if (id === 'colors') {
                b.className = 'swatch';
                b.style.background = v;
                b.title = ['Mint', 'Orange', 'Blue', 'Red', 'Purple', 'White', 'Gray'][i];
                b.setAttribute('aria-label', b.title);
            }
            else
                b.textContent = v;
            b.addEventListener("click", () => { call(i); deleting = false; reset(); });
            $(id).append(b);
        });
    }
    options('type', types, i => type = i);
    options('colors', colors, i => color = colors[i]);
    function unit(id, title, x, y, w, h, cls) { let a = document.createElement('article'); a.className = cls; a.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px'; a.innerHTML = '<h3>' + title + '</h3>'; a.dataset.name = id; $('board').append(a); return a; }
    function column(a, names, side, start, step, kind) { names.forEach((label, i) => { let b = document.createElement('button'), k = a.dataset.name + ' · ' + label; b.textContent = label; b.style.top = start + i * step + 'px'; b.className = 'pin ' + side; b.addEventListener("click", () => pick(k)); b.addEventListener("mouseenter", () => { hover = k; draw(); }); b.addEventListener("mouseleave", () => { hover = null; draw(); }); a.append(b); pins.set(k, { b, kind, side }); }); }
    function chip(a, name) { let el = document.createElement('div'); el.className = 'chip'; el.textContent = name; a.append(el); }
    let m = unit('MCU', 'NUCLEO-F446RE', 430, 16, 300, 498, 'mcu');
    chip(m, 'STM32');
    column(m, labels('STM32', 0, 5), 'left', 47, 28, 'f');
    column(m, labels('STM32', 5, 11), 'left', 282, 32, 'f');
    column(m, labels('STM32', 11), 'right', 39, 28, 'f');
    for (let i = 0; i < 2; i++) {
        let a = unit('Driver ' + (i + 1), 'TB6612FNG · ' + (i + 1), i ? 813 : 145, 74, 202, 310, 'driver');
        chip(a, 'D' + (i + 1));
        column(a, labels('DRIVER1', 0, 8), i ? 'left' : 'right', 44, 32, 'drivers');
        column(a, labels('DRIVER1', 8), i ? 'right' : 'left', 44, 32, 'drivers');
        for (let j = 0; j < 2; j++) {
            let n = 1 + i * 2 + j, a = unit('M' + n, 'M' + n + ' · ' + ((j ? 'Rear ' : 'Front ') + (i ? 'right' : 'left')), i ? 1040 : 12, 40 + j * 240, 108, 189, 'wheel');
            a.insertAdjacentHTML('beforeend', '<div class=tire></div>');
            column(a, labels('MOTOR1', 0), i ? 'left' : 'right', 126, 29, 'motors');
        }
    }
    let battery = unit('Battery', '9 V adapter', 145, 399, 202, 164, 'battery');
    column(battery, labels('BATTERY', 0, 4), 'left', 37, 30, 'f');
    column(battery, labels('BATTERY', 4), 'right', 37, 30, 'f');
    for (let w of state.w)
        for (let end of ['a', 'b'])
            if (['Battery · +', 'Battery · −'].includes(w[end]))
                w[end] += ' 1';
    const { draw } = createWireRenderer({ $, pins, req, getState: () => state, getSelection: () => ({ first, hover, color, deleting }) });
    const validation = createWiringValidationPanel({ $, configuration: FOUR_WHEEL_MICROMOUSE_V1, getWires: () => fromEditor(state).wires });
    function req(k) { let t = pins.get(k).kind; return (state[t] || t) === 'm' ? 'F' : 'M'; }
    function match(a, b) { return (req(a) === 'F' ? 1 : 0) + (req(b) === 'F' ? 1 : 0); }
    function deleteWire(id) {
        const index = state.w.findIndex(w => w.id === id);
        if (index < 0)
            return;
        const wire = state.w[index];
        remember();
        state.w.splice(index, 1);
        reset('Deleted ' + wire.a + ' to ' + wire.b + '. Undo restores it.' +
            (deleting && state.w.length ? ' Click another wire or connected terminal to delete it, or an empty terminal to start wiring.' : ''));
    }
    function pick(k) {
        if (deleting) {
            const wire = state.w.find(w => w.a === k || w.b === k);
            if (wire) {
                deleteWire(wire.id);
                return;
            }
            // An unused terminal is a new connection, even after deleting a wire.
            deleting = false;
            reset();
        }
        if (state.w.some(w => w.a === k || w.b === k)) {
            say(k + ' is occupied. Use Delete wire, or delete its entry in Connections to rewire.');
            return;
        }
        if (first === k)
            return say('Choose a different terminal, or Cancel to stop wiring.');
        if (!first) {
            if (type !== 1 && (type === 0 ? 'M' : 'F') !== req(k))
                return say(k + ' requires a ' + (req(k) === 'M' ? 'male' : 'female') + ' end. Change jumper type.');
            first = k;
            say(k + ' selected. Choose the other terminal.');
            return draw();
        }
        let t = match(first, k);
        if (type !== t)
            return say('These terminals need ' + types[t].toLowerCase() + '. Change jumper type and select both ends again.');
        try {
            fromEditor({ ...state, w: [...state.w, { a: first, b: k, color }] });
        }
        catch (e) {
            return say(e.message);
        }
        remember();
        state.w.push({ a: first, b: k, color });
        reset('Connected ' + first + ' to ' + k + '.');
    }
    function reset(msg) {
        const wiring = fromEditor(state);
        state = toEditor(wiring);
        first = null;
        hover = null;
        if (!state.w.length)
            deleting = false;
        $('delete-wire').disabled = !state.w.length;
        $('delete-wire').classList.toggle('on', deleting);
        $('delete-wire').setAttribute('aria-pressed', String(deleting));
        $('board').dataset.deleteMode = String(deleting);
        for (let id of ['drivers', 'motors'])
            $(id).value = state[id];
        for (let id of ['type', 'colors'])
            [...$(id).children].forEach((b, i) => b.classList.toggle('on', id === 'type' ? i === type : colors[i] === color));
        $('undo').disabled = !hist.length;
        $('clear').disabled = !state.w.length;
        $('count').textContent = state.w.length;
        $('list').replaceChildren();
        state.w.forEach(w => { let el = document.createElement('div'); el.className = 'entry row'; let dot = document.createElement('i'); dot.style.background = w.color; el.append(dot, w.a + '  —  ' + w.b); let sp = document.createElement('span'); sp.textContent = types[match(w.a, w.b)]; el.append(sp); let b = document.createElement('button'); b.className = 'push delete-wire'; b.textContent = 'Delete wire'; b.setAttribute('aria-label', 'Delete wire from ' + w.a + ' to ' + w.b); b.addEventListener("click", () => deleteWire(w.id)); el.append(b); $('list').append(el); });
        say(msg || (deleting ? 'Delete mode: click a wire or connected terminal to delete it. Click an empty terminal to start wiring. Cancel or Escape exits delete mode.' :
            'Select two terminals. Try A0 PA0 and Driver 1 AIN1 with a male–female jumper.'));
        draw();
        validation.update(wiring.wires);
        try {
            if (!loadError)
                localStorage.setItem(STORAGE_KEY, JSON.stringify(fromEditor(state)));
        }
        catch { }
    }
    for (let id of ['drivers', 'motors'])
        $(id).addEventListener("change", () => { remember(); state[id] = $(id).value; state.w = state.w.filter(w => ![w.a, w.b].some(k => pins.get(k).kind === id)); reset(); });
    $('auto-wire-motors').addEventListener('click', () => {
        let next;
        try {
            next = toEditor(autoWireMotors(fromEditor(state), color));
        }
        catch (error) {
            say('Could not auto-wire motors: ' + error.message);
            return;
        }
        remember();
        state = next;
        deleting = false;
        const motorWire = state.w.find(wire => [wire.a, wire.b].some(endpoint => pins.get(endpoint).kind === 'motors'));
        type = match(motorWire.a, motorWire.b);
        reset('Motor connections applied. Undo restores the previous wiring.');
    });
    $('delete-wire').addEventListener('click', () => { deleting = !deleting; reset(); });
    $('lines').addEventListener('click', e => {
        if (deleting && e.target.dataset.wireId)
            deleteWire(e.target.dataset.wireId);
    });
    function cancelEditing() { deleting = false; reset(); }
    $('cancel').addEventListener("click", cancelEditing);
    $('clear').addEventListener("click", () => { remember(); state.w = []; reset(); });
    $('undo').addEventListener("click", () => {
        if (!hist.length)
            return;
        state = JSON.parse(hist.pop());
        reset();
    });
    $('save').addEventListener("click", () => { let a = document.createElement('a'); a.download = 'orion-large-car.json'; a.href = URL.createObjectURL(new Blob([JSON.stringify(fromEditor(state), null, 2)], { type: 'application/json' })); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
    $('import').addEventListener("click", () => $('file').click());
    $('file').addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f)
            return;
        try {
            if (f.size > 1000000)
                throw Error('Maximum file size is 1 MB.');
            const next = toEditor(parseWiring(await f.text()));
            remember();
            state = next;
            reset('Wiring imported.');
        }
        catch (error) {
            say('Could not import: ' + error.message);
        }
        e.target.value = '';
    });
    window.addEventListener("resize", draw);
    window.addEventListener("keydown", e => {
        if (e.key === 'Escape')
            cancelEditing();
    });
    reset(loadError || undefined);
    $('scroll').scrollLeft = ($('scroll').scrollWidth - $('scroll').clientWidth) / 2;
}
