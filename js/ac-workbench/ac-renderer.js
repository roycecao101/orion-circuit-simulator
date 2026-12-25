import { TAU, mag, angle, deg } from './ac-complex.js';
import { fnum } from './ac-format.js';
import { colors, canvasContext, text, stroke, chartFrame } from './ac-charts.js';
const $ = id => document.getElementById(id);
import { evaluate } from './ac-solver.js';
const titles = { lowpass: 'RC low-pass filter', highpass: 'RC high-pass filter', rlc: 'Series RLC circuit' };
const NS = 'http://www.w3.org/2000/svg';
export function createACRenderer({ getState, syncControls, update }) {
    function drawCircuit() {
        const { state, result } = getState();
        const svg = $('circuit');
        svg.replaceChildren();
        const el = (tag, attr = {}, text) => {
            const e = document.createElementNS(NS, tag);
            for (const [k, v] of Object.entries(attr))
                e.setAttribute(k, v);
            if (text !== undefined)
                e.textContent = text;
            return e;
        };
        const add = (tag, attr, text) => { const e = el(tag, attr, text); svg.append(e); return e; };
        const line = (x1, y1, x2, y2, extra = {}) => add('line', { x1, y1, x2, y2, class: 'wire', ...extra }), label = (x, y, t, small = false, color) => add('text', { x, y, class: small ? 'svg-small' : 'svg-title', 'text-anchor': 'middle', ...(color ? { style: 'fill:' + color } : {}) }, t);
        const node = (x, y, t) => {
            add('circle', { cx: x, cy: y, r: 5, class: 'node' });
            if (t)
                label(x, y - 15, t, true);
        };
        const ground = (x, y) => {
            line(x, y, x, y + 12);
            for (let j = 0; j < 3; j++)
                add('line', { x1: x - 14 + j * 4, y1: y + 12 + j * 6, x2: x + 14 - j * 4, y2: y + 12 + j * 6, class: 'component' });
        };
        const component = (kind, x, y, vertical = false) => {
            const g = el('g', { transform: `translate(${x} ${y})${vertical ? ' rotate(90)' : ''}`, class: 'selectable', tabindex: state.template === 'rlc' ? '0' : '-1', role: 'button', 'aria-label': `Measure output across ${kind}` });
            svg.append(g);
            const selected = result.output === kind, cls = 'component' + (selected ? ' selected-component' : '');
            const ga = (tag, attrs) => g.append(el(tag, attrs));
            ga('rect', { x: -65, y: -28, width: 130, height: 56, fill: 'transparent', stroke: 'none' });
            ga('line', { x1: -65, y1: 0, x2: -46, y2: 0, class: 'wire' });
            ga('line', { x1: 46, y1: 0, x2: 65, y2: 0, class: 'wire' });
            if (kind === 'R')
                ga('rect', { x: -46, y: -14, width: 92, height: 28, rx: 3, class: cls });
            if (kind === 'C') {
                ga('line', { x1: -46, y1: 0, x2: -12, y2: 0, class: 'wire' });
                ga('line', { x1: 12, y1: 0, x2: 46, y2: 0, class: 'wire' });
                ga('line', { x1: -12, y1: -25, x2: -12, y2: 25, class: cls });
                ga('line', { x1: 12, y1: -25, x2: 12, y2: 25, class: cls });
            }
            if (kind === 'L') {
                let d = 'M-46 0';
                for (let k = 0; k < 4; k++) {
                    const a = -46 + k * 23;
                    d += ` C${a} -30 ${a + 23} -30 ${a + 23} 0`;
                }
                ga('path', { d, class: cls, style: 'fill:none' });
            }
            const name = kind === 'R' ? `R · ${fnum(state.resistance)} Ω` : kind === 'L' ? `L · ${fnum(state.inductance)} mH` : `C · ${fnum(state.capacitance)} µF`;
            label(vertical ? x + 120 : x, vertical ? y - 9 : y - 56, name, false, selected ? colors.output : null);
            label(vertical ? x + 120 : x, vertical ? y + 18 : y + 50, `${fnum(mag(result.volts[kind]), 5)} V RMS`, true, selected ? colors.output : null);
            if (selected) {
                const p = vertical ? { x1: x + 30, y1: y - 65, x2: x + 30, y2: y + 65 } : { x1: x - 65, y1: y + 84, x2: x + 65, y2: y + 84 };
                line(p.x1, p.y1, p.x2, p.y2, { style: 'stroke:#facc15;stroke-width:2', 'stroke-dasharray': '5 5' });
                label(vertical ? x + 37 : x - 74, vertical ? y - 60 : y + 89, '+', true, colors.output);
                label(vertical ? x + 37 : x + 74, vertical ? y + 70 : y + 89, '−', true, colors.output);
            }
            const select = () => {
                if (state.template === 'rlc') {
                    state.output = kind;
                    syncControls();
                    update();
                }
            };
            g.addEventListener('click', select);
            g.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    select();
                }
            });
        };
        line(110, 200, 110, 140);
        line(110, 290, 110, 365);
        add('circle', { cx: 110, cy: 245, r: 45, class: 'component' });
        add('path', { d: 'M82 245 Q96 210 110 245 Q124 280 138 245', class: 'wire', style: 'stroke-width:2.5' });
        label(110, 315, 'AC SOURCE');
        label(110, 339, `${fnum(result.vrms)} V RMS · ${fnum(state.frequency)} Hz`, true);
        label(110, 105, `φ = ${fnum(state.phase)}°`, true);
        if (state.template === 'rlc') {
            line(110, 140, 270, 140);
            component('R', 335, 140);
            line(400, 140, 485, 140);
            component('L', 550, 140);
            line(615, 140, 700, 140);
            component('C', 765, 140);
            line(830, 140, 900, 140);
            line(900, 140, 900, 365);
            line(900, 365, 110, 365);
            node(235, 140, 'A');
            node(440, 140, 'B');
            node(655, 140, 'C');
            node(900, 140, 'G');
            ground(900, 365);
            label(530, 302, 'Output: ' + (result.output === 'R' ? 'resistor' : result.output === 'L' ? 'inductor' : 'capacitor') + ' voltage', false, colors.output);
            label(530, 327, 'Series current is identical through R, L, and C.', true);
        }
        else {
            const low = state.template === 'lowpass';
            line(110, 140, 325, 140);
            component(low ? 'R' : 'C', 390, 140);
            line(455, 140, 720, 140);
            line(720, 140, 720, 185);
            component(low ? 'C' : 'R', 720, 250, true);
            line(720, 315, 720, 365);
            line(720, 365, 110, 365);
            node(280, 140, 'IN');
            node(720, 140, 'OUT');
            node(720, 365, 'G');
            ground(720, 365);
            label(405, 296, low ? 'Output across the capacitor' : 'Output across the resistor', false, colors.output);
            label(405, 321, low ? 'Higher frequency → smaller output' : 'Higher frequency → larger output', true);
        }
        svg.setAttribute('aria-label', `${titles[state.template]}, output measured across ${result.output}; input ${result.vrms} volts RMS at ${state.frequency} hertz`);
    }
    function drawResponse() {
        const { state, result } = getState();
        const lo = Math.log10(state.sweepMin), hi = Math.log10(state.sweepMax), freqs = Array.from({ length: 401 }, (_, j) => 10 ** (lo + (hi - lo) * j / 400));
        for (const f of [result.critical, state.frequency])
            if (f >= state.sweepMin && f <= state.sweepMax)
                freqs.push(f);
        freqs.sort((a, b) => a - b);
        const samples = freqs.map(f => ({ f, r: evaluate(state, f) })), dbs = samples.map(s => s.r.db), maxDb = Math.max(...dbs), minDb = Math.min(...dbs), topDb = Math.max(3, Math.ceil(maxDb / 10) * 10 + 3), bottomDb = Math.min(-6, Math.floor(minDb / 10) * 10 - 3);
        for (const [id, property, ymin, ymax, unit] of [['gainPlot', 'db', bottomDb, topDb, 'Gain · dB'], ['phasePlot', 'phase', state.template === 'rlc' && result.output !== 'R' ? -190 : -100, state.template === 'rlc' && result.output !== 'R' ? 190 : 100, 'Phase · °']]) {
            const p = chartFrame(id, ymin, ymax, unit), { c, X, Y } = p;
            for (let n = Math.ceil(lo); n <= Math.floor(hi); n++) {
                const f = 10 ** n, x = (n - lo) / (hi - lo);
                stroke(c, [[X(x), p.top], [X(x), p.bottom]], colors.grid, 1);
                text(c, f >= 1000 ? fnum(f / 1000, 3) + 'k' : fnum(f, 3), X(x), p.bottom + 20, colors.text, 'center');
            }
            const pts = samples.map(s => [X((Math.log10(s.f) - lo) / (hi - lo)), Y(s.r[property])]);
            stroke(c, pts, colors.input, 2);
            for (const [f, color, label] of [[result.critical, colors.output, state.template === 'rlc' ? 'f₀' : 'f꜀'], [state.frequency, colors.input, 'f']])
                if (f >= state.sweepMin && f <= state.sweepMax) {
                    const x = X((Math.log10(f) - lo) / (hi - lo));
                    stroke(c, [[x, p.top], [x, p.bottom]], color, 1, [4, 4]);
                    text(c, label, Math.max(p.left + 4, Math.min(p.end - 12, x + 5)), p.top + 14 + (label === 'f' ? 16 : 0), color);
                }
            text(c, 'Frequency · Hz (log scale)', p.left + p.pw / 2, p.h - 4, colors.text, 'center');
        }
    }
    function drawPhasors() {
        const { result } = getState();
        const { c, w, h } = canvasContext('phasors'), cx = w / 2, cy = h / 2, radius = Math.min(w * .34, h * .36), vmax = Math.max(result.vrms, mag(result.vout), 1e-12);
        stroke(c, [[cx - radius - 20, cy], [cx + radius + 20, cy]], colors.grid, 1);
        stroke(c, [[cx, cy - radius - 20], [cx, cy + radius + 20]], colors.grid, 1);
        c.strokeStyle = colors.grid;
        c.lineWidth = 1;
        for (const scale of [.5, 1]) {
            c.beginPath();
            c.arc(cx, cy, radius * scale, 0, TAU);
            c.stroke();
        }
        text(c, 'Re', cx + radius + 23, cy + 4);
        text(c, '+j', cx + 7, cy - radius - 15);
        for (const [z, color, scale, label] of [[result.vin, colors.input, vmax, 'Vin'], [result.vout, colors.output, vmax, 'Vout'], [result.i, colors.current, mag(result.i) || 1, 'I']]) {
            if (mag(z) === 0)
                continue;
            const a = angle(z), length = mag(z) / scale * radius, x = cx + Math.cos(a) * length, y = cy - Math.sin(a) * length;
            stroke(c, [[cx, cy], [x, y]], color, 2.5);
            const d = 7;
            stroke(c, [[x - d * Math.cos(a - .45), y + d * Math.sin(a - .45)], [x, y], [x - d * Math.cos(a + .45), y + d * Math.sin(a + .45)]], color, 2);
            text(c, label, x + 8, y + (label === 'I' ? 17 : -8), color);
        }
        if (result.vrms === 0)
            text(c, 'Source off / zero amplitude', cx, cy + 30, colors.text, 'center');
    }
    return { drawCircuit, drawResponse, drawPhasors };
}
export { titles };
