const angle = z => Math.atan2(z.im, z.re), mag = z => Math.hypot(z.re, z.im), deg = x => x * 180 / Math.PI;
const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; };
const mul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const polar = (m, p) => ({ re: m * Math.cos(p), im: m * Math.sin(p) });
export { angle, mag, deg, div, mul, polar };
export const TAU = 2 * Math.PI;
