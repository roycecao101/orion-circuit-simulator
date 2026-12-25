// Stable identity is independent of header label and screen position.
export function hardware(settings = { drivers: 'm', motors: 'm' }) {
    const components = [];
    const add = (id, type, model, labels, gender) => {
        const terminals = labels.map(label => {
            let key = label.replaceAll(' ', '');
            if (id === 'STM32' && /^[AD]\d+ /.test(label))
                key = label.split(' ')[1];
            if (type === 'motor')
                key = label === '+' ? 'POS' : 'NEG';
            if (type === 'battery')
                key = (label.startsWith('+') ? 'POS' : 'NEG') + label.slice(-1);
            const role = /GND|NEG/.test(key) ? 'ground' : /POS|VM|VCC|3V3|5V|VIN/.test(key) ? 'power' : /^[AB]O/.test(key) || type === 'motor' ? 'motor' : 'signal';
            return { id: id + '.' + key, componentId: id, label, gender, role, internalNet: type === 'battery' ? id + '.' + (key.startsWith('POS') ? 'POS' : 'NEG') : null };
        });
        components.push({ id, type, model, terminals });
    };
    add('STM32', 'mcu', 'NUCLEO-F446RE', ['3V3', '5V', 'GND 1', 'GND 2', 'VIN', ...['PA0', 'PA1', 'PA4', 'PB0', 'PC1', 'PC0'].map((p, i) => 'A' + i + ' ' + p), ...['PB8', 'PB9', 'PA5', 'PA6', 'PA7', 'PB6', 'PC7', 'PA9', 'PA8', 'PB10', 'PB4', 'PB5', 'PB3', 'PA10', 'PA2', 'PA3'].map((p, i) => 'D' + (15 - i) + ' ' + p)], 'f');
    for (let i = 1; i <= 2; i++)
        add('DRIVER' + i, 'driver', 'TB6612FNG', ['PWMA', 'AIN2', 'AIN1', 'STBY', 'BIN1', 'BIN2', 'PWMB', 'GND 1', 'VM', 'VCC', 'GND 2', 'AO1', 'AO2', 'BO2', 'BO1', 'GND 3'], settings.drivers);
    for (let i = 1; i <= 4; i++)
        add('MOTOR' + i, 'motor', 'Brushed DC', ['+', '−'], settings.motors);
    add('BATTERY', 'battery', '9V distribution adapter', ['+ 1', '+ 2', '+ 3', '+ 4', '− 1', '− 2', '− 3', '− 4'], 'f');
    return components;
}
export function legacyLabels(components) { return new Map(components.flatMap(c => c.terminals.map(t => [(c.id === 'STM32' ? 'MCU' : c.id.startsWith('DRIVER') ? 'Driver ' + c.id.slice(-1) : c.id.startsWith('MOTOR') ? 'M' + c.id.slice(-1) : 'Battery') + ' · ' + t.label, t.id]))); }
