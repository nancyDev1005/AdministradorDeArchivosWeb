import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const PRINTER_TABLE = "impresoras";
const MONTH_TABLE = "mantenimiento_impresoras_meses";

async function requestTable(table, query, options = {}) {
    const accessToken = await getAccessToken();
    if (!accessToken) {
        throw new Error("La sesión expiró. Inicia sesión nuevamente.");
    }

    const url = new URL(table, SUPABASE_REST_URL);
    url.search = new URLSearchParams(query);
    const headers = new Headers(options.headers);
    headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
    headers.set("Authorization", `Bearer ${accessToken}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");

    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
        const details = await response.text();
        if (response.status === 401 || response.status === 403) {
            throw new Error(
                `Supabase denegó el acceso a ${table}. Revisa los permisos y las políticas RLS. ${details}`
            );
        }
        throw new Error(details || `La consulta a ${table} falló (HTTP ${response.status}).`);
    }

    const responseText = await response.text();
    return responseText ? JSON.parse(responseText) : null;
}

export async function loadPrinters() {
    const printers = await requestTable(PRINTER_TABLE, {
        select: "id_impresora,codigo,responsable,nombre,ip,area",
        order: "id_impresora.asc"
    });
    if (!Array.isArray(printers)) {
        throw new Error("Supabase devolvió impresoras con un formato inesperado.");
    }
    return printers;
}

export async function loadPrinterMaintenance(year) {
    const [printers, completedMonths] = await Promise.all([
        loadPrinters(),
        requestTable(MONTH_TABLE, {
            select: "impresora_id,anio,mes",
            anio: `eq.${year}`,
            order: "mes.asc"
        })
    ]);

    if (!Array.isArray(completedMonths)) {
        throw new Error("Supabase devolvió el mantenimiento de impresoras con un formato inesperado.");
    }

    return { printers, completedMonths };
}

export async function createPrinter(printer) {
    const normalizedPrinter = {
        id_impresora: String(printer.id_impresora ?? "").trim(),
        codigo: String(printer.codigo ?? "").trim(),
        responsable: String(printer.responsable ?? "").trim(),
        nombre: String(printer.nombre ?? "").trim(),
        ip: String(printer.ip ?? "").trim(),
        area: String(printer.area ?? "").trim()
    };
    if (Object.values(normalizedPrinter).some(value => !value)) {
        throw new Error("Completa el ID, código, responsable, nombre, IP y área de la impresora.");
    }

    await requestTable(PRINTER_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(normalizedPrinter)
    });
}

export async function setPrinterMaintenanceMonth(printerId, year, month, completed) {
    if (completed) {
        await requestTable(MONTH_TABLE, {
            on_conflict: "impresora_id,anio,mes"
        }, {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({
                impresora_id: printerId,
                anio: year,
                mes: month
            })
        });
        return;
    }

    await requestTable(MONTH_TABLE, {
        impresora_id: `eq.${printerId}`,
        anio: `eq.${year}`,
        mes: `eq.${month}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
    });
}
