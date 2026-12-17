import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "../database/supabase-config.js";
import { getAccessToken } from "../database/auth.js";

const employeeFields = [
    ["id_empleado", "ID"],
    ["nombre_empleado", "Nombre"],
    ["area_empleado", "Área"],
    ["cargo_empleado", "Cargo"],
    ["cuentaoffice_empleado", "Cuenta Office"],
    ["kaspersky", "Kaspersky"]
];

const tableBody = document.getElementById("employeesTableBody");
const statusMessage = document.getElementById("employeesStatus");
const errorMessage = document.getElementById("employeesError");
const employeeCount = document.getElementById("employeeCount");
const searchInput = document.getElementById("employeeSearch");
const emptyTitle = document.querySelector("#employeesEmpty h5");
const emptyDescription = document.querySelector("#employeesEmpty p");
let employees = [];

function displayValue(value) {
    return value === null || value === undefined || value === ""
        ? "—"
        : String(value);
}

function renderEmployees(search = "") {
    const query = search.trim().toLocaleLowerCase();
    const filteredEmployees = employees.filter(employee =>
        employeeFields.some(([field]) =>
            displayValue(employee[field]).toLocaleLowerCase().includes(query)
        )
    );

    tableBody.replaceChildren();

    filteredEmployees.forEach(employee => {
        const row = document.createElement("tr");

        employeeFields.forEach(([field, label]) => {
            const cell = document.createElement("td");
            cell.dataset.label = label;
            cell.textContent = displayValue(employee[field]);
            row.appendChild(cell);
        });

        tableBody.appendChild(row);
    });

    employeeCount.textContent =
        `${filteredEmployees.length} ${filteredEmployees.length === 1 ? "empleado" : "empleados"}`;
    emptyTitle.textContent = query
        ? "No hay coincidencias"
        : "No hay empleados visibles";
    emptyDescription.textContent = query
        ? "Prueba con otro término de búsqueda."
        : "Si la tabla tiene registros, revisa el permiso SELECT de RLS y que la configuración apunte al proyecto correcto.";
    document.getElementById("employeesEmpty").classList.toggle(
        "d-none",
        filteredEmployees.length > 0
    );
}

function getErrorMessage(response, details) {
    if (response.status === 401 || response.status === 403) {
        return "Supabase rechazó el acceso. Revisa las políticas RLS y confirma que permitan consultar esta tabla con la sesión actual.";
    }

    if (response.status === 404) {
        return "No se encontró la tabla empleados. Confirma el nombre y que esté expuesta en la Data API de Supabase.";
    }

    return details || `La consulta a Supabase falló (HTTP ${response.status}).`;
}

async function loadEmployees() {
    statusMessage.hidden = false;
    statusMessage.textContent = "Cargando empleados…";
    errorMessage.hidden = true;

    const url = new URL("empleados", SUPABASE_REST_URL);
    url.search = new URLSearchParams({
        select: employeeFields.map(([field]) => field).join(","),
        order: "nombre_empleado.asc"
    });

    try {
        const accessToken = await getAccessToken();
        if (!accessToken) {
            throw new Error("La sesión expiró. Inicia sesión nuevamente.");
        }

        const response = await fetch(url, {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`
            }
        });

        if (!response.ok) {
            const details = await response.text();
            throw new Error(getErrorMessage(response, details));
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
            throw new Error("Supabase devolvió una respuesta inesperada para empleados.");
        }

        employees = data;
        renderEmployees(searchInput.value);
        statusMessage.hidden = true;
    } catch (error) {
        console.error("No se pudieron cargar los empleados desde Supabase.", error);
        statusMessage.hidden = true;
        errorMessage.textContent = error instanceof TypeError
            ? "No se pudo conectar con Supabase. Revisa la URL, la clave, la conexión y la configuración CORS del proyecto."
            : error.message;
        errorMessage.hidden = false;
    }
}

searchInput.addEventListener("input", () => {
    renderEmployees(searchInput.value);
});

document.getElementById("reloadEmployees").addEventListener("click", loadEmployees);

loadEmployees();
