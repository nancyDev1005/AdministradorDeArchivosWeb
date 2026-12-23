
import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const PRINTER_TABLE = "impresoras";
const MONTH_TABLE = "mantenimiento_impresoras_meses";
const COMPANY_TABLE = "empresas";

const PRINTER_STATES = [
    "en uso",
    "dañada",
    "en mantenimiento",
    "baja"
];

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

    if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(url, { ...options, headers });

    if (!response.ok) {
        const details = await response.text();

        if (response.status === 401 || response.status === 403) {
            throw new Error(
                `Supabase denegó el acceso a ${table}. Revisa los permisos y las políticas RLS. ${details}`
            );
        }

        throw new Error(
            details || `La consulta a ${table} falló (HTTP ${response.status}).`
        );
    }

    const responseText = await response.text();
    return responseText ? JSON.parse(responseText) : null;
}

// Normalizar y validar el estado de una impresora
function normalizePrinterState(state) {
    const normalizedState = String(state ?? "en uso")
        .trim()
        .toLowerCase();

    const finalState = normalizedState || "en uso";

    if (!PRINTER_STATES.includes(finalState)) {
        throw new Error("Selecciona un estado válido para la impresora.");
    }

    return finalState;
}

// Cargar empresas para el select
export async function loadCompanies() {
    const companies = await requestTable(COMPANY_TABLE, {
        select: "id_empresa,nombre_empresa",
        order: "nombre_empresa.asc"
    });

    if (!Array.isArray(companies)) {
        throw new Error("Supabase devolvió empresas con un formato inesperado.");
    }

    return companies;
}

// Cargar únicamente impresoras activas
export async function loadPrinters() {
    const printers = await requestTable(PRINTER_TABLE, {
        select: "id_impresora,codigo,responsable,nombre,modelo,numero_serie,ip,area,fecha_compra,empresa,folio_factura,estado,activa",
        activa: "eq.true",
        order: "id_impresora.asc"
    });

    if (!Array.isArray(printers)) {
        throw new Error("Supabase devolvió impresoras con un formato inesperado.");
    }

    return printers;
}

// Cargar impresoras y mantenimientos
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
        throw new Error(
            "Supabase devolvió el mantenimiento de impresoras con un formato inesperado."
        );
    }

    return { printers, completedMonths };
}

// Registrar impresora
export async function createPrinter(printer) {
    const estado = normalizePrinterState(printer.estado);

    const normalizedPrinter = {
        id_impresora: String(printer.id_impresora ?? "").trim(),
        codigo: String(printer.codigo ?? "").trim(),
        responsable: String(printer.responsable ?? "").trim(),
        nombre: String(printer.nombre ?? "").trim(),
        modelo: String(printer.modelo ?? "").trim() || null,
        numero_serie: String(printer.numero_serie ?? "").trim() || null,
        ip: String(printer.ip ?? "").trim(),
        empresa: String(printer.empresa ?? "").trim(),
        area: String(printer.area ?? "").trim(),
        fecha_compra: String(printer.fecha_compra ?? "").trim() || null,
        folio_factura: String(printer.folio_factura ?? "").trim(),
        estado,
        activa: estado !== "baja"
    };

    if ([
        normalizedPrinter.id_impresora,
        normalizedPrinter.codigo,
        normalizedPrinter.responsable,
        normalizedPrinter.nombre,
        normalizedPrinter.ip,
        normalizedPrinter.empresa,
        normalizedPrinter.area,
        normalizedPrinter.fecha_compra,
        normalizedPrinter.folio_factura
    ].some(value => !value)) {
        throw new Error(
            "Completa todos los campos obligatorios de la impresora."
        );
    }

    await requestTable(PRINTER_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(normalizedPrinter)
    });
}

// Actualizar impresora
export async function updatePrinter(printerId, printer) {
    const estado = normalizePrinterState(printer.estado);

    const normalizedPrinter = {
        codigo: String(printer.codigo ?? "").trim(),
        responsable: String(printer.responsable ?? "").trim(),
        nombre: String(printer.nombre ?? "").trim(),
        modelo: String(printer.modelo ?? "").trim() || null,
        numero_serie: String(printer.numero_serie ?? "").trim() || null,
        ip: String(printer.ip ?? "").trim(),
        empresa: String(printer.empresa ?? "").trim(),
        area: String(printer.area ?? "").trim(),
        fecha_compra: String(printer.fecha_compra ?? "").trim() || null,
        folio_factura: String(printer.folio_factura ?? "").trim(),
        estado,
        activa: estado !== "baja"
    };

    if ([
        normalizedPrinter.codigo,
        normalizedPrinter.responsable,
        normalizedPrinter.nombre,
        normalizedPrinter.ip,
        normalizedPrinter.empresa,
        normalizedPrinter.area,
        normalizedPrinter.folio_factura
    ].some(value => !value)) {
        throw new Error(
            "Completa el código, responsable, nombre, IP, empresa, área y folio de la impresora."
        );
    }

    const printers = await requestTable(
        PRINTER_TABLE,
        { id_impresora: `eq.${printerId}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(normalizedPrinter)
        }
    );

    if (!Array.isArray(printers) || printers.length !== 1) {
        throw new Error(
            "No se actualizó la impresora. Revisa que exista y que RLS permita actualizarla."
        );
    }

    return printers[0];
}

export async function setPrinterMaintenanceMonth(
    printerId,
    year,
    month,
    completed
) {
    if (completed) {
        await requestTable(MONTH_TABLE, {
            on_conflict: "impresora_id,anio,mes"
        }, {
            method: "POST",
            headers: {
                Prefer: "resolution=merge-duplicates,return=minimal"
            },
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
