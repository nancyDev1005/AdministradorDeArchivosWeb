import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const accountTables = {
    kaspersky: {
        table: "kaspersky",
        id: "id_kas",
        columns: "id_kas,cuenta_kas,licencia_kas,vencimiento_kas",
        order: "cuenta_kas.asc"
    },
    office: {
        table: "office365",
        id: "id_cuenta",
        columns: "id_cuenta,cuenta",
        order: "id_cuenta.asc"
    },
    email: {
        table: "correos",
        id: "id_correo",
        columns: "id_correo,empleado,empresa,correo_electronico, activo",
        order: "id_correo.asc"
    }
};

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
    if (options.body) headers.set("Content-Type", "application/json");

    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
        const details = await response.text();
        if (response.status === 401 || response.status === 403) {
            throw new Error(
                `Supabase denegó el acceso a ${table}. Revisa las políticas RLS para el usuario autenticado.`
            );
        }

        let message = details;
        try {
            const data = JSON.parse(details);
            message = data.message || data.details || data.hint || details;
        } catch {
            // Supabase may return plain text for errors.
        }
        throw new Error(message || `La consulta a ${table} falló (HTTP ${response.status}).`);
    }

    const responseText = await response.text();
    return responseText ? JSON.parse(responseText) : null;
}

function assertRows(rows, label) {
    if (!Array.isArray(rows)) {
        throw new Error(`Supabase devolvió ${label} con un formato inesperado.`);
    }
    return rows;
}

export async function loadAccountsData() {
    const [kaspersky, office, emails, employees, companies] = await Promise.all([
        requestTable("kaspersky", {
            select: accountTables.kaspersky.columns,
            order: accountTables.kaspersky.order
        }),
        requestTable("office365", {
            select: accountTables.office.columns,
            order: accountTables.office.order
        }),
        requestTable("correos", {
            select: accountTables.email.columns,
            order: accountTables.email.order,
            activo: "eq.true"
        }),
        requestTable("empleados", {
            select: "id_empleado,nombre_empleado,cuentaoffice_empleado,kaspersky_empleado",
            order: "nombre_empleado.asc"
        }),
        requestTable("empresas", {
            select: "id_empresa,nombre_empresa",
            order: "nombre_empresa.asc"
        })
    ]);

    return {
        kaspersky: assertRows(kaspersky, "las cuentas de Kaspersky"),
        office: assertRows(office, "las cuentas de Office 365"),
        emails: assertRows(emails, "los correos electrónicos"),
        employees: assertRows(employees, "los empleados"),
        companies: assertRows(companies, "las empresas")
    };
}

export async function saveAccount(kind, id, values) {
    const config = accountTables[kind];
    if (!config) throw new Error("El tipo de cuenta seleccionado no es válido.");

    const rows = await requestTable(
        config.table,
        id === null ? {} : { [config.id]: `eq.${id}` },
        {
            method: id === null ? "POST" : "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(values)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("Supabase no confirmó el guardado de la cuenta.");
    }
    return rows[0];
}

export async function deleteAccount(kind, account) {
    const config = accountTables[kind];
    if (!config) throw new Error("El tipo de cuenta seleccionado no es válido.");

    if (kind === "office" || kind === "kaspersky") {
        const employeeColumn = kind === "office"
            ? "cuentaoffice_empleado"
            : "kaspersky_empleado";
        const employees = assertRows(await requestTable("empleados", {
            select: "id_empleado",
            [employeeColumn]: `eq.${account[config.id]}`,
            limit: "1"
        }), "las asignaciones de empleados");

        if (employees.length) {
            throw new Error(
                "No se puede eliminar esta cuenta porque está asignada a un empleado. Primero cambia o quita la asignación desde Empleados."
            );
        }
    }

    const rows = await requestTable(
        config.table,
        { [config.id]: `eq.${account[config.id]}` },
        {
            method: "DELETE",
            headers: { Prefer: "return=representation" }
        }
    );
    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error("Supabase no confirmó la eliminación de la cuenta.");
    }
}
