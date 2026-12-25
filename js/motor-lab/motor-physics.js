// Original prototype equations: averaged PWM, resistive armature, viscous load, 10:1 gearing.
export const directions = [[1, 1], [-1, -1], [-1, 1], [1, -1], [0, 0], [0, 0]];
export function advanceMotor(s, { mode, side, volts, duty, load }, dt) {
    const drive = directions[mode][side] * volts * duty / 100;
    s.i = mode === 4 ? 0 : (drive - .018 * s.w) / 5.5;
    s.w += (.018 * s.i - (.00002 + .0000012 * load) * s.w) * dt / .000033;
    s.r = s.w * 60 / (2 * Math.PI * 10);
    s.angle += s.r * dt * .13;
    return s;
}
