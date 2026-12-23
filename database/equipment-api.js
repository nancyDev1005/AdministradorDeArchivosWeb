import { getAccessToken } from "./auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const equipmentColumns = [
    "id_equipo",
    "empresa_equipo",
    "responsable_equipo",
    "tipo_equipo",
    "marca_equipo",
    "modelo_equipo",
    "nombre_equipo",
    "serie_equipo",
    "tarjetamadre_equipo",
    "ram_equipo",
    "disco_equipo",
    "monitor1_equipo",
    "monitor2_equipo",
    "marca_teclado",
    "marca_mouse",
    "nobreak_equipo",
    "windowsversion_equipo",
    "licenciaWindows_equipo",
    "etiqueta_equipo",
    "estado_equipo"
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
    if (options.body) headers.set("Content-Type", "application/json");

    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
        const details = await response.text();
        if (response.status === 401 || response.status === 403) {
            throw new Error(
                `Supabase denegó el acceso a ${table}. Revisa las políticas RLS para el usuario autenticado.`
            );
        }
        throw new Error(
            details || `La consulta a ${table} falló (HTTP ${response.status}).`
        );
    }

    const responseText = await response.text();
    return responseText ? JSON.parse(responseText) : null;
}

function addOfficeAccountDetails(employees, accounts) {
    const accountsById = new Map(accounts.map(account => [
        String(account.id_cuenta).trim(),
        account.cuenta
    ]));

    return employees.map(employee => {
        const accountId = employee.cuentaoffice_empleado == null
            ? ""
            : String(employee.cuentaoffice_empleado).trim();
        const accountName = String(accountsById.get(accountId) ?? "").trim();
        const kasperskyAccount = String(employee.kaspersky?.cuenta_kas ?? "").trim();
        const kasperskyLicense = String(employee.kaspersky?.licencia_kas ?? "").trim();

        return {
            ...employee,
            cuentaoffice: accountName,
            cuentaofficeDisplay: accountName || (
                accountId
                    ? `No se encontró cuenta para el ID ${accountId}`
                    : "Sin cuenta asignada"
            ),
            kasperskyDisplay: `${kasperskyAccount || "Sin cuenta asignada"} · Licencia: ${
                kasperskyLicense || "Sin licencia asignada"
            }`
        };
    });
}

async function loadEmployeesWithOfficeAccounts() {
    const employees = await requestTable("empleados", {
        select: [
            "id_empleado,nombre_empleado,area_empleado,cargo_empleado",
            "cuentaoffice_empleado,kaspersky_empleado,estado,fecha_baja",
            "kaspersky(id_kas,cuenta_kas,licencia_kas,vencimiento_kas)"
        ].join(","),
        order: "nombre_empleado.asc"
    });

    if (!Array.isArray(employees)) {
        throw new Error("Supabase devolvió empleados con un formato inesperado.");
    }

    const accountIds = [...new Set(employees
        .map(employee => employee.cuentaoffice_empleado)
        .filter(id => id !== null && id !== undefined && String(id).trim() !== "")
        .map(id => String(id).trim()))];
    const accounts = accountIds.length
        ? await requestTable("office365", {
            select: "id_cuenta,cuenta",
            id_cuenta: `in.(${accountIds.join(",")})`
        })
        : [];

    if (!Array.isArray(accounts)) {
        throw new Error("Supabase devolvió cuentas de Office 365 con un formato inesperado.");
    }

    return addOfficeAccountDetails(employees, accounts);
}

export async function loadEquipmentData() {
    const [equipment, companies, employees] = await Promise.all([
        requestTable("equipos", {
            select: equipmentColumns.join(","),
            order: "id_equipo.asc"
        }),
        requestTable("empresas", {
            select: "id_empresa,nombre_empresa",
            order: "nombre_empresa.asc"
        }),
        loadEmployeesWithOfficeAccounts()
    ]);

    if (
        !Array.isArray(equipment) ||
        !Array.isArray(companies)
    ) {
        throw new Error("Supabase devolvió datos con un formato inesperado.");
    }

    return {
        equipment,
        companies,
        employees
    };
}

export async function loadEquipmentMaintenanceData() {
    const [equipment, employees] = await Promise.all([
        requestTable("equipos", {
            select: "id_equipo,etiqueta_equipo,responsable_equipo,tipo_equipo",
            order: "id_equipo.asc"
        }),
        requestTable("empleados", {
            select: "id_empleado,nombre_empleado,cargo_empleado,area_empleado",
            order: "nombre_empleado.asc"
        })
    ]);

    if (!Array.isArray(equipment) || !Array.isArray(employees)) {
        throw new Error("Supabase devolvió datos de mantenimiento de equipos con un formato inesperado.");
    }

    return { equipment, employees };
}

