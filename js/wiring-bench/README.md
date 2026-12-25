# Wiring reference validation

The wiring bench matches the **Four-Wheel Micromouse V1** physical wiring reference. Matching is separate from connector fit, electrical safety, and the motor simulation. Board 1 VCC → STM32 A4 is deliberately preserved from the supplied reference and always has a separate power-verification warning.

## Hardware assumptions

- Board 1 is `DRIVER1` and connects to M1 (front left) and M2 (rear left). Board 2 is `DRIVER2` and connects to M3 (front right) and M4 (rear right).
- Exact supplied motor mapping (+ / −): M1 / `MOTOR1` → `DRIVER1.AO1` / `DRIVER1.AO2`; M2 / `MOTOR2` → `DRIVER1.BO1` / `DRIVER1.BO2`; M3 / `MOTOR3` → `DRIVER2.AO1` / `DRIVER2.AO2`; M4 / `MOTOR4` → `DRIVER2.BO1` / `DRIVER2.BO2`. These are fixed reference endpoints; no motor orientation or alternative polarity is inferred. The motor connection entries in `wiring-configurations.js` are the single runtime source for validation, auto-wiring, diagnostics, and the displayed polarity assumption.
- STM32 Top GND is `STM32.GND1`; Bottom GND is `STM32.GND2`, based on the existing button positions. Each driver uses `GND1` on its logic header for STM32 ground and the separate `GND2` socket beside VM/VCC for battery ground. `GND3` is unused.
- The battery drawing has numbered sockets rather than front/back labels. Front positive/negative use `BATTERY.POS1` / `BATTERY.NEG1`; back positive/negative use `BATTERY.POS2` / `BATTERY.NEG2`. Sockets 3 and 4 are unused. Reference matching checks these exact physical sockets even though the battery's positive and negative rails each have internal connections.
- Arduino header labels resolve to the existing GPIO IDs. In particular, A4 is `STM32.PC1`, A3 is `STM32.PB0`, A2 is `STM32.PA4`, and D2 is `STM32.PA10`. Display labels come from the hardware definitions; position, color, paths, wire order, and endpoint direction do not affect matching.

## Modules and API

`wiring-configurations.js` exports the reference and a configuration registry. Each configuration contains `id`, `name`, `categories` (`id`, `label`), `connections` (`id`, `category`, `source`, `destination`), endpoint display labels, assumptions, and warnings. Additional references can use this schema without changing the validator. The first UI version selects the single supplied reference.

`validateWiring(wires, configuration)` in `wiring-validator.js` accepts stable-ID wire snapshots with `source`, `destination`, and optional `id` fields. It is pure, has no DOM or storage dependencies, and returns:

- `isValid`: every unique required pair is present with no unexpected or duplicate wires.
- `totalRequired` and `correctCount`: unique required pairs and unique matched pairs.
- `missingConnections`: copies of unmatched reference entries, including their categories.
- `incorrectConnections`: unique unexpected pairs, each with `wireId`, `source`, and `destination`.
- `duplicateConnections`: each extra occurrence of a normalized pair, with `originalWireId` as well as the wire's endpoints and ID. Duplicates of unexpected pairs appear here; the original appears in `incorrectConnections`. No wire contributes twice to progress or diagnostics.
- `categoryProgress`: keyed by category ID, containing `label`, `totalRequired`, `correctCount`, and `isComplete`.

Pairs are normalized by sorting and encoding the two stable terminal IDs. Malformed endpoint IDs, duplicate reference pairs, or unknown reference categories indicate invalid API/configuration input and throw. The editor's existing graph/storage boundary continues to reject incompatible connectors, occupied sockets, unknown terminals, malformed imports, and duplicate physical connections before applying them. The validator also detects duplicates independently when called on raw snapshots. It does not infer electrical connectivity through shared rails or validate pin capabilities.

`wiring-validation-panel.js` renders the result and handles the Validate Wiring button. The editor refreshes it from canonical wire data during its existing reset flow, including initialization, creation, deletion, undo, clearing, imports, and connector changes. Manual validation does not change wires, history, or saved data. A successful reference match never removes the power-verification warning.

## Auto Wire Motors

**Auto Wire Motors** replaces every wire touching a motor terminal with the eight fixed motor connections listed above. Wires without a motor endpoint retain their IDs, endpoints, connector metadata, and colors. The helper in `wiring-motor-autowire.js` restores a draft `ConnectionGraph`, removes old motor wires, and adds the replacements through `ConnectionGraph.add()`. It selects compatible jumper types from the current driver/motor connector genders and uses the selected wire color.

The editor applies the completed draft as one undo action through its existing data conversion, rendering, validation, and persistence flow. Generated wires are ordinary wires: they appear on the canvas and in Connections, survive save/import/restore, and support deletion and manual reconnection. Repeating auto-wiring does not create duplicates. If a non-motor wire occupies a required output, the operation reports the terminal and leaves the entire previous wiring and history intact.

