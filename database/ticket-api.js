import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

async function requestTable(table, query, options = {}, accessToken = null) {
    const url = new URL(table, SUPABASE_REST_URL);
    url.search = new URLSearchParams(query);

    const headers = new Headers(options.headers);
    headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");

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

async function requestAuthenticatedTable(table, query, options = {}) {
    const accessToken = await getAccessToken();
    if (!accessToken) {
        throw new Error("La sesión expiró. Inicia sesión nuevamente.");
    }
    return requestTable(table, query, options, accessToken);
}

export async function loadTicketFormOptions() {
    const options = await requestTable("ticket_form_options", {
        select: "id_empleado,nombre_empleado,id_correo,correo_electronico,empleado",
        order: "nombre_empleado.asc,correo_electronico.asc"
    });

    if (!Array.isArray(options)) {
        throw new Error("Supabase devolvió opciones de empleados con un formato inesperado.");
    }
    return options;
}

export async function loadTicketTopics() {
    const topics = await requestTable("ticket_temas_ayuda", {
        select: "nombre",
        order: "nombre.asc"
    });

    if (!Array.isArray(topics)) {
        throw new Error("Supabase devolvió temas de ayuda con un formato inesperado.");
    }
    return topics;
}

export async function createTicketTopic(nombre) {
    const topics = await requestAuthenticatedTable(
        "ticket_temas_ayuda",
        {},
        {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({ nombre })
        }
    );

    if (!Array.isArray(topics) || topics.length !== 1) {
        throw new Error("Supabase no devolvió el tema de ayuda creado.");
    }
    return topics[0];
}

export async function updateTicketTopic(nombreActual, nombre) {
    const topics = await requestAuthenticatedTable(
        "ticket_temas_ayuda",
        { nombre: `eq.${nombreActual}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({ nombre })
        }
    );

    if (!Array.isArray(topics) || topics.length !== 1) {
        throw new Error("Supabase no devolvió el tema de ayuda actualizado.");
    }
    return topics[0];
}

export async function deleteTicketTopic(nombre) {
    const topics = await requestAuthenticatedTable(
        "ticket_temas_ayuda",
        { nombre: `eq.${nombre}` },
        {
            method: "DELETE",
            headers: { Prefer: "return=representation" }
        }
    );

    if (!Array.isArray(topics) || topics.length !== 1) {
        throw new Error("Supabase no devolvió el tema de ayuda eliminado.");
    }
    return topics[0];
}

export async function createTicket(ticket) {
    await requestTable(
        "tickets",
        {},
        {
            method: "POST",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify(ticket)
        }
    );
}

export async function loadTickets() {
    const [tickets, employees, emails] = await Promise.all([
        requestAuthenticatedTable("tickets", {
            select: "id,folio,tema_ayuda,prioridad,detalle,estado,creado_en,cerrado_en,comentario_cierre,notas_ticket,cerrado_por_id,cerrado_por_nombre,nombre_empleadoT,correo_empleadoT",
            order: "creado_en.desc"
        }),
        requestAuthenticatedTable("empleados", {
            select: "id_empleado,nombre_empleado",
            order: "nombre_empleado.asc"
        }),
        requestAuthenticatedTable("correos", {
            select: "id_correo,correo_electronico",
            order: "id_correo.asc"
        })
    ]);

    if (
        !Array.isArray(tickets) ||
        !Array.isArray(employees) ||
        !Array.isArray(emails)
    ) {
        throw new Error("Supabase devolvió tickets o directorio con un formato inesperado.");
    }

    return { tickets, employees, emails };
}

export async function updateTicket(id, changes) {
    const updatedTickets = await requestAuthenticatedTable(
        "tickets",
        { id: `eq.${id}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(changes)
        }
    );

    if (!Array.isArray(updatedTickets) || updatedTickets.length !== 1) {
        throw new Error("Supabase no devolvió el ticket actualizado.");
    }

    return updatedTickets[0];
}
