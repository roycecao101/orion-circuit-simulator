import { evaluate } from './ac-solver.js';
import { DEFAULT, validate } from './ac-storage.js';
import { mag, angle, deg } from './ac-complex.js';
import { fnum, phasor } from './ac-format.js';
import { createACRenderer, titles } from './ac-renderer.js';
import { drawScope as renderScope } from './ac-oscilloscope.js';
const $ = id => document.getElementById(id);
let state = { ...DEFAULT }, result, displayPaused = matchMedia('(prefers-reduced-motion: reduce)').matches, displayCycles = 0, lastFrame = 0;
const getState = () => ({ state, result, displayCycles });
const drawScope = () => renderScope(getState());
const { drawCircuit, drawResponse, drawPhasors } = createACRenderer({ getState, syncControls, update });
function notice(text) { $('notice').textContent = text; }
function syncControls() {
    for (const key of ['amplitude', 'amplitudeMode', 'frequency', 'phase', 'resistance', 'inductance', 'capacitance', 'sweepMin', 'sweepMax'])
        $(key).value = state[key];
    $('amplitude').max = state.amplitudeMode === 'peak' ? 1000 * Math.SQRT2 : 1000;
    $('frequencySlider').value = Math.log10(state.frequency);
    $('phaseSlider').value = Math.max(-180, Math.min(180, state.phase));
    $('inductorField').hidden = state.template !== 'rlc';
    $('output').innerHTML = state.template === 'rlc' ? '<option value="R">Resistor R</option><option value="L">Inductor L</option><option value="C">Capacitor C</option>' : state.template === 'lowpass' ? '<option value="C">Capacitor C</option>' : '<option value="R">Resistor R</option>';
    $('output').value = state.template === 'rlc' ? state.output : state.template === 'lowpass' ? 'C' : 'R';
    $('outputHelp').textContent = state.template === 'rlc' ? 'Click a component in the diagram or use this selector.' : 'This filter’s output is fixed by its topology.';
    for (const b of document.querySelectorAll('[data-template]'))
        b.setAttribute('aria-pressed', b.dataset.template === state.template);
    $('sourceOn').textContent = state.enabled ? 'AC source ON' : 'AC source OFF';
    $('sourceOn').className = (state.enabled ? 'primary' : 'off') + ' source-button';
    $('sourceOn').setAttribute('aria-pressed', state.enabled);
    $('scopePause').textContent = displayPaused ? 'Resume display' : 'Pause display';
    $('scopePause').setAttribute('aria-pressed', displayPaused);
}
function metric(label, value) { return `<div class="metric"><small>${label}</small><b>${value}</b></div>`; }
function update() {
    result = evaluate(state);
    const r = result;
    $('circuitTitle').textContent = titles[state.template];
    $('circuitBadge').textContent = state.enabled ? 'SINUSOIDAL STEADY STATE' : 'SOURCE OFF';
    $('frequencyLabel').textContent = fnum(state.frequency) + ' Hz';
    $('critical').textContent = state.template === 'rlc' ? 'Go to resonance' : 'Go to cutoff';
    $('metrics').innerHTML = [['Source amplitude', fnum(r.vrms) + ' V RMS'], ['Output amplitude', fnum(mag(r.vout), 6) + ' V RMS'], ['Source current', fnum(r.irms, 6) + ' A RMS'], ['Output / input gain', fnum(r.gain, 6) + ' V/V'], ['Voltage gain', fnum(r.db, 6) + ' dB'], ['Relative output phase', fnum(r.phase, 6) + '°'], ['Input impedance', fnum(mag(r.z), 6) + ' Ω'], [state.template === 'rlc' ? 'Resonance f₀' : 'Cutoff f꜀', fnum(r.critical, 6) + ' Hz']].map(([l, v]) => metric(l, v)).join('');
    $('power').innerHTML = [['Real power P', fnum(r.P, 6) + ' W'], ['Reactive power Q', fnum(r.Q, 6) + ' VAR'], ['Apparent power |S|', fnum(r.S, 6) + ' VA'], ['Power factor', r.pf === null ? '— (no power)' : fnum(r.pf, 6)]].map(([l, v]) => metric(l, v)).join('');
    $('powerClass').textContent = r.S === 0 ? 'No applied power · PF undefined' : r.nature;
    $('worked').replaceChildren();
    const lines = [`ω = 2π × ${fnum(state.frequency, 6)} = ${fnum(r.w, 7)} rad/s`, `Z_R = ${fnum(r.R)} Ω; Z_C = −j${fnum(-r.zc.im, 7)} Ω`, ...(state.template === 'rlc' ? [`Z_L = j${fnum(r.zl.im, 7)} Ω`] : []), `Z_total = ${fnum(r.z.re, 7)} ${r.z.im < 0 ? '−' : '+'} j${fnum(Math.abs(r.z.im), 7)} Ω = ${fnum(mag(r.z), 7)} ∠ ${fnum(deg(angle(r.z)), 6)}° Ω`, `I = V_in / Z_total = ${phasor(r.i, 'A RMS')}`, `H = Z_${r.output} / Z_total = ${fnum(r.gain, 7)} ∠ ${fnum(r.phase, 6)}°`, `V_out = V_in × H = ${phasor(r.vout, 'V RMS')}`, `P = (${fnum(r.irms, 7)})² × ${fnum(r.R)} = ${fnum(r.P, 7)} W`, `Q = I² Im(Z) = ${fnum(r.Q, 7)} VAR; |S| = ${fnum(r.S, 7)} VA`];
    for (const line of lines) {
        const p = document.createElement('div');
        p.textContent = line;
        $('worked').append(p);
    }
    $('phasorValues').textContent = `V_in: ${phasor(r.vin, 'V RMS')}\nV_out: ${phasor(r.vout, 'V RMS')}\nI: ${phasor(r.i, 'A RMS')}`;
    $('phasorValues').style.whiteSpace = 'pre-line';
    $('experimentHint').textContent = state.template === 'lowpass' ? 'At low frequencies, the capacitor’s impedance is large and the output follows the source. Increase frequency: the output shrinks and lags. Use “Go to cutoff” to find the −3 dB, −45° point.' : state.template === 'highpass' ? 'At low frequencies, the capacitor limits current, so the resistor’s output is small. Increase frequency: gain approaches 1 and the output phase approaches 0°. At cutoff, phase is +45°.' : 'At resonance, inductive and capacitive reactances cancel and source current is largest. Measure across R to see a band-pass response; choose L or C to explore voltage magnification. Reduce R to sharpen resonance.';
    drawCircuit();
    drawScope();
    drawResponse();
    drawPhasors();
}
function numericChange(key) {
    const input = $(key);
    if (!input.value || !input.checkValidity()) {
        input.value = state[key];
        notice('Enter a valid ' + key + ' within the displayed limits.');
        return;
    }
    const value = Number(input.value);
    if ((key === 'sweepMin' && value >= state.sweepMax) || (key === 'sweepMax' && value <= state.sweepMin)) {
        input.value = state[key];
        notice('Sweep start must be lower than sweep end.');
        return;
    }
    state[key] = value;
    notice('');
    syncControls();
    update();
}
for (const key of ['amplitude', 'frequency', 'phase', 'resistance', 'inductance', 'capacitance', 'sweepMin', 'sweepMax'])
    $(key).addEventListener('change', () => numericChange(key));
