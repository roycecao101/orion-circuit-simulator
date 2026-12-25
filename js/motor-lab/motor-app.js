import { createMotorControls } from './motor-controls.js';
import { advanceMotor } from './motor-physics.js';
import { createMotorRenderer } from './motor-renderer.js';
const $ = id => document.getElementById(id), mint = '#67e8f9', gold = '#ffbe73', dim = '#94a3b8', params = [['volts', 'Battery voltage', 3, 12, .5, 9, ' V'], ['duty', 'PWM duty cycle', 0, 100, 1, 65, '%'], ['freq', 'PWM frequency', 1, 20, 1, 5, ' kHz'], ['load', 'Mechanical load', 0, 100, 1, 20, '%']];
for (let [id, label, min, max, step, v, u] of params)
    $('sliders').insertAdjacentHTML('beforeend', '<label for="' + id + '">' + label + '<output id="' + id + 'out"></output></label><input type=range id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '">');
let mode = 0, tab = 0, paused = false, time = 0, states, historyData;
const { update, persist } = createMotorControls({ $, params, getState: () => ({ mode, tab, paused }), setMode: value => mode = value, setTab: value => tab = value, setPaused: value => paused = value });
function step(dt) {
    time += dt;
    states.forEach((s, i) => advanceMotor(s, { mode, side: i, volts: +$('volts').value, duty: +$('duty').value, load: +$('load').value }, dt));
    historyData.push([time, ...states.map(s => s.r), ...states.map(s => s.i)]);
    if (historyData.length > 801)
        historyData.shift();
}
function reset() {
    for (let [id, , , , , v] of params)
        $(id).value = v;
    mode = tab = time = 0;
    paused = false;
    states = [0, 1].map(() => ({ w: 0, angle: 0 }));
    historyData = [];
    update();
    for (let j = 0; j < 300; j++)
        step(.005);
}
$('reset').addEventListener("click", () => { reset(); persist(); });
reset();
try {
    const saved = JSON.parse(localStorage.getItem('orion-motor-controls-v1'));
    if (saved?.version === 1 && Number.isInteger(saved.mode) && saved.mode >= 0 && saved.mode < 6 && Number.isInteger(saved.tab) && saved.tab >= 0 && saved.tab < 3 && params.every(([id, , min, max]) => Number.isFinite(saved.values?.[id]) && saved.values[id] >= min && saved.values[id] <= max)) {
        for (const [id] of params)
            $(id).value = saved.values[id];
        mode = saved.mode;
        tab = saved.tab;
        update();
    }
}
catch { }
window.addEventListener('pagehide', persist);
const { robot, plot, spark } = createMotorRenderer({ $, getState: () => ({ states, historyData, tab, mode, time }), mint, gold, dim });
let last = 0, acc = 0;
function frame(t) {
    if (t - last < 32)
        return requestAnimationFrame(frame);
    if (!paused) {
        acc += Math.min(.1, (t - last) / 1000);
        while (acc >= .005) {
            step(.005);
            acc -= .005;
        }
    }
    last = t;
    robot();
    plot();
    spark('rpm', 1, mint);
    spark('current', 3, gold);
    let a = states[0];
    $('speed').innerHTML = Math.abs(a.r).toFixed(1) + ' <small>RPM</small>';
    $('amps').innerHTML = Math.abs(a.i).toFixed(3) + ' <small>A</small>';
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
