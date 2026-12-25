const DEFAULT = { version: 1, template: 'lowpass', amplitude: 1, amplitudeMode: 'rms', frequency: 100, phase: 0, resistance: 1000, inductance: 10, capacitance: 1, output: 'C', enabled: true, sweepMin: 10, sweepMax: 100000 };
function validate(raw) {
    if (!raw || raw.version !== 1 || !['lowpass', 'highpass', 'rlc'].includes(raw.template) || !['rms', 'peak'].includes(raw.amplitudeMode) || !['R', 'L', 'C'].includes(raw.output) || typeof raw.enabled !== 'boolean')
        throw Error('Expected an Orion AC workbench setup (version 1).');
    const bounds = { amplitude: [0, raw.amplitudeMode === 'peak' ? 1000 * Math.SQRT2 : 1000], frequency: [.01, 1e7], phase: [-360, 360], resistance: [.1, 1e7], inductance: [.001, 1e6], capacitance: [.001, 1e6], sweepMin: [.01, 1e7], sweepMax: [.01, 1e7] };
    for (const [key, [lo, hi]] of Object.entries(bounds))
        if (typeof raw[key] !== 'number' || !Number.isFinite(raw[key]) || raw[key] < lo || raw[key] > hi + 1e-9)
            throw Error('Invalid ' + key + ' value.');
    if (raw.sweepMin >= raw.sweepMax)
        throw Error('Sweep start must be below sweep end.');
    return Object.fromEntries(Object.keys(DEFAULT).map(k => [k, raw[k]]));
}
export { DEFAULT, validate };
