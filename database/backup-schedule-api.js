import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const EQUIPMENT_TABLE = "cronograma_respaldos_equipos";
const MONTH_TABLE = "cronograma_respaldos_meses";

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

export async function loadBackupSchedule(year) {
    const [devices, completedWeeks] = await Promise.all([
        requestTable(EQUIPMENT_TABLE, {
            select: "id_equipo,dispositivo,ip",
            order: "id_equipo.asc"
        }),
        requestTable(MONTH_TABLE, {
            select: "equipo_id,anio,mes,semana",
            anio: `eq.${year}`,
            order: "mes.asc,semana.asc"
        })
    ]);

    if (!Array.isArray(devices) || !Array.isArray(completedWeeks)) {
        throw new Error("Supabase devolvió el cronograma de respaldos con un formato inesperado.");
    }

    return { devices, completedWeeks };
}

export async function createBackupDevice(device) {
    const normalizedDevice = {
        id_equipo: String(device.id_equipo ?? "").trim(),
        dispositivo: String(device.dispositivo ?? "").trim(),
        ip: String(device.ip ?? "").trim()
    };
    if (!normalizedDevice.id_equipo || !normalizedDevice.dispositivo || !normalizedDevice.ip) {
        throw new Error("Completa el ID, el dispositivo y la IP.");
    }

    await requestTable(EQUIPMENT_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(normalizedDevice)
    });
}

export async function updateBackupDevice(deviceId, device) {
    const normalizedDevice = {
        dispositivo: String(device.dispositivo ?? "").trim(),
        ip: String(device.ip ?? "").trim()
    };

    if (!normalizedDevice.dispositivo || !normalizedDevice.ip) {
        throw new Error("Completa el dispositivo y la IP.");
    }

    await requestTable(EQUIPMENT_TABLE, {
        id_equipo: `eq.${deviceId}`
    }, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(normalizedDevice)
    });
}

export async function deleteBackupDevice(deviceId) {
    await requestTable(EQUIPMENT_TABLE, {
        id_equipo: `eq.${deviceId}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
    });
}

export async function setBackupWeek(deviceId, year, month, week, completed) {
    if (completed) {
        await requestTable(MONTH_TABLE, {
            on_conflict: "equipo_id,anio,mes,semana"
        }, {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({
                equipo_id: deviceId,
                anio: year,
                mes: month,
                semana: week
            })
        });
        return;
    }

    await requestTable(MONTH_TABLE, {
        equipo_id: `eq.${deviceId}`,
        anio: `eq.${year}`,
        mes: `eq.${month}`,
        semana: `eq.${week}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
    });
}

export async function clearBackupWeeks(year) {
    await requestTable(MONTH_TABLE, {
        anio: `eq.${year}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
    });
}