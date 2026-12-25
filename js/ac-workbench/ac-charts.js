const colors = { input: '#67e8f9', output: '#facc15', current: '#c4b5fd', grid: '#1b354e', text: '#94a3b8' };
const $ = id => document.getElementById(id);
function canvasContext(id) {
    const canvas = $(id), rect = canvas.getBoundingClientRect(), width = Math.max(250, rect.width), height = Math.max(180, rect.height), dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
    }
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, width, height);
    c.font = '11px system-ui';
    return { c, w: width, h: height };
}
function text(c, t, x, y, color = colors.text, align = 'left') { c.fillStyle = color; c.textAlign = align; c.fillText(t, x, y); }
function stroke(c, pts, color, width = 2, dash = []) {
    c.beginPath();
    for (let i = 0; i < pts.length; i++)
        i ? c.lineTo(...pts[i]) : c.moveTo(...pts[i]);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
}
function chartFrame(id, ymin, ymax, unit, right = false) {
    const { c, w, h } = canvasContext(id), left = w < 400 ? 62 : 76, top = 28, bottom = h - 42, end = w - (right ? 66 : 22), pw = end - left, ph = bottom - top, X = t => left + t * pw, Y = v => bottom - (v - ymin) / (ymax - ymin) * ph;
    for (let j = 0; j <= 4; j++) {
        const v = ymin + (ymax - ymin) * j / 4, y = Y(v);
        stroke(c, [[left, y], [end, y]], colors.grid, 1);
        text(c, Number(v.toPrecision(3)).toString(), left - 8, y + 4, colors.text, 'right');
    }
    text(c, unit, left, 15);
    return { c, w, h, left, top, bottom, end, pw, ph, X, Y };
}
export { colors, canvasContext, text, stroke, chartFrame };