export async function loadEmployeeDirectoryData() {
    const [employees, companies, emails, officeAccounts, kasperskyAccounts, equipment, bajas] = await Promise.all([
        requestTable("empleados", {
            select: [
                "id_empleado,nombre_empleado,area_empleado,cargo_empleado",
                "cuentaoffice_empleado,kaspersky_empleado,estado,fecha_baja",
                "kaspersky(id_kas,cuenta_kas,licencia_kas,vencimiento_kas)"
            ].join(","),
            order: "nombre_empleado.asc"
        }),
        requestTable("empresas", {
            select: "id_empresa,nombre_empresa",
            order: "nombre_empresa.asc"
        }),
        requestTable("correos", {
            select: "id_correo,empleado,empresa,correo_electronico",
            order: "id_correo.asc"
        }),
        requestTable("office365", {
            select: "id_cuenta,cuenta",
            order: "id_cuenta.asc"
        }),
        requestTable("kaspersky", {
            select: "id_kas,cuenta_kas,licencia_kas,vencimiento_kas",
            order: "cuenta_kas.asc"
        }),
        requestTable("equipos", {
            select: "id_equipo,nombre_equipo,responsable_equipo,estado_equipo",
            order: "id_equipo.asc"
        }),
        requestTable("bajas_empleado", { select: "*" })
    ]);

    if (
        !Array.isArray(employees) ||
        !Array.isArray(companies) ||
        !Array.isArray(emails) ||
        !Array.isArray(officeAccounts) ||
        !Array.isArray(kasperskyAccounts) ||
        !Array.isArray(equipment)
    ) {
        throw new Error("Supabase devolvió datos del directorio con un formato inesperado.");
    }

    return {
        employees: addOfficeAccountDetails(employees, officeAccounts),
        companies,
        emails,
        officeAccounts,
        kasperskyAccounts,
        equipment,
        bajas
    };
}

export async function loadActivitiesData() {
    const employeeIds = [6, 17];
    const [activities, companies, employees] = await Promise.all([
        requestTable("actividades", {
            select: "id_actividad,empresa,actividad,responsable,nota_actividad,status,urgente,prioridad,fecha_finalizacion,oculta_historial",
            order: "id_actividad.asc"
        }),
        requestTable("empresas", {
            select: "id_empresa,nombre_empresa",
            order: "nombre_empresa.asc"
        }),
        requestTable("empleados", {
            select: "id_empleado,nombre_empleado",
            id_empleado: `in.(${employeeIds.join(",")})`,
            order: "nombre_empleado.asc"
        })
    ]);

    if (
        !Array.isArray(activities) ||
        !Array.isArray(companies) ||
        !Array.isArray(employees)
    ) {
        throw new Error("Supabase devolvió datos de actividades con un formato inesperado.");
    }

    return { activities, companies, employees };
}

export async function darDeBaja(id, fecha, motivo) {
    await requestTable("rpc/dar_de_baja", {}, {
        method: "POST",
        body: JSON.stringify({ p_id: String(id), p_fecha: fecha, p_motivo: motivo })
    });
}

export async function actualizarBaja(id, pasos) {
    await requestTable("rpc/actualizar_baja", {}, {
        method: "POST",
        body: JSON.stringify({ p_id: String(id), ...pasos })
    });
}

export async function reactivarEmpleado(datos) {
    await requestTable("rpc/reactivar_empleado", {}, {
        method: "POST",
        body: JSON.stringify(datos)
    });
}

export async function updateEmployee(id, changes) {
    const rows = await requestTable(
        "empleados",
        { id_empleado: `eq.${id}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(changes)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error(
            "No se actualizó el empleado. Revisa que exista y que RLS permita actualizarlo."
        );
    }

    return rows[0];
}

export async function createEmployee(employee) {
    const rows = await requestTable(
        "empleados",
        {},
        {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(employee)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error(
            "No se creó el empleado. Revisa que Supabase permita insertar registros y que el ID se genere automáticamente."
        );
    }

    return rows[0];
}

export async function updateEquipment(id, changes) {
    const rows = await requestTable(
        "equipos",
        { id_equipo: `eq.${id}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(changes)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error(
            "No se actualizó el equipo. Revisa que exista y que RLS permita actualizarlo."
        );
    }

    return rows[0];
}

export async function updateActivity(id, changes) {
    const rows = await requestTable(
        "actividades",
        { id_actividad: `eq.${id}` },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(changes)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error(
            "No se actualizó la actividad. Revisa que exista y que RLS permita actualizarla."
        );
    }

    return rows[0];
}

export async function createActivity(activity) {
    const rows = await requestTable(
        "actividades",
        {},
        {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(activity)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error(
            "No se creó la actividad. Revisa los datos y que RLS permita insertar registros."
        );
    }

    return rows[0];
}

export async function hideFinalizedActivities(ids) {
    if (!Array.isArray(ids) || !ids.length) return [];

    const rows = await requestTable(
        "actividades",
        {
            id_actividad: `in.(${ids.join(",")})`,
            status: "eq.Finalizado"
        },
        {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({ oculta_historial: true })
        }
    );

    if (!Array.isArray(rows)) {
        throw new Error("Supabase devolvió un resultado inválido al ocultar el historial.");
    }

    return rows;
}

export async function createEquipment(equipment) {
    const rows = await requestTable(
        "equipos",
        {},
        {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(equipment)
        }
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
        throw new Error(
            "No se creó el equipo. Revisa que Supabase permita insertar registros y que el ID se genere automáticamente."
        );
    }

    return rows[0];
}