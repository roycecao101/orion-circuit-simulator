export const names = { R: 'Resistor', V: 'DC voltage', I: 'DC current', S: 'Switch', G: 'Ground', J: 'Junction' }, units = { R: 'Ω', V: 'V', I: 'A' };
const symbols = { R: 'M-50 0H-30L-25 -10 -15 10 -5 -10 5 10 15 -10 25 10 30 0H50', V: 'M-50 0H-22M22 0H50M-22 0a22 22 0 1 0 44 0a22 22 0 1 0 -44 0M-15 0h10M-10 -5v10M10 -5v10', I: 'M-50 0H-22M22 0H50M-22 0a22 22 0 1 0 44 0a22 22 0 1 0 -44 0M-13 0H13L5 -7M13 0L5 7', S: 'M-50 0H-20L18 -19M20 0H50', G: 'M0 0V19M-18 19H18M-12 26H12M-5 33H5', J: 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0' };
export function pins(a) { return 'GJ'.includes(a.t) ? [a.id + 'a'] : [a.id + 'a', a.id + 'b']; }
export function example(n) {
    let parts = [], wires = [], put = (id, x, y, r = 0, v = 1000) => parts.push({ id, t: id[0], x, y, r, v }), link = (...ks) => ks.slice(1).forEach((k, i) => wires.push([ks[i], k]));
    if (!n)
        return { parts, wires };
    put('V1', -220, 0, 90, 12);
    put('G1', -220, 150);
    link('V1b', 'G1a');
    if (n === 3) {
        for (let i = 0; i < 4; i++)
            put('R' + (i + 1), i < 2 ? -80 : 180, i % 2 ? 90 : -90, 90);
        put('R5', 50, 0);
        put('J1', -80, 0);
        put('J2', 180, 0);
        link('V1a', 'R1a', 'R3a');
        link('G1a', 'R2b', 'R4b');
        link('R1b', 'J1a', 'R2a');
        link('R3b', 'J2a', 'R4a');
        link('R5a', 'J1a');
        link('R5b', 'J2a');
    }
    else {
        put(n === 4 ? 'S1' : 'R1', -40, -150, 0, n === 4 ? 1 : 1000);
        put('R2', 190, 0, 90, 2000);
        link('V1a', n === 4 ? 'S1a' : 'R1a');
        link(n === 4 ? 'S1b' : 'R1b', 'R2a');
        link('R2b', 'G1a');
        if (n === 2) {
            put('R3', 40, 0, 90, 2000);
            put('J1', 40, -150);
            put('J2', 40, 150);
            wires.splice(-2);
            link('R1b', 'J1a', 'R2a');
            link('R3a', 'J1a');
            link('R3b', 'J2a');
            link('R2b', 'J2a', 'G1a');
        }
    }
    return { parts, wires };
}
export { symbols };
