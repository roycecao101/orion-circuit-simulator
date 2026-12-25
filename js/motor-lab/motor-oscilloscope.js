export function createMotorOscilloscope({ $, getState, mint, gold, dim, canvas }) {
    function trace(g, pts, col, width = 2) {
        g.beginPath();
        for (let p of pts)
            g.lineTo(...p);
        g.strokeStyle = col;
        g.lineWidth = width;
        g.stroke();
    }
    function spark(id, k, color) { const { historyData } = getState(); let [g, w, h] = canvas(id), data = historyData.map(a => Math.abs(a[k])), max = Math.max(.01, ...data), pts = data.map((v, i) => [i * w / (data.length - 1), h - 5 - v / max * (h - 12)]); trace(g, pts, color); let grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, color + '40'); grad.addColorStop(1, color + '00'); g.lineTo(w, h); g.lineTo(0, h); g.fillStyle = grad; g.fill(); }
    function plot() {
        const { tab, mode, time, historyData } = getState();
        let [g, w, h] = canvas('plot'), x0 = 48, W = w - 66, H = h - 34;
        g.font = '12px monospace';
        g.fillStyle = dim;
        g.textAlign = 'center';
        let pwm = tab === 0, period = 1000 / $('freq').value, cycles = w < 500 ? 4 : 8, duty = mode === 4 ? 1 : mode === 5 ? 0 : $('duty').value / 100;
        let limit = tab === 1 ? Math.max(100, Math.ceil(Math.max(...historyData.map(a => Math.max(Math.abs(a[1]), Math.abs(a[2])))) / 100) * 100) : Math.max(.5, Math.ceil(Math.max(...historyData.map(a => Math.max(Math.abs(a[3]), Math.abs(a[4])))) * 2) / 2);
        for (let i = 0; i <= cycles; i++) {
            let x = x0 + i * W / cycles;
            trace(g, [[x, 8], [x, H + 12]], '#253144', 1);
            if (i % 2 === 0)
                g.fillText(pwm ? +(i * period).toFixed(1) : +(-4 + 4 * i / cycles).toFixed(1), x, h - 4);
        }
        for (let i = 0; i <= 4; i++) {
            let y = 10 + i * H / 4;
            trace(g, [[x0, y], [x0 + W, y]], '#293548', 1);
            let t = pwm ? ['3.3', '0', '', '3.3', '0'][i] : limit * (1 - i / 2);
            g.fillText(t, 21, y + 4);
        }
        for (let i = 0; i < 2; i++) {
            let pts = [];
            if (pwm) {
                let hi = 10 + i * H * .75, lo = hi + H / 4;
                for (let j = 0; j < cycles; j++) {
                    let x = x0 + j * W / cycles, end = x + W / cycles, fall = x + duty * W / cycles;
                    if (duty > 0)
                        pts.push([x, hi], [fall, hi]);
                    if (duty < 1)
                        pts.push([fall, lo], [end, lo]);
                }
            }
            else
                for (let a of historyData)
                    pts.push([x0 + W * (1 + (a[0] - time) / 4), 10 + H / 2 - a[tab * 2 - 1 + i] * H / (2 * limit)]);
            if (!pwm && i)
                g.setLineDash([5, 7]);
            trace(g, pts, i ? gold : mint);
            g.setLineDash([]);
        }
        $('scale').textContent = pwm ? 'V · ' + (+period.toFixed(1)) + ' µs/div' : (tab === 1 ? 'RPM' : 'A') + ' · Time (s)';
    }
    return { plot, spark };
}
