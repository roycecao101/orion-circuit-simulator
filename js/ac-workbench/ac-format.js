const fnum = (x, d = 4) => !Number.isFinite(x) ? '—' : x === 0 ? '0' : Math.abs(x) < .001 || Math.abs(x) >= 1e6 ? x.toExponential(3) : Number(x.toPrecision(d)).toString();
const phasor = (z, unit) => mag(z) === 0 ? '0 ' + unit + ' ∠ —' : fnum(mag(z), 6) + ' ' + unit + ' ∠ ' + fnum(deg(angle(z)), 5) + '°';
export { fnum, phasor };
import { mag, deg, angle } from './ac-complex.js';
