# Wiring validation, phase 1

The Wiring Bench validates motors by channel rules while keeping the 22 STM32, driver logic/power, and battery reference pairs unchanged. It remains a static browser application with relative ES module imports, no backend, and no new dependencies.

## Reference preset

`FOUR_WHEEL_MICROMOUSE_V1` in `wiring-configurations.js` retains all 30 original endpoint pairs. **Auto Wire Motors** still loads these eight motor pairs:

| Motor position | Motor ID | POS output | NEG output |
| --- | --- | --- | --- |
| Front left | MOTOR1 | DRIVER1.AO1 | DRIVER1.AO2 |
| Rear left | MOTOR2 | DRIVER1.BO1 | DRIVER1.BO2 |
| Front right | MOTOR3 | DRIVER2.AO1 | DRIVER2.AO2 |
| Rear right | MOTOR4 | DRIVER2.BO1 | DRIVER2.BO2 |

These are preset board and polarity assignments. Dynamic validation accepts either board and polarity, with M1/M3 restricted to A and M2/M4 restricted to B. The reference endpoint regression asserts all 30 literal mappings independently of the resolver and auto-wiring helper.

STM32 ground sockets, driver ground sockets, battery sockets, and GPIO IDs still match their exact reference pairs. Battery shared rails do not make physical sockets interchangeable. The existing Board 1 VCC → STM32 A4 warning remains.

## Motor resolver

`wiring-motor-configuration.js` exports the pure `resolveMotorConfiguration(wires, configuration)` function. It copies the configuration and replaces only its eight motor requirements. The four hardware channels are Driver 1 A/B and Driver 2 A/B; each channel contains output 1 and output 2. No motor assignments or permutations are enumerated in runtime code.

The resolver indexes distinct connections and output occupancy, then checks each motor for exactly one POS connection and one NEG connection. M1 and M3 use AO1/AO2 on either board; M2 and M4 use BO1/BO2 on either board. Both leads must terminate on the two distinct outputs of the same channel on the same driver. Either polarity is valid. Every channel supports one motor; conflicts invalidate every claimant, independent of wire order. Repeated outputs (including outputs occupied by non-motor wires), extra leads, malformed motor terminals, and non-output destinations are invalid. Wire color, drawing direction, drawing metadata, and wire order do not affect validity. Duplicate pairs retain the original validator's behavior: only the first occurrence can score and every extra occurrence prevents overall validity.

Each valid motor supplies its actual two endpoint pairs to the copied reference. An incomplete or invalid motor retains two unsatisfied requirements with unique `@unresolved-motor:` destinations outside the physical terminal namespace. Placeholder IDs also avoid all supplied endpoints. Invalid wiring is never copied into the requirements. Missing motor entries carry readable messages that explain the channel rule; the panel displays these messages instead of internal placeholders.

## Validator and scoring

`validateWiring(wires, configuration)` calls the resolver at its beginning, then runs its existing reference-matching algorithm unchanged. All 30 requirements participate in that algorithm, including the 22 unchanged non-motor pairs. Configurations without motor connections retain ordinary reference matching.

The returned result retains exactly `isValid`, `totalRequired`, `correctCount`, `missingConnections`, `incorrectConnections`, `duplicateConnections`, and `categoryProgress`. A complete, valid motor matches two requirements; a partial or conflicted motor matches zero. Totals remain Board 1 **9**, Board 2 **9**, Battery **4**, Motors **8**, Overall **30**.

Missing non-motor connections remain reference-entry copies. Missing motor leads retain their original connection IDs and category, with a real motor `source`, reserved placeholder `destination`, and readable `message`. Duplicate pairs still appear separately, once per extra occurrence. Overall validity requires all 30 requirements matched and no incorrect or duplicate pairs.

Physical compatibility remains enforced by the unchanged `ConnectionGraph`, editor, and storage boundary. The rule resolver does not replace jumper gender/orientation checks, terminal occupancy checks, or import validation.

## Panel and diagnostics

The existing panel displays messages and scores without changing its layout. The expected columns always show `DRIVER1 or DRIVER2` and either `AO1 or AO2` for M1/M3 or `BO1 or BO2` for M2/M4, including for disconnected or invalid motors. The table caption explains the motor-specific A/B rule, either polarity, and exclusive channel use. Match status uses the dynamically resolved requirements, so alternative valid assignments still show Yes. Internal placeholders are never displayed. Manual validation retains the console table, reference snapshot and diagnostic revision `motor-wiring-debug-v1`.

Canonical saved/exported data remains the wires. Every editor update, deletion, undo, restore, and import recomputes the requirements, avoiding stale derived data. Firmware generation is not implemented.

## Auto Wire Motors

The unchanged helper restores a draft `ConnectionGraph`, replaces motor wires with the reference pairs, selects compatible jumper types for the current connector setup, and preserves every non-motor wire. The editor applies the completed draft as one undo action. Conflicting non-motor output occupancy leaves the wiring and history untouched. Generated wires remain editable, removable, exportable, and restorable.

## Verification

Run `npm test`.

`tests/wiring-motor-configuration.test.js` checks all **24 channel permutations × 16 polarity patterns = 384 configurations**. The motor-specific A/B rule accepts **64** and rejects **320**. Each valid configuration scores 8/8 for motors and 30/30 with the unchanged 22 reference pairs. Every configuration also passes through the real graph in both drawing directions, in all four driver/motor connector setups, with changed colors and reversed wire order.

It also rejects all **3,712 repeated-channel assignment/polarity combinations**, checks all **64 output pairs for each of four motors**, and covers missing leads, duplicate pairs, repeated outputs, extra wires, mixed drivers/channels, invalid motor terminals, unknown motors, non-output endpoints, input purity, and the original 30/30 preset.

The existing reference, diagnostics, editor, auto-wire, and storage regressions remain in the suite, updated for valid alternative mappings and whole-motor scoring. Panel tests cover alternative channels/reversed polarity, readable messages, restore/import, deletion, undo, connector changes, and preservation of canonical saved wires. Static module checks verify relative imports and workspace entry points. Browser layout, console errors and actual SVG geometry require separate live browser checks; the DOM harness does not cover them.
