export function createWireRenderer({ $, pins, req, getState, getSelection }) {
    function pos(k) { let { b, side } = pins.get(k), r = b.getBoundingClientRect(), q = $('board').getBoundingClientRect(); return [side === 'left' ? r.left - q.left + 14 : r.right - q.left - 14, r.top - q.top + r.height / 2]; }
    function draw() {
        const state = getState(), { first, hover, color, deleting } = getSelection();
        let h = '';
        for (let [k, { b }] of pins) {
            b.classList.toggle('m', req(k) === 'F');
            b.title = k + ' · takes ' + (req(k) === 'M' ? 'male' : 'female');
            b.classList.toggle('selected', k === first);
            b.classList.remove('used');
        }
        function path(a, b, col, ghost, wireId) {
            let [x, y] = pos(a), [u, v] = pos(b), gap = Math.max(40, Math.abs(x - u) * .42), dx = k => pins.get(k).side === 'left' ? -gap : gap;
            let d = 'M' + x + ' ' + y + ' C' + (x + dx(a)) + ' ' + y + ' ' + (u + dx(b)) + ' ' + v + ' ' + u + ' ' + v;
            h += '<path d="' + d + '" stroke="#07101a" stroke-width="7" fill="none"/><path d="' + d + '" stroke="' + col + '" stroke-width="3.5" fill="none" ' + (ghost ? 'stroke-dasharray="6 4"' : '') + '/>';
            if (deleting && wireId)
                h += '<path class="wire-hit" data-wire-id="' + wireId + '" d="' + d + '" stroke="transparent" stroke-width="16" fill="none"/>';
        }
        for (let w of state.w) {
            for (let k of [w.a, w.b]) {
                let b = pins.get(k).b;
                b.classList.add('used');
                b.style.setProperty('--wire', w.color);
            }
            path(w.a, w.b, w.color, false, w.id);
        }
        if (!deleting && first && hover && first !== hover)
            path(first, hover, color, true);
        $('lines').innerHTML = h;
        $('cancel').disabled = !first && !deleting;
    }
    return { draw };
}
