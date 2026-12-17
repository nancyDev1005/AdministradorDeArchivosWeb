
import { getAccessToken } from "../database/auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "../database/supabase-config.js";

const STORAGE_KEY = "mihoja_files";
const MIGRATED_KEY = "mihoja_files_supabase_migrated";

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

async function requestFiles(query, options = {}) {
    const accessToken = await getAccessToken();
    if (!accessToken) {
        throw new Error("La sesión expiró. Inicia sesión nuevamente.");
    }

    const url = new URL("archivos", SUPABASE_REST_URL);
    url.search = new URLSearchParams(query);

    const headers = new Headers(options.headers);
    headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
    headers.set("Authorization", `Bearer ${accessToken}`);
    if (options.body) headers.set("Content-Type", "application/json");

    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
        const details = await response.text();
        if (response.status === 401 || response.status === 403) {
            throw new Error(
                "Supabase denegó el acceso a tus archivos. Revisa las políticas RLS."
            );
        }
        throw new Error(
            details || `La consulta a archivos falló (HTTP ${response.status}).`
        );
    }

    const responseText = await response.text();
    return responseText ? JSON.parse(responseText) : null;
}

function mapDatabaseFile(row) {
    if (
        !row ||
        typeof row.id !== "string" ||
        typeof row.nombre !== "string" ||
        !Array.isArray(row.hojas)
    ) {
        throw new Error("Supabase devolvió un archivo con un formato inesperado.");
    }

    return {
        id: row.id,
        name: row.nombre,
        updatedAt: row.actualizado_en,
        sheets: row.hojas
    };
}

async function migrateLocalFiles() {
    if (localStorage.getItem(MIGRATED_KEY)) return [];

    const storedFiles = localStorage.getItem(STORAGE_KEY);
    let localFiles;

    if (storedFiles === null) {
        localFiles = createDemoFiles();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localFiles));
    } else {
        try {
            localFiles = JSON.parse(storedFiles);
        } catch {
            throw new Error("Los archivos guardados localmente no se pudieron leer.");
        }
    }

    if (!Array.isArray(localFiles)) {
        throw new Error("Los archivos guardados localmente tienen un formato inválido.");
    }
    if (localFiles.some(file =>
        !file ||
        typeof file.name !== "string" ||
        !Array.isArray(file.sheets) ||
        !file.sheets.length
    )) {
        throw new Error("Uno o más archivos locales tienen un formato inválido.");
    }
    if (!localFiles.length) return [];

    const rows = await requestFiles(
        {},
        {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(localFiles.map(file => ({
                nombre: file.name,
                hojas: file.sheets,
                actualizado_en: file.updatedAt || new Date().toISOString()
            })))
        }
    );

    if (!Array.isArray(rows) || rows.length !== localFiles.length) {
        throw new Error("No se pudieron migrar todos tus archivos a Supabase.");
    }

    localStorage.setItem(MIGRATED_KEY, "true");
    return rows.map(mapDatabaseFile);
}

export async function getFiles() {
    let rows = await requestFiles({
        select: "id,nombre,hojas,actualizado_en",
        order: "actualizado_en.desc"
    });

    if (!Array.isArray(rows)) {
        throw new Error("Supabase devolvió una lista de archivos inválida.");
    }

    if (!rows.length) {
        rows = await migrateLocalFiles();
    }

    return rows.map(mapDatabaseFile);
}

export async function getFile(id) {
    const rows = await requestFiles({
        select: "id,nombre,hojas,actualizado_en",
        id: `eq.${id}`,
        limit: "1"
    });

    if (!Array.isArray(rows)) {
        throw new Error("Supabase devolvió un archivo con un formato inesperado.");
    }
    return rows.length ? mapDatabaseFile(rows[0]) : undefined;
}

export async function saveFile(updatedFile) {
    const rows = await requestFiles(
        { id: `eq.${updatedFile.id}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
                nombre: updatedFile.name,
                hojas: updatedFile.sheets,
                actualizado_en: new Date().toISOString()
            })
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("No se guardaron los cambios del archivo en Supabase.");
    }
    return mapDatabaseFile(rows[0]);
}

export async function createFile(name, sheets = [createDefaultSheet()]) {
    const rows = await requestFiles(
        {},
        {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
                nombre: name,
                hojas: sheets
            })
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("Supabase no devolvió el archivo recién creado.");
    }
    return mapDatabaseFile(rows[0]);
}

export async function deleteFile(id) {
    const rows = await requestFiles(
        { id: `eq.${id}` },
        {
            method: "DELETE",
            headers: { Prefer: "return=representation" }
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("No se pudo eliminar el archivo en Supabase.");
    }
}

export async function renameFile(id, name) {
    const rows = await requestFiles(
        { id: `eq.${id}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
                nombre: name,
                actualizado_en: new Date().toISOString()
            })
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("No se pudo renombrar el archivo en Supabase.");
    }
    return mapDatabaseFile(rows[0]);
}
