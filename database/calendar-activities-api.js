import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const ACTIVITY_TABLE = "cronograma_actividades_catalogo";
const DATE_TABLE = "cronograma_actividades_fechas";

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

export async function loadCalendarActivities(year) {
    const start = `${year}-01-01`;
    const nextYear = `${year + 1}-01-01`;
    const [activities, dates] = await Promise.all([
        requestTable(ACTIVITY_TABLE, {
            select: "id,actividad,color",
            order: "actividad.asc"
        }),
        requestTable(DATE_TABLE, {
            select: "actividad_id,fecha",
            and: `(fecha.gte.${start},fecha.lt.${nextYear})`,
            order: "fecha.asc"
        })
    ]);

    if (!Array.isArray(activities) || !Array.isArray(dates)) {
        throw new Error("Supabase devolvió actividades del calendario con un formato inesperado.");
    }

    return { activities, dates };
}

export async function createCalendarActivity(activity, color) {
    const normalizedActivity = String(activity ?? "").trim();
    const normalizedColor = String(color ?? "").trim();
    if (
        !normalizedActivity ||
        normalizedActivity.length > 160 ||
        !/^#[0-9a-f]{6}$/i.test(normalizedColor)
    ) {
        throw new Error("Escribe una actividad válida y selecciona un color.");
    }

    const rows = await requestTable(ACTIVITY_TABLE, {}, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
            actividad: normalizedActivity,
            color: normalizedColor
        })
    });
    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("Supabase no devolvió la actividad creada.");
    }
    return rows[0];
}

export async function setCalendarActivityDate(activityId, date, assigned) {
    if (assigned) {
        await requestTable(DATE_TABLE, {
            on_conflict: "actividad_id,fecha"
        }, {
            method: "POST",
            headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
            body: JSON.stringify({
                actividad_id: activityId,
                fecha: date
            })
        });
        return;
    }

    const deleted = await requestTable(DATE_TABLE, {
        actividad_id: `eq.${activityId}`,
        fecha: `eq.${date}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=representation" }
    });
    if (!Array.isArray(deleted) || deleted.length !== 1) {
        throw new Error("No se encontró la fecha asignada para quitarla del calendario.");
    }
}

export async function deleteCalendarActivity(id) {
    const rows = await requestTable(ACTIVITY_TABLE, {
        id: `eq.${id}`
    }, {
        method: "DELETE",
        headers: { Prefer: "return=representation" }
    });
    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("La actividad no se encontró o no se pudo eliminar.");
    }
}
