import { hardware } from './hardware-definitions.js';

// Reference matching uses physical socket IDs, not electrical rail equivalence.
// STM32 GND1 is the upper GND button; GND2 is the lower GND button.
// Driver GND1 is the logic-header socket; GND2 is beside VM/VCC.
const connection = (id, category, source, destination) => ({ id, category, source, destination });
const endpointLabels = Object.fromEntries(hardware().flatMap(component =>
    component.terminals.map(terminal => [terminal.id,
        (component.id === 'STM32' ? 'STM32' : component.id.startsWith('DRIVER') ?
            'Board ' + component.id.slice(-1) : component.id.startsWith('MOTOR') ?
                'M' + component.id.slice(-1) : 'Battery') + ' · ' + terminal.label])));

// Fixed reference endpoints shared by validation and Auto Wire Motors.
// Driver 1 controls the left motors; Driver 2 controls the right motors.
const motorConnections = [
    connection('left-a-positive', 'motors', 'MOTOR1.POS', 'DRIVER1.AO1'),
    connection('left-a-negative', 'motors', 'MOTOR1.NEG', 'DRIVER1.AO2'),
    connection('left-b-positive', 'motors', 'MOTOR2.POS', 'DRIVER1.BO1'),
    connection('left-b-negative', 'motors', 'MOTOR2.NEG', 'DRIVER1.BO2'),
    connection('right-a-positive', 'motors', 'MOTOR3.POS', 'DRIVER2.AO1'),
    connection('right-a-negative', 'motors', 'MOTOR3.NEG', 'DRIVER2.AO2'),
    connection('right-b-positive', 'motors', 'MOTOR4.POS', 'DRIVER2.BO1'),
    connection('right-b-negative', 'motors', 'MOTOR4.NEG', 'DRIVER2.BO2')
];
// Format the displayed polarity assumption from those same fixed endpoints.
const motorMappingSummary = motorConnections.filter(wire => wire.source.endsWith('.POS')).map(positive => {
    const motorId = positive.source.split('.')[0];
    const negative = motorConnections.find(wire => wire.source === motorId + '.NEG');
    return motorId.replace('MOTOR', 'M') + ' → ' + positive.destination.replace('.', ' ') + ' / ' + negative.destination.split('.')[1];
}).join('; ');

export const FOUR_WHEEL_MICROMOUSE_V1 = {
    id: 'four-wheel-micromouse-v1',
    name: 'Four-Wheel Micromouse V1',
    categories: [
        { id: 'board1', label: 'Board 1' },
        { id: 'board2', label: 'Board 2' },
        { id: 'battery', label: 'Battery' },
        { id: 'motors', label: 'Motor' }
    ],
    endpointLabels,
    assumptions: [
        'Board 1 (Driver 1) connects to M1 (front left) and M2 (rear left); Board 2 (Driver 2) connects to M3 (front right) and M4 (rear right).',
        'Exact motor mapping (+ / −): ' + motorMappingSummary + '.',
        'Battery + 1 / − 1 represent front positive / negative; + 2 / − 2 represent back positive / negative. Other battery sockets are unused by this reference.',
        'STM32 GND 1 is Top GND; GND 2 is Bottom GND. Each driver uses GND 1 for STM32 ground and the separate GND 2 socket for battery ground.'
    ],
    warnings: [
        'Power connection requires verification: Board 1 VCC → STM32 A4 is preserved exactly as supplied for reference matching. Reference matching does not verify electrical safety or establish that the physical hardware is safe to energize.'
    ],
    connections: [
        connection('board1-vcc', 'board1', 'DRIVER1.VCC', 'STM32.PC1'), // A4
        connection('board1-gnd', 'board1', 'DRIVER1.GND1', 'STM32.GND2'),
        connection('board1-pwma', 'board1', 'DRIVER1.PWMA', 'STM32.PB0'), // A3
        connection('board1-ain1', 'board1', 'DRIVER1.AIN1', 'STM32.PA0'), // A0
        connection('board1-ain2', 'board1', 'DRIVER1.AIN2', 'STM32.PA1'), // A1
        connection('board1-stby', 'board1', 'DRIVER1.STBY', 'STM32.PA4'), // A2
        connection('board1-bin1', 'board1', 'DRIVER1.BIN1', 'STM32.PA10'), // D2
        connection('board1-bin2', 'board1', 'DRIVER1.BIN2', 'STM32.PB3'), // D3
        connection('board1-pwmb', 'board1', 'DRIVER1.PWMB', 'STM32.PB5'), // D4
        connection('board2-vcc', 'board2', 'DRIVER2.VCC', 'STM32.3V3'),
        connection('board2-gnd', 'board2', 'DRIVER2.GND1', 'STM32.GND1'),
        connection('board2-pwma', 'board2', 'DRIVER2.PWMA', 'STM32.PB4'), // D5
        connection('board2-ain1', 'board2', 'DRIVER2.AIN1', 'STM32.PA8'), // D7
        connection('board2-ain2', 'board2', 'DRIVER2.AIN2', 'STM32.PA9'), // D8
        connection('board2-stby', 'board2', 'DRIVER2.STBY', 'STM32.PA7'), // D11
        connection('board2-bin1', 'board2', 'DRIVER2.BIN1', 'STM32.PC7'), // D9
        connection('board2-bin2', 'board2', 'DRIVER2.BIN2', 'STM32.PB6'), // D10
        connection('board2-pwmb', 'board2', 'DRIVER2.PWMB', 'STM32.PB10'), // D6
        connection('battery-front-positive', 'battery', 'BATTERY.POS1', 'DRIVER1.VM'),
        connection('battery-front-negative', 'battery', 'BATTERY.NEG1', 'DRIVER1.GND2'),
        connection('battery-back-positive', 'battery', 'BATTERY.POS2', 'DRIVER2.VM'),
        connection('battery-back-negative', 'battery', 'BATTERY.NEG2', 'DRIVER2.GND2'),
        ...motorConnections
    ]
};

export const wiringConfigurations = [FOUR_WHEEL_MICROMOUSE_V1];
