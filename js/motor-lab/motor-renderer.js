import { createMotorOscilloscope } from './motor-oscilloscope.js';
export function createMotorRenderer({ $, getState, mint, gold, dim }) {
    function canvas(id) {
        let c = $(id), w = c.clientWidth, h = c.clientHeight, d = devicePixelRatio || 1;
        if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
            c.width = w * d;
            c.height = h * d;
        }
        let g = c.getContext('2d');
        g.setTransform(d, 0, 0, d, 0, 0);
        g.clearRect(0, 0, w, h);
        return [g, w, h];
    }
    function robot() {
        const { states } = getState();
        let [g, w, h] = canvas('robot'), s = Math.min(w / 550, h / 410);
        g.translate(w / 2, h / 2);
        g.scale(s, s);
        function box(x, y, a, b, r, fill, stroke) {
            g.beginPath();
            g.roundRect(x, y, a, b, r);
            g.fillStyle = fill;
            g.fill();
            if (stroke) {
                g.strokeStyle = stroke;
                g.stroke();
            }
        }
        function line(p, col, t = 1) {
            g.beginPath();
            for (let [x, y] of p)
                g.lineTo(x, y);
            g.strokeStyle = col;
            g.lineWidth = t;
            g.stroke();
            g.lineWidth = 1;
        }
        function txt(t, x, y, col = '#dceaff', size = 13) { g.fillStyle = col; g.textAlign = 'center'; g.font = '600 ' + size + 'px monospace'; g.fillText(t, x, y); }
        function bolt(x, y) { box(x - 5, y - 5, 10, 10, 5, '#92a7ba', '#172336'); line([[x - 3, y + 2], [x + 3, y - 2]], '#344459', 2); }
        line([[-12, -173], [0, -185], [12, -173]], mint, 3);
        line([[-8, -166], [0, -174], [8, -166]], '#308c80', 2);
        box(-115, -145, 230, 298, 29, '#060b12', '#435167');
        box(-115, -151, 230, 296, 28, '#233242', '#8294a9');
        box(-107, -143, 214, 280, 22, '#172332', '#35475b');
        for (let k = -90; k <= 90; k += 15)
            line([[k, -125], [k, 120]], '#203245');
        for (let i = 0; i < 2; i++) {
            let side = i ? 1 : -1, col = i ? gold : mint, x = side * 137, r = states[i].r;
            for (let j = 0; j < 2; j++) {
                let y = j ? 91 : -91;
                box(x - 22, y - 47, 44, 94, 10, '#080d14', '#647185');
                g.save();
                g.beginPath();
                g.roundRect(x - 20, y - 44, 40, 88, 8);
                g.clip();
                for (let m = -6; m < 6; m++) {
                    let yy = y + m * 10 - (states[i].angle % 10);
                    line([[x - 20, yy], [x, yy + 5], [x + 20, yy]], '#354256', 6);
                    line([[x - 20, yy - 2], [x, yy + 3], [x + 20, yy - 2]], '#526076');
                }
                g.restore();
                box(x - 4, y - 35, 8, 70, 4, '#10172688');
                box(x - 19, y - 2, 38, 4, 2, col);
                box(side * 89 - 18, y - 18, 36, 36, 4, '#75899e', '#a3b6c6');
                box(side * 89 - 12, y - 15, 24, 30, 3, '#394c61');
                bolt(side * 89, y);
                let xx = side * 219;
                line([[x + side * 23, y], [xx - side * 14, y], [xx, y - 14]], col);
                txt('M' + (1 + i * 2 + j), xx, y - 25, col, 16);
                txt(Math.abs(r) < .5 ? '0 RPM' : Math.round(r) + ' RPM', xx, y + 23, '#e9f2ff', 15);
                for (let a = 0; a < 2; a++)
                    line([[side * 87 + a * 5, y + (j ? -19 : 19)], [side * 87 + a * 5, y * .6], [side * 80 + a * 5, y * .47], [side * 80 + a * 5, 0]], a ? '#bbcadd' : col, 2);
            }
            for (let j of [-1, 1])
                bolt(side * 94, j * 127);
            box(side * 77 - 22, -34, 44, 68, 4, '#803649', '#d67984');
            box(side * 77 - 11, -19, 22, 38, 2, '#0c141d');
            for (let z = -4; z <= 4; z++)
                for (let a of [-1, 1])
                    box(side * 77 + a * 14 - 2, z * 5 - 1, 4, 2, 0, '#e6c795');
            txt('D' + (i + 1), side * 77, 30, '#fff', 10);
            for (let z = -2; z <= 2; z++)
                line([[side * 55, z * 7], [side * 42, z * 7 - 12]], z % 2 ? col : '#9cafc3', 2);
        }
        box(-44, -113, 88, 175, 6, '#196c6c', '#5ab9ab');
        box(-18, -122, 36, 28, 3, '#b1c6ce');
        box(-13, -120, 26, 7, 1, '#2b3a4a');
        for (let i of [-1, 1])
            for (let z = 0; z < 21; z++) {
                box(35 * i - 4, -89 + z * 7, 8, 7, 1, '#10232e');
                box(35 * i - 1.5, -87 + z * 7, 3, 3, 1, '#d9b270');
            }
        for (let k = 0; k < 9; k++)
            line([[-24 + k * 6, -49], [-24 + k * 6, 10], [-17 + k * 5, 25]], '#58aa97');
        box(-22, -40, 44, 45, 3, '#101b25', '#657586');
        txt('STM32', 0, -14, '#f2fafb', 12);
        txt('NUCLEO', 0, 44, '#d5fff6', 12);
        box(-21, -78, 16, 15, 3, '#2355b2', '#bed9e9');
        box(8, -75, 9, 6, 2, mint);
        box(-56, 79, 112, 48, 6, '#0a111c', '#546a81');
        box(-55, 79, 25, 48, 5, '#c58746');
        txt('+', -43, 108, '#fff', 17);
        txt($('volts').value + ' V', 10, 109, '#e5eaf1', 18);
    }
    const { plot, spark } = createMotorOscilloscope({ $, getState, mint, gold, dim, canvas });
    return { robot, plot, spark };
}
