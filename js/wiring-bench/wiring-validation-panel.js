import { validateWiring } from './wiring-validator.js';
import { MOTOR_DIAGNOSTICS_VERSION, motorDiagnosticColumns, motorConnectionDetails, motorConsoleRows } from './wiring-motor-diagnostics.js';

export function createWiringValidationPanel({ $, configuration, getWires }) {
    const configurationSource = new URL('./wiring-configurations.js', import.meta.url).href;
    $('validation-loaded-configuration').textContent =
        `Loaded reference: ${configuration.name} (${configuration.id}) · ${MOTOR_DIAGNOSTICS_VERSION} · Source: ${configurationSource}`;
    $('validation-reference').textContent = configuration.name;
    $('validation-warning').textContent = configuration.warnings.join(' ');
    for (const assumption of configuration.assumptions) {
        const item = document.createElement('li');
        item.textContent = assumption;
        $('validation-assumptions').append(item);
    }

    function update(wires = getWires(), debug = false) {
        const result = validateWiring(wires, configuration);
        const motorDetails = motorConnectionDetails(wires, configuration, result);
        $('validation-motor-details').replaceChildren();
        for (const detail of motorDetails) {
            const row = document.createElement('tr');
            row.className = detail.matches ? 'complete' : 'incomplete';
            for (const key of Object.keys(motorDiagnosticColumns)) {
                const cell = document.createElement('td');
                cell.textContent = typeof detail[key] === 'boolean' ? (detail[key] ? 'Yes' : 'No') : detail[key];
                row.append(cell);
            }
            $('validation-motor-details').append(row);
        }
        if (debug) {
            console.info('[Wiring validation] Loaded configuration', {
                diagnosticsVersion: MOTOR_DIAGNOSTICS_VERSION,
                configurationId: configuration.id,
                configurationName: configuration.name,
                configurationSource,
                panelSource: import.meta.url,
                referenceConnections: configuration.connections.map(connection => ({ ...connection })),
                motorProgress: { ...result.categoryProgress.motors },
                duplicateConnections: result.duplicateConnections.map(connection => ({ ...connection }))
            });
            console.table(motorConsoleRows(motorDetails));
        }
        const hasErrors = result.incorrectConnections.length > 0 || result.duplicateConnections.length > 0;
        $('wiring-validation').dataset.state = result.isValid ? 'complete' : hasErrors ? 'incorrect' : 'incomplete';
        $('validation-status').textContent = result.isValid ? 'Reference Configuration Matched' :
            hasErrors ? 'Incorrect connections detected' : 'Reference configuration incomplete';
        $('validation-description').textContent = result.isValid ?
            `All ${result.totalRequired} required connections match the ${configuration.name} configuration.` :
            'Match every required connection and remove any incorrect or duplicate connections.';
        $('validation-count').textContent = `${result.correctCount}/${result.totalRequired} correct connections`;
        $('validation-progress').max = result.totalRequired;
        $('validation-progress').value = result.correctCount;
        $('validation-categories').replaceChildren();
        for (const progress of Object.values(result.categoryProgress)) {
            const item = document.createElement('div');
            item.className = 'validation-category ' + (progress.isComplete ? 'complete' : 'incomplete');
            item.textContent = `${progress.label}: ${progress.correctCount}/${progress.totalRequired}`;
            $('validation-categories').append(item);
        }

        const describe = connection => connection.message || [connection.source, connection.destination]
            .map(id => configuration.endpointLabels[id] || id).join(' ↔ ');
        function list(id, connections, prefix, empty) {
            $(id).replaceChildren();
            if (!connections.length) {
                const item = document.createElement('li');
                item.textContent = empty;
                $(id).append(item);
            }
            for (const connection of connections) {
                const item = document.createElement('li');
                item.textContent = prefix + describe(connection);
                $(id).append(item);
            }
        }
        $('validation-missing-count').textContent = result.missingConnections.length;
        list('validation-missing', result.missingConnections, '', 'No missing connections.');
        $('validation-incorrect-count').textContent = result.incorrectConnections.length + result.duplicateConnections.length;
        list('validation-incorrect', result.incorrectConnections, 'Unexpected: ',
            result.duplicateConnections.length ? 'No other unexpected connections.' : 'No incorrect connections.');
        for (const connection of result.duplicateConnections) {
            const item = document.createElement('li');
            item.textContent = 'Duplicate: ' + describe(connection);
            $('validation-incorrect').append(item);
        }
        return result;
    }
    $('validate-wiring').addEventListener('click', () => update(getWires(), true));
    return { update };
}
