# Orion Circuit Simulator

Orion is an interactive circuit teaching lab built with HTML, CSS, and JavaScript. It combines a station power grid, an AC workbench, and a schematic editor to make electrical behavior visible through diagrams, measurements, plots, and worked calculations.

The project uses native browser APIs and ES modules, with no framework, backend, or runtime dependencies.

## Station Power Grid

The station workspace explores DC circuits and the relationship between resistance, voltage, current, and power.

- Series and parallel networks with up to six resistive loads.
- Adjustable source and wire resistance, open and short faults, and overcurrent protection with a latching breaker.
- An ideal virtual multimeter for node voltages and component currents.
- Animated conventional current or electron flow, subsystem telemetry, and worked calculations.
- Scenario presets and mission challenges.

Its experimental workbench adds independent circuits for energy storage and electronic devices:

- Capacitor and inductor banks with up to six components each, in series or parallel.
- Analytical RC and RL charging and decay, source switching, stepped time, and playback through five time constants.
- Up to six experiment cards for operational amplifiers, NPN transistors, and ideal AC transformers, with schematics and plots.

Storage experiments and device cards operate independently of the station's load network and breaker.

## AC Workbench

The AC workspace explores sinusoidal steady-state behavior in RC low-pass filters, RC high-pass filters, and series RLC circuits.

- Adjustable source amplitude, frequency, and phase, plus component values.
- RMS and peak amplitude settings.
- Waveform, frequency-response, and phasor displays.
- Output gain and phase, input impedance, and source-current measurements.
- Real, reactive, and apparent power, with power factor.
- Cutoff and resonance exploration supported by worked calculations.

## Circuit Studio

Studio is a schematic editor for building and analyzing DC networks. It supports resistors, ideal voltage and current sources, switches, junctions, and grounds.

Components sit on a grid and retain their wire connections when moved or rotated. Electrical connectivity follows explicit terminal connections; crossing wires or overlapping symbols do not automatically create a connection.

The editor includes component properties, voltage probes, signed current and power readings, pan and zoom, and undo/redo. Example circuits include a voltage divider, parallel network, balanced Wheatstone bridge, and switched load.

DC analysis uses modified nodal analysis with pivoted Gaussian elimination. The solver checks Kirchhoff's current law and signed power balance, and reports diagnostics for missing grounds, floating networks, conflicting sources, shorted voltage sources, and singular ideal-source loops.

## Saved configurations

The workspaces support manual browser Save/Load and JSON import/export. Browser storage belongs to the current origin, so saved configurations are separate across domains and ports. JSON files provide a way to transfer configurations between origins.

Station saves include load, storage-bank, and device-experiment settings. Existing version 2 configurations remain supported, with defaults supplied for older saves that omit experiment settings. Loading opens the station breaker and resets transient playback; playback position is not saved.

Studio uses a separate save format and storage key. Its JSON format is `{studio: 1, parts, wires}`, with validation and limits of 100 parts, 500 wires, and a 200 KB import file. Station imports have a 100 KB file limit.

## Models and limitations

Orion uses simplified teaching models:

- Station loads form series or parallel resistive networks; Studio handles arbitrary supported DC connections.
- RC and RL experiments test one storage bank at a time, start with zero stored energy, and include source and wire resistance. Inductors are ideal and uncoupled. These experiments do not model mixed RLC transients.
- Operational amplifiers use ideal feedback and rail clipping, without bandwidth or output-current limits.
- NPN transistors use fixed 0.7 V base-emitter and 0.2 V saturation drops.
- Transformers use an ideal sinusoidal AC model with conserved RMS power and no core or winding losses.
- The AC Workbench models sinusoidal steady state rather than startup or switching transients.
- Studio is DC-only. Redundant ideal voltage-source or closed-switch loops have undefined branch currents and are rejected. Extreme component ratios can produce numerical instability, and isolated terminals may have undefined voltages.

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` | Station Power Grid and experimental workbench |
| `orion-ac-workbench.html` | AC workspace, including its calculations and visualizations |
| `orion-circuit-studio.html` | Circuit Studio page |
| `css/styles.css` | Shared styling and responsive layouts |
| `css/studio.css` | Studio layout and editor styling |
| `js/app.js` | Station state, controls, presets, challenges, and persistence |
| `js/components.js` | Station component definitions, defaults, limits, and configuration validation |
| `js/circuit.js` | Equivalent circuit values and multimeter node potentials |
| `js/simulator.js` | DC, RC/RL, and device calculations |
| `js/canvas.js` | Station SVG schematics, plots, formatting, and flow animation |
| `js/studio-app.js` | Schematic editing, history, inspection, and persistence |
| `js/studio-components.js` | Studio symbols, terminals, and example circuits |
| `js/studio-config.js` | Studio circuit and JSON validation |
| `js/studio-topology.js` | Terminal connectivity and ground merging |
| `js/studio-solver.js` | DC analysis, branch measurements, and conservation checks |
| `tests/` | Calculation, validation, persistence, and DOM-harness coverage |

Calculation and validation modules are independent of the DOM. Storage-component inputs use microfarads and millihenries; equivalent values and calculation outputs use SI units. Transient time is expressed relative to the circuit time constant, τ.

## Verification coverage

Automated tests cover circuit equivalences, power balance, meter readings, faults, RC/RL responses and switching continuity, amplifier clipping, transistor operating regions, transformer ratios, and invalid configurations. Studio coverage includes analytical circuits, topology diagnostics, geometry-independent connectivity, and JSON round trips.

DOM harnesses exercise initialization, editing, control handlers, rendering connections, history, probing, and persistence. They do not verify visual layout, touch input, native file dialogs, download behavior, or actual browser SVG coordinate transforms.
