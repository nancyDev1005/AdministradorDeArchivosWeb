import { getAccessToken } from "./auth.js";
import { loadComputerEquipment } from "./computer-maintenance-api.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const LOG_TABLE = "bitacora_mantenimiento_computo";
const STATUS_OPTIONS = {
    cpu: ["revisado", "no_revisado"],
    teclado: ["revisado", "no_revisado"],
    mouse: ["revisado", "no_revisado"],
    pantalla: ["revisado", "no_revisado"],
    nobreak: ["ok", "no_tiene"],
    sistema_operativo: ["ok", "no_tiene"],
    depuracion_so: ["aplicado"],
    office: ["activado"],
    antivirus: ["activado"]
};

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

export async function loadComputerMaintenanceLog() {
    const [equipment, logs] = await Promise.all([
        loadComputerEquipment(),
        requestTable(LOG_TABLE, {
            select: "id,equipo_id,fecha,cpu,teclado,mouse,pantalla,nobreak,sistema_operativo,depuracion_so,office,antivirus,observaciones,creado_en",
            order: "equipo_id.asc,fecha.asc,id.asc"
        })
    ]);

    if (!Array.isArray(logs)) {
        throw new Error("Supabase devolvió la bitácora de mantenimiento con un formato inesperado.");
    }

    const equipmentById = new Map(equipment.map(item => [
        String(item.id_equipo),
        item
    ]));

    return {
        equipment,
        records: logs
            .sort((first, second) =>
                String(first.equipo_id).localeCompare(String(second.equipo_id), undefined, { numeric: true }) ||
                String(first.fecha).localeCompare(String(second.fecha)) ||
                String(first.id).localeCompare(String(second.id), undefined, { numeric: true })
            )
            .map(log => ({
                ...log,
                ...(equipmentById.get(String(log.equipo_id)) || {
                    etiqueta: "Equipo no disponible",
                    responsable: "Sin asignar",
                    cargo: "Sin cargo asignado",
                    area: "Sin área asignada"
                })
            }))
    };
}

export async function createComputerMaintenanceLog(log) {
    const equipmentId = String(log.equipo_id ?? "").trim();
    const date = String(log.fecha ?? "").trim();
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (!equipmentId || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
        throw new Error("Selecciona un equipo y una fecha válida para el mantenimiento.");
    }

    const normalizedLog = {
        equipo_id: equipmentId,
        fecha: date,
        observaciones: String(log.observaciones ?? "").trim() || null
    };
    if (normalizedLog.observaciones?.length > 2000) {
        throw new Error("Las observaciones no pueden exceder 2000 caracteres.");
    }

    for (const [field, allowedValues] of Object.entries(STATUS_OPTIONS)) {
        const value = String(log[field] ?? "").trim();
        if (value && !allowedValues.includes(value)) {
            throw new Error(`El estado de ${field.replace(/_/g, " ")} no es válido.`);
        }
        normalizedLog[field] = value || null;
    }

    const rows = await requestTable(LOG_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(normalizedLog)
    });

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("No se guardó el mantenimiento. Revisa que Supabase permita insertar registros.");
    }

    return rows[0];
}

