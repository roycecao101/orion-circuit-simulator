import { symbols, units, pins } from './studio-components.js';
export function createStudioRenderer({ board, getState, part, point, fmt }) {
    function draw() {
        const { c, sel, first, result, drag, zoom, cx, cy } = getState();
        let width = board.clientWidth || 600, height = board.clientHeight || 500;
        let size = Math.max(630, ...c.parts.map(a => Math.abs(a.x - cx) * 2 + 260)), high = Math.max(520, ...c.parts.map(a => Math.abs(a.y - cy) * 2 + 230));
        if (!drag?.pan && zoom === 1 && !drag) {
            board.base = Math.max(size / width, high / height);
        }
        let s = (board.base || 1) / zoom;
        board.setAttribute('viewBox', [cx - width * s / 2, cy - height * s / 2, width * s, height * s].join(' '));
        let html = '', used = new Set;
        c.wires.forEach(([a, b], i) => {
            let [x, y] = point(a), [u, v] = point(b), bend = part(a.slice(0, -1)).r % 180 === 90 || a.startsWith('G') ? [x, v] : [u, y];
            if (a.startsWith('J') && b.startsWith('R'))
                bend = [u, y];
            if (a.startsWith('R') && b.startsWith('R') && x !== u && y !== v && part(a.slice(0, -1)).r === 0)
                bend = [u, y];
            let d = 'M' + x + ' ' + y + 'L' + bend.join(' ') + 'L' + u + ' ' + v;
            html += '<path d="' + d + '" stroke="' + (sel === 'w' + i ? '#ffbc65' : 'var(--cyan)') + '" stroke-width="2.6" fill="none"/><path data-id="w' + i + '" d="' + d + '" fill="none" stroke="transparent" stroke-width="15" cursor="pointer"/>';
        });
        for (let a of c.parts) {
            let on = a.id === sel, col = on ? '#facc15' : 'var(--text)', vertical = a.r % 180 !== 0;
            html += '<g data-id="' + a.id + '" transform="translate(' + a.x + ' ' + a.y + ')"><g transform="rotate(' + a.r + ')"><rect x="-42" y="-20" width="84" height="40" rx="9" fill="' + (on ? '#ffbd6112' : 'transparent') + '" stroke="' + (on ? '#e7aa59' : 'none') + '" stroke-dasharray="5 4"/><path d="' + (a.t === 'S' && a.v ? 'M-50 0H50' : symbols[a.t]) + '" fill="none" stroke="' + col + '" stroke-width="2.8" stroke-linejoin="round"/></g>';
            if (!'GJ'.includes(a.t)) {
                let tx = vertical ? 36 : 0, ty = vertical ? -6 : -48;
                html += '<text x="' + tx + '" y="' + ty + '" fill="' + col + '" text-anchor="' + (vertical ? 'start' : 'middle') + '">' + a.id + '</text><text x="' + tx + '" y="' + (ty + 21) + '" fill="var(--muted)" text-anchor="' + (vertical ? 'start' : 'middle') + '">' + (a.t === 'S' ? a.v ? 'Closed' : 'Open' : fmt(a.v, units[a.t])) + '</text>';
            }
            html += '</g>';
        }
        for (let a of c.parts)
            for (let k of pins(a)) {
                let [x, y] = point(k), v = result?.voltage(k);
                html += '<circle data-pin="' + k + '" cx="' + x + '" cy="' + y + '" r="6" stroke="var(--cyan)" stroke-width="2" fill="' + (first === k ? '#facc15' : 'var(--bg)') + '"/>';
                if (result && Number.isFinite(v) && !used.has(v) && a.t !== 'G' && c.parts.length <= 7) {
                    used.add(v);
                    html += '<text x="' + (x + (a.r % 180 === 0 && k.endsWith('b') ? 48 : -14)) + '" y="' + (y - 13) + '" text-anchor="end" fill="var(--cyan)">' + fmt(v, 'V') + '</text>';
                }
            }
        board.innerHTML = html;
    }
    return draw;
}
