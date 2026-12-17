import { loadEquipmentData } from "../database/equipment-api.js";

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
const companyFilter = document.getElementById("companyFilter");
const emptyTitle = document.querySelector("#employeesEmpty h5");
const emptyDescription = document.querySelector("#employeesEmpty p");
let employees = [];
let companies = [];
let equipmentRows = [];
let employeeCompanies = new Map();

function displayValue(value) {
    return value === null || value === undefined || value === ""
        ? "—"
        : String(value);
}

function renderEmployees(search = searchInput.value) {
    const query = search.trim().toLocaleLowerCase();
    const companyId = companyFilter.value;
    const filteredEmployees = employees.filter(employee => {
        const matchesSearch = employeeFields.some(([field]) =>
            displayValue(employee[field]).toLocaleLowerCase().includes(query)
        )
        const matchesCompany = !companyId
            || employeeCompanies.get(String(employee.id_empleado))?.has(companyId);
        return matchesSearch && matchesCompany;
    });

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
        : companyId
            ? "No hay empleados en esta empresa"
            : "No hay empleados visibles";
    emptyDescription.textContent = query || companyId
        ? "Prueba con otro término o selecciona otra empresa."
        : "Si la tabla tiene registros, revisa el permiso SELECT de RLS y que la configuración apunte al proyecto correcto.";
    document.getElementById("employeesEmpty").classList.toggle(
        "d-none",
        filteredEmployees.length > 0
    );
}

function populateCompanyFilter() {
    const selected = companyFilter.value;
    companyFilter.replaceChildren(new Option("Todas las empresas", ""));
    companies.forEach(company => {
        companyFilter.add(new Option(
            company.nombre_empresa,
            String(company.id_empresa)
        ));
    });
    companyFilter.value = companies.some(
        company => String(company.id_empresa) === selected
    ) ? selected : "";
}

function mapEmployeeCompanies() {
    employeeCompanies = new Map();
    equipmentRows.forEach(equipment => {
        if (
            equipment.responsable_equipo === null ||
            equipment.responsable_equipo === undefined ||
            equipment.empresa_equipo === null ||
            equipment.empresa_equipo === undefined
        ) {
            return;
        }

        const employeeId = String(equipment.responsable_equipo);
        const companyIds = employeeCompanies.get(employeeId) || new Set();
        companyIds.add(String(equipment.empresa_equipo));
        employeeCompanies.set(employeeId, companyIds);
    });
}

async function loadEmployees() {
    statusMessage.hidden = false;
    statusMessage.textContent = "Cargando empleados…";
    errorMessage.hidden = true;

    try {
        const data = await loadEquipmentData();
        employees = data.employees;
        companies = data.companies;
        equipmentRows = data.equipment;
        mapEmployeeCompanies();
        populateCompanyFilter();
        renderEmployees();
        statusMessage.hidden = true;
    } catch (error) {
        console.error("No se pudieron cargar empleados y empresas desde Supabase.", error);
        statusMessage.hidden = true;
        errorMessage.textContent = error instanceof TypeError
            ? "No se pudo conectar con Supabase. Revisa la conexión y las políticas RLS de empleados, empresas y equipos."
            : error.message;
        errorMessage.hidden = false;
    }
}

searchInput.addEventListener("input", () => {
    renderEmployees(searchInput.value);
});

companyFilter.addEventListener("change", () => {
    renderEmployees();
});

document.getElementById("reloadEmployees").addEventListener("click", loadEmployees);

loadEmployees();
