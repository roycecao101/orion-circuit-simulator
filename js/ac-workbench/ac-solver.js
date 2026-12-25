import { TAU, div, polar, mul, mag, deg, angle } from './ac-complex.js';
// Series impedance and RMS phasors; complex power uses the original sign convention.
export function evaluate(s, frequency = s.frequency) {
    const w = TAU * frequency, R = s.resistance, L = s.inductance * 1e-3, C = s.capacitance * 1e-6;
    const zr = { re: R, im: 0 }, zl = { re: 0, im: w * L }, zc = { re: 0, im: -1 / (w * C) }, z = { re: R, im: zc.im + (s.template === 'rlc' ? zl.im : 0) };
    const output = s.template === 'lowpass' ? 'C' : s.template === 'highpass' ? 'R' : s.output;
    const zo = output === 'R' ? zr : output === 'L' ? zl : zc, h = div(zo, z);
    const vrms = s.enabled ? s.amplitude / (s.amplitudeMode === 'peak' ? Math.SQRT2 : 1) : 0, vin = polar(vrms, s.phase * Math.PI / 180), i = div(vin, z), vout = mul(vin, h), irms = mag(i);
    const P = irms * irms * R, Q = irms * irms * z.im, S = vrms * irms, pf = S > 0 ? R / mag(z) : null;
    const critical = s.template === 'rlc' ? 1 / (TAU * Math.sqrt(L * C)) : 1 / (TAU * R * C);
    const tol = 1e-9 * Math.max(1, R, Math.abs(zc.im), s.template === 'rlc' ? Math.abs(zl.im) : 0);
    const nature = Math.abs(z.im) <= tol ? 'Resistive · unity power factor' : z.im > 0 ? 'Inductive · current lags' : 'Capacitive · current leads';
    return { w, R, L, C, z, zr, zl, zc, h, output, vin, vout, i, vrms, irms, P, Q, S, pf, critical, nature, gain: mag(h), db: 20 * Math.log10(mag(h)), phase: deg(angle(h)), volts: { R: mul(i, zr), L: mul(i, zl), C: mul(i, zc) } };
}
