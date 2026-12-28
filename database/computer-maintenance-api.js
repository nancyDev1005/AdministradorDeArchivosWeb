import { getAccessToken } from "./auth.js";
import { loadEquipmentMaintenanceData } from "./equipment-api.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const MONTH_TABLE = "mantenimiento_equipos_computo_meses";

export async function loadComputerEquipment() {
    const { equipment, employees } = await loadEquipmentMaintenanceData();
    const employeesById = new Map(employees.map(employee => [
        String(employee.id_empleado),
        employee
    ]));

    return equipment
        .filter(item => !/(impresor|printer|multifuncional|copiadora)/i.test(String(item.tipo_equipo ?? "")))
        .map(item => {
            const employee = employeesById.get(String(item.responsable_equipo));
            return {
                id_equipo: item.id_equipo,
                etiqueta: item.etiqueta_equipo,
                responsable: employee?.nombre_empleado || "Sin asignar",
                cargo: employee?.cargo_empleado || "Sin cargo asignado",
                area: employee?.area_empleado || "Sin área asignada"
            };
        });
}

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

export async function loadComputerMaintenanceSchedule(year) {
    const [computerEquipment, scheduledMonths] = await Promise.all([
        loadComputerEquipment(),
        requestTable(MONTH_TABLE, {
            select: "equipo_id,anio,mes,aplicado_en",
            anio: `eq.${year}`,
            order: "mes.asc"
        })
    ]);

    if (!Array.isArray(scheduledMonths)) {
        throw new Error("Supabase devolvió la programación de mantenimiento con un formato inesperado.");
    }

    const equipmentIds = new Set(computerEquipment.map(item => String(item.id_equipo)));

    return {
        equipment: computerEquipment,
        scheduledMonths: scheduledMonths.filter(item => equipmentIds.has(String(item.equipo_id)))
    };
}

export async function setComputerMaintenanceMonth(equipmentId, year, month, status, enabled) {
    if (status === "programado" && enabled) {
        await requestTable(MONTH_TABLE, {
            on_conflict: "equipo_id,anio,mes"
        }, {
            method: "POST",
            headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
            body: JSON.stringify({
                equipo_id: String(equipmentId),
                anio: year,
                mes: month
            })
        });
        return;
    }

    const filters = {
        equipo_id: `eq.${equipmentId}`,
        anio: `eq.${year}`,
        mes: `eq.${month}`
    };

    if (status === "programado") {
        const deleted = await requestTable(MONTH_TABLE, {
            ...filters,
            aplicado_en: "is.null"
        }, {
            method: "DELETE",
            headers: { Prefer: "return=representation" }
        });
        if (!Array.isArray(deleted) || deleted.length !== 1) {
            throw new Error("No se puede quitar la programación mientras el mantenimiento esté aplicado. Desmarca primero «Aplicado».");
        }
        return;
    }

    if (status !== "aplicado") {
        throw new Error("El estado de mantenimiento no es válido.");
    }

    const updated = await requestTable(MONTH_TABLE, filters, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
            aplicado_en: enabled ? new Date().toISOString() : null
        })
    });
    if (!Array.isArray(updated) || updated.length !== 1) {
        throw new Error("Programa el mantenimiento antes de marcarlo como aplicado.");
    }
}

export async function clearComputerMaintenanceMonths(year) {
    await requestTable(MONTH_TABLE, {
        anio: `eq.${year}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
    });
}