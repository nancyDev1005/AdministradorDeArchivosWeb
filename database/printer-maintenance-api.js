import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const PRINTER_TABLE = "impresoras";
const MAINTENANCE_TABLE = "mantenimientos_impresoras";
const COMPANY_TABLE = "empresas";

const TONER_TABLE = "toneres";
const TONER_CHANGE_TABLE = "cambios_toner";

const PRINTER_STATES = [
    "en uso",
    "dañada",
    "en mantenimiento",
    "baja"
];

async function requestTable(table, query = {}, options = {}) {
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

// ---------------------------------------------------------
// IMPRESORAS
// ---------------------------------------------------------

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

export async function loadPrinterMaintenance(year) {
    const query = {
        select: "id,impresora_id,fecha,tipo,detalle,costo,impresoras(codigo,nombre,area,responsable)",
        order: "fecha.desc,id.desc"
    };

    if (year) {
        query.and = `(fecha.gte.${year}-01-01,fecha.lte.${year}-12-31)`;
    }

    const [printers, records] = await Promise.all([
        loadPrinters(),
        requestTable(MAINTENANCE_TABLE, query)
    ]);

    if (!Array.isArray(records)) {
        throw new Error(
            "Supabase devolvió el mantenimiento de impresoras con un formato inesperado."
        );
    }

    return { printers, records };
}


export async function createPrinter(printer) {
    const estado = normalizePrinterState(printer.estado);

    const normalizedPrinter = {
        codigo: String(printer.codigo ?? "").trim(),
        responsable: String(printer.responsable ?? "").trim(),
        nombre: String(printer.nombre ?? "").trim(),
        modelo: String(printer.modelo ?? "").trim() || null,
        numero_serie: String(printer.numero_serie ?? "").trim() || null,
        ip: String(printer.ip ?? "").trim(),
        empresa: Number(printer.empresa),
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
        normalizedPrinter.area,
        normalizedPrinter.fecha_compra,
        normalizedPrinter.folio_factura
    ].some(value => !value)) {
        throw new Error(
            "Completa todos los campos obligatorios de la impresora."
        );
    }

    if (!Number.isInteger(normalizedPrinter.empresa)) {
        throw new Error("Selecciona una empresa válida.");
    }

    await requestTable(PRINTER_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(normalizedPrinter)
    });
}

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

export async function createPrinterMaintenance({ impresora_id, fecha, tipo, detalle, costo }) {
    const record = {
        impresora_id: Number(impresora_id),
        fecha: String(fecha ?? "").trim(),
        tipo: String(tipo ?? "").trim(),
        detalle: String(detalle ?? "").trim(),
        costo: String(costo ?? "").trim() === "" ? null : Number(costo)
    };

    if (
        !Number.isInteger(record.impresora_id) ||
        record.impresora_id <= 0 ||
        !record.fecha ||
        !record.tipo ||
        !record.detalle
    ) {
        throw new Error("Completa la impresora, la fecha, el tipo y el detalle.");
    }

    

    if (record.costo !== null && (!Number.isFinite(record.costo) || record.costo < 0)) {
        throw new Error("El costo debe ser un número igual o mayor que cero.");
    }

    await requestTable(MAINTENANCE_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(record)
    });
}

export async function deletePrinterMaintenance(id) {
    await requestTable(MAINTENANCE_TABLE, { id: `eq.${id}` }, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
    });
}

// ---------------------------------------------------------
// INVENTARIO DE TÓNERES
// ---------------------------------------------------------

export async function loadToners() {
    const toners = await requestTable(TONER_TABLE, {
        select: "id_toner,modelo,descripcion,stock,activo,created_at",
        activo: "eq.true",
        order: "modelo.asc"
    });

    if (!Array.isArray(toners)) {
        throw new Error("Supabase devolvió los tóneres con un formato inesperado.");
    }

    return toners;
}

export async function createToner({ modelo, descripcion }) {
    const normalizedModel = String(modelo ?? "").trim();
    const normalizedDescription = String(descripcion ?? "").trim();

    if (!normalizedModel) {
        throw new Error("Escribe el modelo del tóner.");
    }

    const result = await requestTable(TONER_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
            modelo: normalizedModel,
            descripcion: normalizedDescription || null
        })
    });

    if (!Array.isArray(result) || result.length !== 1) {
        throw new Error("No se pudo registrar el modelo de tóner.");
    }

    return result[0];
}

export async function updateToner(idToner, { modelo, descripcion }) {
    const normalizedModel = String(modelo ?? "").trim();
    const normalizedDescription = String(descripcion ?? "").trim();

    if (!normalizedModel) {
        throw new Error("Escribe el modelo del tóner.");
    }

    const result = await requestTable(TONER_TABLE, { id_toner: `eq.${Number(idToner)}` }, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
            modelo: normalizedModel,
            descripcion: normalizedDescription || null
        })
    });

    if (!Array.isArray(result) || result.length !== 1) {
        throw new Error("No se pudo actualizar el tóner. Revisa la política UPDATE de la tabla toneres.");
    }

    return result[0];
}

export async function addTonerStock(idToner, cantidad, observaciones = null) {
    const tonerId = Number(idToner);
    const quantity = Number(cantidad);

    if (!Number.isInteger(tonerId) || tonerId <= 0) {
        throw new Error("Selecciona un modelo de tóner válido.");
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new Error("La cantidad debe ser un número entero mayor que cero.");
    }

    return requestTable("rpc/agregar_stock_toner", {}, {
        method: "POST",
        body: JSON.stringify({
            p_id_toner: tonerId,
            p_cantidad: quantity,
            p_observaciones: String(observaciones ?? "").trim() || null
        })
    });
}

// ---------------------------------------------------------
// CAMBIOS E HISTORIAL DE TÓNER
// ---------------------------------------------------------

export async function loadTonerHistory(printerId) {
    const history = await requestTable(TONER_CHANGE_TABLE, {
        select: "id_cambio,id_impresora,id_toner,fecha_cambio,contador_impresiones,observaciones,created_at,toneres(modelo)",
        ...(printerId && { id_impresora: `eq.${printerId}` }),
        order: "fecha_cambio.desc,created_at.desc"
    });

    if (!Array.isArray(history)) {
        throw new Error("No se pudo cargar el historial de cambios de tóner.");
    }

    return history;
}


export async function registerTonerChange({
    id_impresora,
    id_toner,
    fecha_cambio,
    contador_impresiones,
    observaciones
}) {
    const printerId = Number(id_impresora);
    const tonerId = Number(id_toner);
    const counter = Number(contador_impresiones);
    const changeDate = String(fecha_cambio ?? "").trim();

    if (!Number.isSafeInteger(printerId) || printerId <= 0) {
        throw new Error("No se identificó una impresora válida.");
    }

    if (!Number.isInteger(tonerId) || tonerId <= 0) {
        throw new Error("Selecciona un modelo de tóner válido.");
    }

    if (!changeDate) {
        throw new Error("Selecciona la fecha del cambio.");
    }

    if (!Number.isSafeInteger(counter) || counter < 0) {
        throw new Error(
            "El contador de impresiones debe ser un número entero igual o mayor que cero."
        );
    }

    return requestTable("rpc/registrar_cambio_toner", {}, {
        method: "POST",
        body: JSON.stringify({
            p_id_impresora: printerId,
            p_id_toner: tonerId,
            p_fecha_cambio: changeDate,
            p_contador_impresiones: counter,
            p_observaciones: String(observaciones ?? "").trim() || null
        })
    });
}
