import { parseConfiguration } from './studio-config.js';
export function bindStudioStorage({ $, getCircuit, snapshot, restore, hint }) {
    function download(name, data) { let a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
    $('save').addEventListener("click", () => download('orion-studio.json', JSON.stringify({ studio: 1, ...getCircuit() }, null, 2)));
    $('load').addEventListener("click", () => $('file').click());
    $('file').addEventListener("change", async (e) => {
        try {
            let f = e.target.files[0];
            if (!f)
                return;
            if (f.size > 200000)
                throw 1;
            let { studio, parts, wires } = JSON.parse(await f.text());
            if (studio !== 1 || !Array.isArray(parts) || !Array.isArray(wires) || parts.length > 100 || wires.length > 500)
                throw 1;
            parseConfiguration({ studio, parts, wires });
            snapshot();
            restore({ parts, wires });
        }
        catch {
            hint('Invalid Studio JSON. Current circuit kept.');
        }
        finally {
            e.target.value = '';
        }
    });
    $('store').addEventListener("click", () => {
        try {
            localStorage.setItem('orion-studio-v1', JSON.stringify({ studio: 1, ...getCircuit() }));
            hint('Circuit saved in this browser.');
        }
        catch {
            hint('Browser storage unavailable. Export JSON to keep this circuit.');
        }
    });
    $('recall').addEventListener("click", () => {
        try {
            const raw = localStorage.getItem('orion-studio-v1');
            if (!raw)
                return hint('No Circuit Studio save in this browser.');
            const next = parseConfiguration(JSON.parse(raw));
            snapshot();
            restore(next);
            hint('Saved circuit loaded.');
        }
        catch {
            hint('Unable to load Studio save. Current circuit kept.');
        }
    });
}
