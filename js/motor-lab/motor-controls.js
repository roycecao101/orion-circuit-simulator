import { directions } from './motor-physics.js';
export function createMotorControls({ $, params, getState, setMode, setTab, setPaused }) {
    const modes = ['Forward', 'Reverse', 'Pivot left', 'Pivot right', 'Coast', 'Brake'], tabs = ['PWM', 'Speed', 'Current'];
    function buttons(id, arr, fn) { arr.forEach((n, i) => { let b = document.createElement('button'); b.textContent = n; b.addEventListener("click", () => { fn(i); update(); }); $(id).append(b); }); }
    buttons('modes', modes.slice(0, 5), i => setMode(i));
    $('modes').lastChild.style.gridColumn = '1/-1';
    buttons('tabs', tabs, i => setTab(i));
    $('brake').addEventListener("click", () => { setMode(5); update(); });
    $('pause').addEventListener("click", () => { setPaused(!getState().paused); update(); });
    function update() {
        const { mode, tab, paused } = getState();
        for (let [id, , , , , , unit] of params)
            $(id + 'out').textContent = $(id).value + unit;
        for (let [name, index] of [['modes', mode], ['tabs', tab]])
            [...$(name).children].forEach((b, i) => b.classList.toggle('on', index === i));
        $('brake').classList.toggle('on', mode === 5);
        $('motion').textContent = modes[mode];
        $('pause').textContent = paused ? '▶  Resume' : 'Ⅱ  Pause';
        $('live').textContent = paused ? 'Ⅱ PAUSED' : '● RUNNING';
        let bits = d => d === 1 ? '1  0' : d === -1 ? '0  1' : mode === 5 ? '1  1' : '0  0';
        $('pins').innerHTML = [['STBY 1 / 2', 'HIGH'], ['Left IN1 / IN2', bits(directions[mode][0])], ['Right IN1 / IN2', bits(directions[mode][1])], ['PWM A / B', (mode === 4 ? 100 : mode === 5 ? 0 : $('duty').value) + '%']].map(([l, v]) => '<div class=read>' + l + '<b>' + v + '</b></div>').join('');
    }
    function persist() {
        const { mode, tab } = getState();
        try {
            localStorage.setItem('orion-motor-controls-v1', JSON.stringify({ version: 1, mode, tab, values: Object.fromEntries(params.map(([id]) => [id, +$(id).value])) }));
        }
        catch { }
    }
    params.forEach(([id]) => $(id).addEventListener("input", () => { update(); persist(); }));
    return { update, persist };
}
