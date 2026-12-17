import { loadEmployeeDirectoryData } from "../database/equipment-api.js";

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
let employeeEmails = [];

function displayValue(value) {
    return value === null || value === undefined || value === ""
        ? "—"
        : String(value);
}

function renderEmployees(search = searchInput.value) {
    const query = search.trim().toLocaleLowerCase();
    const companyId = companyFilter.value;
    const filteredEmployees = employees.filter(employee => {
        const matchingEmails = getEmployeeEmails(employee, companyId);
        const matchesSearch = employeeFields.some(([field]) =>
            displayValue(employee[field]).toLocaleLowerCase().includes(query)
        ) || matchingEmails.some(email =>
            `${email.correo_electronico} ${getCompanyName(email.empresa)}`
                .toLocaleLowerCase()
                .includes(query)
        );
        const matchesCompany = !companyId || matchingEmails.length > 0;
        return matchesSearch && matchesCompany;
    });

    tableBody.replaceChildren();

    filteredEmployees.forEach(employee => {
        const row = document.createElement("tr");
        const employeeEmailRows = getEmployeeEmails(employee, companyFilter.value);

        employeeFields.forEach(([field, label]) => {
            const cell = document.createElement("td");
            cell.dataset.label = label;
            cell.textContent = displayValue(employee[field]);
            row.appendChild(cell);

            if (field === "cargo_empleado") {
                const emailCell = document.createElement("td");
                emailCell.className = "employee-emails-cell";
                emailCell.dataset.label = "Correos";
                const emailsByCompany = new Map();
                employeeEmailRows.forEach(email => {
                    const companyId = String(email.empresa);
                    const addresses = emailsByCompany.get(companyId) || [];
                    addresses.push(String(email.correo_electronico ?? ""));
                    emailsByCompany.set(companyId, addresses);
                });

                emailsByCompany.forEach((addresses, companyId) => {
                    const companyName = getCompanyName(companyId);
                    const companyLabel = document.createElement("span");
                    const addressList = addresses.filter(Boolean).join("\n");
                    companyLabel.className = "employee-company-email";
                    companyLabel.textContent = companyName.trim().split(/\s+/)[0];
                    companyLabel.title = addressList;
                    companyLabel.setAttribute("aria-label", `${companyName}: ${addressList}`);
                    companyLabel.tabIndex = 0;
                    emailCell.appendChild(companyLabel);
                });

                if (!emailsByCompany.size) emailCell.textContent = "—";
                row.appendChild(emailCell);
            }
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

function getCompanyName(id) {
    return companies.find(company => String(company.id_empresa) === String(id))
        ?.nombre_empresa || "Empresa sin nombre";
}

function getEmployeeEmails(employee, companyId = "") {
    return employeeEmails.filter(email =>
        String(email.empleado) === String(employee.id_empleado) &&
        (!companyId || String(email.empresa) === companyId)
    );
}

async function loadEmployees() {
    statusMessage.hidden = false;
    statusMessage.textContent = "Cargando empleados…";
    errorMessage.hidden = true;

    try {
        const data = await loadEmployeeDirectoryData();
        employees = data.employees;
        companies = data.companies;
        employeeEmails = data.emails;
        populateCompanyFilter();
        renderEmployees();
        statusMessage.hidden = true;
    } catch (error) {
        console.error("No se pudieron cargar empleados, empresas y correos desde Supabase.", error);
        statusMessage.hidden = true;
        errorMessage.textContent = error instanceof TypeError
            ? "No se pudo conectar con Supabase. Revisa la conexión y las políticas RLS de empleados, empresas y correos."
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