for (const b of document.querySelectorAll('[data-template]'))
    b.addEventListener('click', () => {
        const tpl = b.dataset.template;
        if (tpl === state.template)
            return;
        state.template = tpl;
        state.resistance = tpl === 'rlc' ? 100 : 1000;
        state.inductance = 10;
        state.capacitance = 1;
        state.output = tpl === 'lowpass' ? 'C' : 'R';
        displayCycles = 0;
        syncControls();
        update();
        notice('Loaded ' + titles[tpl] + '. Component values reset to this template’s defaults.');
    });
$('amplitudeMode').addEventListener('change', () => {
    const old = state.amplitudeMode, next = $('amplitudeMode').value;
    if (next !== old)
        state.amplitude *= next === 'peak' ? Math.SQRT2 : 1 / Math.SQRT2;
    state.amplitudeMode = next;
    syncControls();
    update();
    notice('Amplitude converted; the physical signal is unchanged.');
});
$('frequencySlider').addEventListener('input', () => { state.frequency = 10 ** Number($('frequencySlider').value); syncControls(); update(); });
$('phaseSlider').addEventListener('input', () => { state.phase = Number($('phaseSlider').value); syncControls(); update(); });
$('output').addEventListener('change', () => { state.output = $('output').value; update(); });
$('critical').addEventListener('click', () => {
    const f = result.critical;
    if (f < .01 || f > 1e7) {
        notice('The characteristic frequency is outside the supported 0.01 Hz–10 MHz source range.');
        return;
    }
    state.frequency = f;
    syncControls();
    update();
});
$('sourceOn').addEventListener('click', () => { state.enabled = !state.enabled; syncControls(); update(); });
$('scopePause').addEventListener('click', () => { displayPaused = !displayPaused; lastFrame = 0; syncControls(); drawScope(); });
for (const id of ['traceIn', 'traceOut', 'traceI', 'cycles'])
    $(id).addEventListener('change', drawScope);
$('reset').addEventListener('click', () => { state = { ...DEFAULT }; displayCycles = 0; syncControls(); update(); notice('Default RC low-pass experiment restored.'); });
$('export').addEventListener('click', () => { const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = 'orion-ac-setup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notice('AC setup exported.'); });
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    if (!file)
        return;
    try {
        if (file.size > 50000)
            throw Error('Setup file is too large.');
        const next = validate(JSON.parse(await file.text()));
        state = next;
        displayCycles = 0;
        syncControls();
        update();
        notice('AC setup imported.');
    }
    catch (e) {
        notice('Could not import: ' + e.message);
    }
    finally {
        $('file').value = '';
    }
});
let resizeFrame = 0;
const observer = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
        if (result) {
            drawScope();
            drawResponse();
            drawPhasors();
        }
    });
});
for (const node of document.querySelectorAll('.chart'))
    observer.observe(node);
function animate(time) {
    if (lastFrame && !displayPaused) {
        displayCycles = (displayCycles + Math.min((time - lastFrame) / 1000, .1) * .25) % 10;
        drawScope();
    }
    lastFrame = time;
    requestAnimationFrame(animate);
}
syncControls();
update();
requestAnimationFrame(animate);
