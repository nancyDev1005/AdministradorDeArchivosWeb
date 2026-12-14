
const STORAGE_KEY = "mihoja_files";

function createId() {
    return Date.now().toString() + Math.random().toString(36).slice(2, 7);
}

export function createDefaultSheet(name = "Hoja 1") {
    return {
        id: createId(),
        name,
        rows: 40,
        cols: 26,
        cells: {}
    };
}

function createDemoFiles() {
    const inventory = createDefaultSheet("Inventario");

    inventory.cells = {
        A1: { value: "Producto" },
        B1: { value: "Cantidad" },
        C1: { value: "Precio" },
        D1: { value: "Total" },

        A2: { value: "Teclado" },
        B2: { value: "10" },
        C2: { value: "$250" },
        D2: { value: "$2,500" },

        A3: { value: "Mouse" },
        B3: { value: "15" },
        C3: { value: "$150" },
        D3: { value: "$2,250" }
    };

    const gastos = createDefaultSheet("Gastos");

    gastos.cells = {
        A1: { value: "Concepto" },
        B1: { value: "Importe" },
        A2: { value: "Internet" },
        B2: { value: "$500" },
        A3: { value: "Electricidad" },
        B3: { value: "$350" }
    };

    return [
        {
            id: createId(),
            name: "Inventario",
            updatedAt: new Date().toISOString(),
            sheets: [inventory]
        },
        {
            id: createId(),
            name: "Control de gastos",
            updatedAt: new Date().toISOString(),
            sheets: [gastos]
        },
        {
            id: createId(),
            name: "Nuevo documento",
            updatedAt: new Date().toISOString(),
            sheets: [createDefaultSheet()]
        }
    ];
}

export function getFiles() {
    let files = localStorage.getItem(STORAGE_KEY);

    if (!files) {
        const demoFiles = createDemoFiles();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(demoFiles));
        return demoFiles;
    }

    try {
        return JSON.parse(files);
    } catch {
        return [];
    }
}

export function saveFiles(files) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
}

export function getFile(id) {
    return getFiles().find(file => file.id === id);
}

export function saveFile(updatedFile) {
    const files = getFiles();

    const index = files.findIndex(
        file => file.id === updatedFile.id
    );

    if (index === -1) return;

    updatedFile.updatedAt = new Date().toISOString();
    files[index] = updatedFile;

    saveFiles(files);
}

export function createFile(name, sheets = [createDefaultSheet()]) {
    const files = getFiles();

    const newFile = {
        id: createId(),
        name,
        updatedAt: new Date().toISOString(),
        sheets
    };

    files.unshift(newFile);
    saveFiles(files);

    return newFile;
}

export function deleteFile(id) {
    const files = getFiles().filter(file => file.id !== id);
    saveFiles(files);
}

export function renameFile(id, name) {
    const files = getFiles();
    const file = files.find(item => item.id === id);

    if (file) {
        file.name = name;
        file.updatedAt = new Date().toISOString();
        saveFiles(files);
    }
}