The existing `validateWiring()` evaluates the final snapshot. The eight motor connections report 8/8; with the other 22 reference connections present, the total is 30/30. Unexpected preserved connections still cause validation errors. The right-side M3/M4 polarity was corrected in the static reference; M1/M2, all 22 STM32/battery connections, connector rules, and matching rules remain unchanged. Saved/imported wires retain their original endpoints and are checked against the corrected reference; Auto Wire Motors can replace outdated motor wires.

## Right-side polarity investigation

The previous reference assigned M3 POS/NEG to Driver 2 AO2/AO1 and M4 POS/NEG to BO2/BO1. That reversed the intended right-side polarity. Auto-wiring already consumed the reference, so it generated the same incorrect pairs. Existing tests and this document also repeated that outdated assumption. The corrected reference uses AO1/AO2 and BO1/BO2 for Driver 2, and formats the displayed polarity assumption from those same fixed connection entries.

Inspection covered hardware definitions, configuration, validator, ConnectionGraph, auto-wiring, editor terminal creation/listeners, renderer, storage conversion, diagnostics, and the legacy `js/motor/` compatibility exports. Those exports forward to the Wiring Bench modules rather than maintaining another configuration. Driver/motor indices and visible labels already resolve to the intended IDs; the right driver is mirrored visually without renaming its output terminals. In particular, its BO2 button appears before BO1 in the hardware terminal list, but matching uses each button's label and stable ID rather than its position. Manual wires pass through label-to-ID storage conversion and the graph; generated wires pass through the same graph and editor conversion. Both paths ultimately validate the same stable endpoint pairs.

## Motor validation debugging

Click **Validate Wiring** with the browser console open to print a `console.table()` of every expected motor terminal and its actual connection. The table shows motor ID, POS/NEG terminal, actual driver ID/terminal, expected driver ID/terminal, match status, wire ID, and duplicate status. Disconnected terminals show `—`; unexpected motor terminal IDs appear as additional rows. Unexpected non-driver endpoints are shown verbatim in the actual driver columns. The same rows appear in the collapsed **Validation details** section directly beneath the progress bar and refresh with editor changes. Only manual validation logs to the console.

The console also logs the loaded configuration ID/name, module URLs, diagnostic revision (`motor-wiring-debug-v1`), a copied snapshot of all reference connections, motor progress, and duplicate diagnostics. These identify the reference actually used by the loaded page. The details section shows the configuration identity, source URL, and diagnostic revision. If the new details/logs are absent, reload with browser caching disabled; compare the logged reference snapshot with `wiring-configurations.js`. Live browser cache state was not verified during this change because browser access was unavailable.

Source inspection and automated checks found:

- Displayed `M1`–`M4` resolve to `MOTOR1`–`MOTOR4`; `+` resolves to `POS` and `−` to `NEG` in both hardware and reference IDs.
- All four output names `AO1`, `AO2`, `BO1`, `BO2` use uppercase letter O, never zero. Diagnostics preserve misspellings rather than correcting them.
- Matching sorts the two exact endpoint IDs, so drawing from either end gives the same result.
- Displayed M1 is front left, M2 rear left, M3 front right, and M4 rear right. The static reference uses the exact supplied endpoint mapping listed above.
- Duplicate detection applies to identical endpoint pairs (including reversed pairs). The original valid wire still counts; its extra copies do not. Eight distinct reference motor pairs score 8/8.

Independent terminal-click regressions reproduce the right-side reference mismatch before the fix and pass with the corrected mapping. The debug rows expose the exact endpoints being compared, including the static motor mapping used by auto-wiring.

Use **Delete wire** above the bench to enter delete mode, then click a wire or either of its connected terminal buttons. Clicking an empty terminal exits delete mode and selects that terminal for a new connection. Cancel, Escape, selecting a jumper/color, or toggling Delete wire off also exits the mode. Each Connections entry also has a Delete wire button. Deletions update validation and saved wiring immediately, and Undo restores them. Delete mode ends when the last wire is deleted.

## Verification

Run `npm test`. `tests/wiring-validation.test.js` covers the supplied 30 mappings, score and diagnostics, reversed endpoints, colors, duplicates, extra wires, deleted wires, distinct physical sockets, all connector setups, purity, and another configuration. Each motor independently rejects reversed polarity, wrong drivers, and wrong channels in both drawing directions. The outdated right-side mapping produces four motor errors while the four left motor wires and all 22 non-motor wires still match.

`tests/wiring-validation-ui.test.js` exercises the real editor/panel handlers through a DOM harness, including restoration, imports, removal, undo, clear, additional wires, connector changes, and corrupt storage preservation. Independent terminal-click cases verify M1/M2/M3/M4 alone at 2/8 each, both left motors at 4/8, both right motors at 4/8, and all motors at 8/8, each in both drawing directions. Manual and automatic wiring persist identical endpoint pairs. Auto-wiring checks independently assert the eight literal endpoint pairs, all four connector combinations, SVG path creation, 8/8 and 30/30 results, preservation of other wires, repeated use, atomic conflicts, undo, persistence, deletion, and manual reconnection. Browser layout and actual SVG geometry remain separate visual checks.
