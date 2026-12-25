import { TAU, mag, angle, deg } from './ac-complex.js';
import { fnum } from './ac-format.js';
import { colors, canvasContext, text, stroke, chartFrame } from './ac-charts.js';
const $ = id => document.getElementById(id);
export function drawScope({ state, result, displayCycles }) {
    const r = result, showIn = $('traceIn').checked, showOut = $('traceOut').checked, showI = $('traceI').checked;
    const vscale = Math.max(showIn ? r.vrms * Math.SQRT2 : 0, showOut ? mag(r.vout) * Math.SQRT2 : 0, .001) * 1.16, iscale = Math.max(r.irms * Math.SQRT2, 1e-9) * 1.16;
    const p = chartFrame('scope', -vscale, vscale, 'Voltage · V', showI), { c, X, Y } = p, cycles = Number($('cycles').value), start = displayCycles / state.frequency;
    for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        stroke(c, [[X(t), p.top], [X(t), p.bottom]], colors.grid, 1);
        text(c, fnum((start + t * cycles / state.frequency) * 1000, 4), X(t), p.bottom + 20, colors.text, 'center');
    }
    if (showI) {
        text(c, 'Current · A', p.end + 4, 15, colors.current);
        for (let j = 0; j <= 4; j++)
            text(c, Number((-iscale + iscale * 2 * j / 4).toPrecision(3)).toString(), p.end + 8, Y(-vscale + vscale * 2 * j / 4) + 4, colors.current);
    }
    const traces = [...(showIn ? [{ z: r.vin, color: colors.input, scale: vscale }] : []), ...(showOut ? [{ z: r.vout, color: colors.output, scale: vscale }] : []), ...(showI ? [{ z: r.i, color: colors.current, scale: iscale }] : [])];
    c.save();
    c.beginPath();
    c.rect(p.left, p.top, p.pw, p.ph);
    c.clip();
    for (const t of traces) {
        const pts = [];
        for (let k = 0; k <= 500; k++) {
            const x = k / 500, theta = TAU * (displayCycles + x * cycles), value = Math.SQRT2 * (t.z.re * Math.cos(theta) - t.z.im * Math.sin(theta));
            pts.push([X(x), Y(value / t.scale * vscale)]);
        }
        stroke(c, pts, t.color, 2);
    }
    c.restore();
    text(c, 'Time · ms', p.left + p.pw / 2, p.h - 4, colors.text, 'center');
    $('timeReadout').textContent = `Period: ${fnum(1000 / state.frequency, 5)} ms`;
    $('scopeReadout').textContent = `Output peak: ${fnum(Math.SQRT2 * mag(r.vout), 5)} V`;
    $('scope').setAttribute('aria-label', `Oscilloscope: input ${fnum(r.vrms)} V RMS; output ${fnum(mag(r.vout))} V RMS, relative phase ${fnum(r.phase)} degrees; current ${fnum(r.irms)} A RMS.`);
}
