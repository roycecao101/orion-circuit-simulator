import { pins } from './studio-components.js';
import { topology } from './studio-topology.js';
import { validateCircuit } from './studio-config.js';
export function solve(c) {
    validateCircuit(c);
    const { find } = topology(c);
    const list = c.parts.filter(a => 'RVI'.includes(a.t) || a.t === 'S' && a.v), nodes = [...new Set(list.flatMap(a => pins(a).map(find)))].filter(n => n !== 'g');
    if (!list.length)
        throw Error('Add a source and load.');
    const m = nodes.length, N = m + list.filter(a => (a.t === 'V' || a.t === 'S')).length, A = Array.from({ length: N }, () => Array(N + 1).fill(0));
    const add = (i, j, v) => {
        if (i >= 0 && j >= 0)
            A[i][j] += v;
    }, idx = k => nodes.indexOf(find(k));
    let next = m;
    for (let a of list) {
        let [i, j] = pins(a).map(idx), v = a.t === 'S' ? 0 : a.v;
        if (a.t === 'R') {
            for (let [u, w] of [[i, j], [j, i]]) {
                add(u, u, 1 / v);
                add(u, w, -1 / v);
            }
        }
        if (a.t === 'I') {
            add(i, N, -v);
            add(j, N, v);
        }
        if ((a.t === 'V' || a.t === 'S')) {
            if (i === j)
                throw Error(a.id + ' is shorted by ideal wiring; its branch current is undefined. Check the wires.');
            add(i, next, 1);
            add(j, next, -1);
            add(next, i, 1);
            add(next, j, -1);
            add(next++, N, v);
        }
    }
    for (let k = 0; k < N; k++) {
        let r = k;
        for (let i = k + 1; i < N; i++)
            if (Math.abs(A[i][k]) > Math.abs(A[r][k]))
                r = i;
        if (Math.abs(A[r][k]) < 1e-14)
            throw Error('Singular circuit: floating nodes, conflicting voltage sources, or redundant ideal source loops. Check grounding and source connections.');
        [A[k], A[r]] = [A[r], A[k]];
        let f = A[k][k];
        for (let j = k; j <= N; j++)
            A[k][j] /= f;
        for (let i = 0; i < N; i++)
            if (i !== k) {
                let d = A[i][k];
                for (let j = k; j <= N; j++)
                    A[i][j] -= d * A[k][j];
            }
    }
    const voltage = k => find(k) === 'g' ? 0 : A[idx(k)]?.[N], results = {};
    next = m;
    for (let a of list) {
        let [u, w] = pins(a).map(voltage), v = u - w, i = a.t === 'R' ? v / a.v : a.t === 'I' ? a.v : A[next++][N];
        results[a.id] = { v, i, p: v * i };
    }
    // Residuals use the original node equations, independently of matrix elimination.
    const balance = new Map();
    let powerBalance = 0, powerScale = 0, currentScale = 0;
    for (const a of list) {
        const r = results[a.id];
        if (![r.v, r.i, r.p].every(Number.isFinite))
            throw Error('Numerical overflow: reduce component value range.');
        const [u, v] = pins(a).map(find);
        balance.set(u, (balance.get(u) || 0) + r.i);
        balance.set(v, (balance.get(v) || 0) - r.i);
        powerBalance += r.p;
        powerScale += Math.abs(r.p);
        currentScale += Math.abs(r.i);
    }
    const kclResidual = Math.max(0, ...[...balance.values()].map(Math.abs));
    if (kclResidual > 1e-8 * Math.max(1, currentScale) || Math.abs(powerBalance) > 1e-8 * Math.max(1, powerScale))
        throw Error('Numerically unstable solution: KCL or power conservation failed.');
    for (const a of c.parts.filter(a => a.t === 'S' && !a.v)) {
        const v = voltage(a.id + 'a') - voltage(a.id + 'b');
        results[a.id] = { v, i: 0, p: 0 };
    }
    return { voltage, results, kclResidual, powerBalance };
}
