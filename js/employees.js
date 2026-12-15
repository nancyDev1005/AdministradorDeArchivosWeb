const employees = [
    {
        id: "EMP-001",
        name: "María Fernanda López",
        position: "Coordinadora administrativa",
        area: "Administración",
        company: "ABJ",
        location: "ABJ MANZANILO",
        email: "maria.lopez@ejemplo.com",
        phone: "314 123 4567",
        status: "Activo",
        equipment: {
            inventoryNumber: "INV-2024-001",
            label: "E-001",
            name: "ABJ-MNZ-LAP-01",
            type: "Laptop",
            model: "Dell Latitude 5440",
            serial: "DL5440-48291",
            motherboard: "Dell 0X1M0",
            ram: "16 GB",
            windows: "Windows 11 Pro",
            office: "maria.lopez@ejemplo.com",
            monitors: "1 · Dell P2422H",
            noBreak: "Sí · APC BX1500",
            accessories: "Cargador y mouse",
            condition: "Buen estado",
            specs: "Intel Core i5 · 512 GB SSD"
        }
    },
    {
        id: "EMP-002",
        name: "Carlos Alberto Pérez",
        position: "Analista de sistemas",
        area: "Tecnologías de la Información",
        company: "ABJ",
        location: "ABJ GUADALAJARA",
        email: "carlos.perez@ejemplo.com",
        phone: "33 9876 5432",
        status: "Activo",
        equipment: {
            inventoryNumber: "INV-2024-014",
            label: "E-014",
            name: "ABJ-GDL-PC-03",
            type: "Desktop",
            model: "HP EliteDesk 800 G6",
            serial: "HP800G6-73120",
            motherboard: "HP 8719",
            ram: "32 GB",
            windows: "Windows 11 Pro",
            office: "carlos.perez@ejemplo.com",
            monitors: "2 · HP P244",
            noBreak: "Sí · CyberPower 1500VA",
            accessories: "Teclado, mouse y audífonos",
            condition: "Buen estado",
            specs: "Intel Core i7 · 1 TB SSD"
        }
    },
    {
        id: "EMP-003",
        name: "Ana Patricia Gómez",
        position: "Especialista de recursos humanos",
        area: "Recursos Humanos",
        company: "ABJ",
        location: "ABJ MANZANILO",
        email: "ana.gomez@ejemplo.com",
        phone: "314 555 0182",
        status: "Vacaciones",
        equipment: {
            inventoryNumber: "INV-2023-087",
            label: "E-087",
            name: "ABJ-MNZ-LAP-09",
            type: "Laptop",
            model: "Lenovo ThinkPad L15",
            serial: "TP-L15-20984",
            motherboard: "Lenovo 20U3",
            ram: "16 GB",
            windows: "Windows 10 Pro",
            office: "ana.gomez@ejemplo.com",
            monitors: "1 · Lenovo T24",
            noBreak: "No",
            accessories: "Cargador y base USB-C",
            condition: "Buen estado",
            specs: "Intel Core i5 · 256 GB SSD"
        }
    },
    {
        id: "EMP-004",
        name: "Luis Miguel Hernández",
        position: "Ejecutivo comercial",
        area: "Ventas",
        company: "AFN",
        location: "AFN",
        email: "luis.hernandez@ejemplo.com",
        phone: "312 234 9910",
        status: "Activo",
        equipment: {
            inventoryNumber: "INV-2024-032",
            label: "E-032",
            name: "ABJ-AFN-LAP-04",
            type: "Laptop",
            model: "HP ProBook 450 G10",
            serial: "PB450G10-66521",
            motherboard: "HP 8B7B",
            ram: "16 GB",
            windows: "Windows 11 Pro",
            office: "luis.hernandez@ejemplo.com",
            monitors: "0",
            noBreak: "No",
            accessories: "Cargador y mochila",
            condition: "Buen estado",
            specs: "Intel Core i5 · 512 GB SSD"
        }
    },
    {
        id: "EMP-005",
        name: "Sofía Elena Ramírez",
        position: "Contadora",
        area: "Contabilidad",
        company: "ABJ",
        location: "ABJ MANZANILO",
        email: "sofia.ramirez@ejemplo.com",
        phone: "314 222 7744",
        status: "Activo",
        equipment: {
            inventoryNumber: "INV-2022-056",
            label: "E-056",
            name: "ABJ-MNZ-PC-02",
            type: "All-in-One",
            model: "Lenovo ThinkCentre M920z",
            serial: "M920Z-11873",
            motherboard: "Lenovo 3136",
            ram: "16 GB",
            windows: "Windows 10 Pro",
            office: "sofia.ramirez@ejemplo.com",
            monitors: "1 · Integrada + ViewSonic VA",
            noBreak: "Sí · CDP R-UPR 1008",
            accessories: "Teclado, mouse y teclado numérico",
            condition: "Buen estado",
            specs: "Intel Core i5 · 512 GB SSD"
        }
    },
    {
        id: "EMP-006",
        name: "Roberto Sánchez Díaz",
        position: "Auxiliar de almacén",
        area: "Almacén",
        company: "ABJ",
        location: "ABJ GUADALAJARA",
        email: "roberto.sanchez@ejemplo.com",
        phone: "33 1209 4431",
        status: "Baja",
        statusBeforeBaja: "Activo",
        departureDate: "2025-11-30",
        equipment: {
            inventoryNumber: "Sin equipo",
            label: "Sin etiqueta",
            name: "Sin equipo asignado",
            type: "Sin equipo",
            model: "Sin equipo",
            serial: "Sin equipo",
            motherboard: "Sin equipo",
            ram: "No aplica",
            windows: "No aplica",
            office: "No aplica",
            monitors: "0",
            noBreak: "No",
            accessories: "Pendientes de devolución",
            condition: "Equipo no asignado",
            specs: "Equipo pendiente de recibir"
        },
        formerEquipment: {
            name: "ABJ-GDL-LAP-07",
            type: "Laptop",
            model: "Dell Latitude 5420",
            serial: "DL5420-19384",
            inventoryNumber: "INV-2021-023",
            label: "E-023",
            motherboard: "Dell 0K3CM7",
            ram: "16 GB",
            windows: "Windows 10 Pro",
            office: "roberto.sanchez@ejemplo.com",
            monitors: "0",
            noBreak: "No",
            accessories: "Cargador",
            condition: "Buen estado",
            specs: "Intel Core i5 · 16 GB RAM · 512 GB SSD"
        }
    }
];

const unassignedEquipment = [
    {
        equipment: {
            inventoryNumber: "INV-2024-041",
            label: "E-041",
            name: "ABJ-MNZ-LAP-12",
            type: "Laptop",
            model: "Dell Latitude 5430",
            serial: "DL5430-20418",
            motherboard: "Dell 0K3CM7",
            ram: "16 GB",
            windows: "Windows 11 Pro",
            office: "No asignada",
            monitors: "0",
            noBreak: "No",
            accessories: "Cargador",
            condition: "Buen estado",
            specs: "Intel Core i5 · 512 GB SSD"
        },
        company: "ABJ",
        responsible: "Sin asignar",
        status: "Libre"
    },
    {
        equipment: {
            inventoryNumber: "INV-2024-052",
            label: "E-052",
            name: "ABJ-GDL-PC-08",
            type: "Desktop",
            model: "HP ProDesk 400 G7",
            serial: "HP400G7-52083",
            motherboard: "HP 8704",
            ram: "8 GB",
            windows: "Windows 10 Pro",
            office: "No asignada",
            monitors: "1 · HP P244",
            noBreak: "No",
            accessories: "Teclado y mouse",
            condition: "Requiere revisión",
            specs: "Intel Core i5 · 256 GB SSD"
        },
        company: "ABJ",
        responsible: "Sin asignar",
        status: "Dañado"
    }
];

const employeeFields = [
    { key: "name", label: "Nombre completo" },
    { key: "position", label: "Puesto" },
    { key: "area", label: "Área" },
    { key: "location", label: "Lugar" },
    { key: "email", label: "Correo electrónico" },
    { key: "phone", label: "Teléfono" }
];

const equipmentFields = [
    { key: "inventoryNumber", label: "N° de inventario" },
    { key: "label", label: "Etiqueta" },
    { key: "type", label: "Tipo de equipo" },
    { key: "model", label: "Marca y modelo" },
    { key: "name", label: "Nombre del equipo" },
    { key: "serial", label: "Número de serie" },
    { key: "motherboard", label: "Tarjeta madre" },
    { key: "ram", label: "Memoria RAM" },
    { key: "windows", label: "Windows" },
    { key: "office", label: "Cuenta de Office" },
    { key: "monitors", label: "Monitores" },
    { key: "noBreak", label: "No Break" },
    { key: "accessories", label: "Accesorios" },
    { key: "condition", label: "Estado físico" },
    { key: "specs", label: "Especificaciones" }
];

const tableBody = document.getElementById("employeesTableBody");
const searchInput = document.getElementById("employeeSearch");
const companyFilter = document.getElementById("companyFilter");
const statusFilter = document.getElementById("statusFilter");
const employeeCount = document.getElementById("employeeCount");
const emptyState = document.getElementById("employeesEmpty");
const dialog = document.getElementById("employeeDialog");
const dialogName = document.getElementById("dialogEmployeeName");
const dialogContent = document.getElementById("employeeDialogContent");
const equipmentQrDialog = document.getElementById("equipmentQrDialog");
const equipmentQrCode = document.getElementById("equipmentQrCode");
const qrEquipmentName = document.getElementById("qrEquipmentName");
const qrEmployeeName = document.getElementById("qrEmployeeName");
const qrEquipmentDescription = document.getElementById("qrEquipmentDescription");
const equipmentQrLink = document.getElementById("equipmentQrLink");
const employeeHistoryBody = document.getElementById("employeeHistoryBody");
const employeeHistoryCount = document.getElementById("employeeHistoryCount");
const employeeHistoryEmpty = document.getElementById("employeeHistoryEmpty");
const editEmployeeButton = document.getElementById("editEmployeeButton");
const dismissEmployeeButton = document.getElementById("dismissEmployeeButton");
let selectedEmployeeId = null;

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatDate(dateString) {
    if (!dateString) return "No especificada";

    const [year, month, day] = dateString.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("es-MX");
}

function getEquipmentInventory() {
    const assignedEquipment = employees
        .filter(employee => employee.status !== "Baja" && employee.equipment.type !== "Sin equipo")
        .map(employee => ({
            id: employee.equipment.inventoryNumber,
            equipment: employee.equipment,
            company: employee.company,
            responsible: employee.name,
            status: "En uso",
            employee
        }));
    const standaloneEquipment = unassignedEquipment.map(item => ({
        id: item.equipment.inventoryNumber,
        ...item,
        employee: null
    }));

    return [...assignedEquipment, ...standaloneEquipment];
}

function populateCompanies() {
    const selectedCompany = companyFilter.value;
    const companies = [...new Set(getEquipmentInventory().map(item => item.company))].sort();
    companyFilter.innerHTML = '<option value="">Todas las empresas</option>';
    companies.forEach(company => {
        const option = document.createElement("option");
        option.value = company;
        option.textContent = company;
        companyFilter.appendChild(option);
    });
    companyFilter.value = companies.includes(selectedCompany) ? selectedCompany : "";
}

function renderEmployeeDetails(employee) {
    const details = [
        ["ID de empleado", employee.id],
        ["Correo electrónico", employee.email],
        ["Teléfono", employee.phone],
        ["Lugar", employee.location],
        ["N° de inventario", employee.equipment.inventoryNumber],
        ["Etiqueta", employee.equipment.label],
        ["Tipo de equipo", employee.equipment.type],
        ["Marca y modelo", employee.equipment.model],
        ["Nombre del equipo", employee.equipment.name],
        ["Número de serie", employee.equipment.serial],
        ["Tarjeta madre", employee.equipment.motherboard],
        ["Memoria RAM", employee.equipment.ram],
        ["Windows", employee.equipment.windows],
        ["Cuenta de Office", employee.equipment.office],
        ["Monitores", employee.equipment.monitors],
        ["No Break", employee.equipment.noBreak],
        ["Accesorios", employee.equipment.accessories],
        ["Estado físico", employee.equipment.condition],
        ["Especificaciones", employee.equipment.specs]
    ];

    dialogName.textContent = employee.name;
    dialogContent.innerHTML = details.map(([label, value]) =>
        `<article class="employee-detail">
            <span>${escapeHTML(label)}</span>
            <strong>${escapeHTML(value)}</strong>
        </article>`
    ).join("");
}

function renderEquipmentDetails(item) {
    const equipment = item.equipment;
    const details = [
        ["ID del equipo", item.id],
        ["Empresa", item.company],
        ["Etiqueta", equipment.label],
        ["Nombre del equipo", equipment.name],
        ["Responsable", item.responsible],
        ["Estado", item.status],
        ["Tipo de equipo", equipment.type],
        ["Marca y modelo", equipment.model],
        ["Número de serie", equipment.serial],
        ["Tarjeta madre", equipment.motherboard],
        ["Memoria RAM", equipment.ram],
        ["Windows", equipment.windows],
        ["Cuenta de Office", equipment.office],
        ["Monitores", equipment.monitors],
        ["No Break", equipment.noBreak],
        ["Accesorios", equipment.accessories],
        ["Estado físico", equipment.condition],
        ["Especificaciones", equipment.specs]
    ];

    if (item.employee) {
        details.splice(6, 0,
            ["Puesto", item.employee.position],
            ["Área", item.employee.area],
            ["Lugar", item.employee.location],
            ["Correo electrónico", item.employee.email],
            ["Teléfono", item.employee.phone]
        );
    }

    dialogName.textContent = equipment.name;
    dialogContent.innerHTML = details.map(([label, value]) =>
        `<article class="employee-detail">
            <span>${escapeHTML(label)}</span>
            <strong>${escapeHTML(value)}</strong>
        </article>`
    ).join("");
}

function renderEmployeeEditor(employee) {
    const renderFields = (fields, values) => fields.map(field => `
        <label class="employee-editor-field">
            <span>${escapeHTML(field.label)}</span>
            <input name="${escapeHTML(field.key)}" value="${escapeHTML(values[field.key] || "")}">
        </label>
    `).join("");

    dialogName.textContent = `Editar: ${employee.name}`;
    dialogContent.innerHTML = `
        <form id="employeeEditForm" class="employee-editor-form">
            <section class="employee-editor-section">
                <h4>Datos del empleado</h4>
                <div class="employee-editor-grid">
                    ${renderFields(employeeFields, employee)}
                </div>
            </section>
            <section class="employee-editor-section">
                <h4>Equipo asignado</h4>
                <div class="employee-editor-grid">
                    ${renderFields(equipmentFields, employee.equipment)}
                </div>
            </section>
            <div class="employee-editor-actions">
                <button type="button" class="employee-editor-cancel" id="cancelEmployeeEdit">Cancelar</button>
                <button type="submit" class="employee-editor-save">
                    <i class="bi bi-check-lg me-1"></i>
                    Guardar cambios
                </button>
            </div>
        </form>
    `;

    document.getElementById("cancelEmployeeEdit").addEventListener("click", () => {
        dialogName.textContent = employee.name;
        dialogContent.classList.remove("is-editing");
        editEmployeeButton.hidden = false;
        dismissEmployeeButton.hidden = false;
        renderEmployeeDetails(employee);
    });

    document.getElementById("employeeEditForm").addEventListener("submit", event => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);

        employeeFields.forEach(field => {
            employee[field.key] = String(formData.get(field.key) || "").trim();
        });
        equipmentFields.forEach(field => {
            employee.equipment[field.key] = String(formData.get(field.key) || "").trim();
        });

        dialogName.textContent = employee.name;
        dialogContent.classList.remove("is-editing");
        editEmployeeButton.hidden = false;
        dismissEmployeeButton.hidden = false;
        populateCompanies();
        renderSummary();
        renderEmployees();
        renderEmployeeHistory();
        renderEmployeeDetails(employee);
    });

    dialogContent.classList.add("is-editing");
    editEmployeeButton.hidden = true;
    dismissEmployeeButton.hidden = true;
}

function openEquipmentDialog(item) {
    selectedEmployeeId = item.employee ? item.employee.id : null;
    dialogContent.classList.remove("is-editing");
    editEmployeeButton.hidden = !item.employee;
    dismissEmployeeButton.hidden = !item.employee;
    renderEquipmentDetails(item);

    if (typeof dialog.showModal === "function") {
        dialog.showModal();
    } else {
        dialog.setAttribute("open", "");
    }
}

function openEquipmentQrDialog(item) {
    const qrUrl = new URL(window.location.href);
    qrUrl.search = "";
    qrUrl.hash = "";
    qrUrl.searchParams.set("equipo", item.id);

    qrEquipmentName.textContent = item.equipment.name;
    qrEmployeeName.textContent = item.responsible;
    qrEquipmentDescription.textContent =
        `${item.company} · ${item.equipment.type} · ${item.equipment.model} · Inventario ${item.id}`;
    equipmentQrLink.href = qrUrl.href;
    equipmentQrLink.textContent = qrUrl.href;
    equipmentQrCode.replaceChildren();

    if (window.QRCode) {
        new window.QRCode(equipmentQrCode, {
            text: qrUrl.href,
            width: 240,
            height: 240,
            colorDark: "#172331",
            colorLight: "#ffffff",
            correctLevel: window.QRCode.CorrectLevel.M
        });
        equipmentQrCode.setAttribute("aria-label", `Código QR para ${item.equipment.name}`);
    } else {
        console.error("No se pudo cargar la librería para generar el código QR.");
        equipmentQrCode.textContent = "No se pudo generar el QR. Revisa tu conexión a internet e inténtalo nuevamente.";
        equipmentQrCode.setAttribute("role", "status");
    }

    if (typeof equipmentQrDialog.showModal === "function") {
        equipmentQrDialog.showModal();
    } else {
        equipmentQrDialog.setAttribute("open", "");
    }
}

function getLocalDateString() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

function renderEmployees() {
    const search = searchInput.value.trim().toLowerCase();
    const company = companyFilter.value;
    const status = statusFilter.value;

    const filteredEquipment = getEquipmentInventory().filter(item => {
        const searchable = [
            item.id,
            item.company,
            item.equipment.label,
            item.equipment.name,
            item.responsible,
            item.status,
            item.equipment.model,
            item.equipment.serial
        ].join(" ").toLowerCase();

        return (!search || searchable.includes(search))
            && (!company || item.company === company)
            && (!status || item.status === status);
    });

    tableBody.innerHTML = filteredEquipment.map(item => `
        <tr>
            <td data-label="ID del equipo">${escapeHTML(item.id)}</td>
            <td data-label="Empresa">${escapeHTML(item.company)}</td>
            <td data-label="Etiqueta">${escapeHTML(item.equipment.label)}</td>
            <td data-label="Nombre del equipo">
                <div class="equipment-info"><strong>${escapeHTML(item.equipment.name)}</strong></div>
            </td>
            <td data-label="Responsable">${escapeHTML(item.responsible)}</td>
            <td data-label="Estado">
                <span class="employee-status" data-status="${escapeHTML(item.status)}">
                    ${escapeHTML(item.status)}
                </span>
            </td>
            <td data-label="Acciones">
                <div class="employee-row-actions">
                    <button type="button" class="detail-button" data-equipment-id="${escapeHTML(item.id)}" aria-label="Ver detalles de ${escapeHTML(item.equipment.name)}">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button type="button" class="qr-button" data-qr-equipment-id="${escapeHTML(item.id)}"
                        aria-label="Generar QR para ${escapeHTML(item.equipment.name)}">
                        <i class="bi bi-qr-code"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join("");

    employeeCount.textContent = `${filteredEquipment.length} equipo${filteredEquipment.length === 1 ? "" : "s"}`;
    emptyState.classList.toggle("d-none", filteredEquipment.length > 0);
    tableBody.closest("table").classList.toggle("d-none", filteredEquipment.length === 0);

    tableBody.querySelectorAll(".detail-button").forEach(button => {
        button.addEventListener("click", () => {
            const equipment = getEquipmentInventory().find(item => item.id === button.dataset.equipmentId);
            if (equipment) openEquipmentDialog(equipment);
        });
    });

    tableBody.querySelectorAll(".qr-button").forEach(button => {
        button.addEventListener("click", () => {
            const equipment = getEquipmentInventory().find(item => item.id === button.dataset.qrEquipmentId);
            if (equipment) openEquipmentQrDialog(equipment);
        });
    });
}

function renderSummary() {
    const equipment = getEquipmentInventory();
    document.getElementById("totalEquipment").textContent = equipment.length;
    document.getElementById("equipmentInUse").textContent =
        equipment.filter(item => item.status === "En uso").length;
    document.getElementById("equipmentFree").textContent =
        equipment.filter(item => item.status === "Libre").length;
    document.getElementById("equipmentDamaged").textContent =
        equipment.filter(item => item.status === "Dañado").length;
}

function renderEmployeeHistory() {
    if (!employeeHistoryBody) return;

    const formerEmployees = employees.filter(employee =>
        employee.status === "Baja" && employee.formerEquipment
    );

    employeeHistoryBody.innerHTML = formerEmployees.map(employee => `
        <tr>
            <td>
                <div class="employee-person">
                    <strong>${escapeHTML(employee.name)}</strong>
                    <small>${escapeHTML(employee.id)} · ${escapeHTML(employee.location)}</small>
                </div>
            </td>
            <td>
                <div class="employee-area">
                    <strong>${escapeHTML(employee.area)}</strong>
                    <small>${escapeHTML(employee.position)}</small>
                </div>
            </td>
            <td>
                <div class="equipment-info">
                    <strong>${escapeHTML(employee.formerEquipment.name)}</strong>
                    <small>${escapeHTML(employee.formerEquipment.type)} · ${escapeHTML(employee.formerEquipment.model)}</small>
                </div>
            </td>
            <td>${escapeHTML(employee.formerEquipment.inventoryNumber)} · ${escapeHTML(employee.formerEquipment.label)}</td>
            <td>${escapeHTML(employee.formerEquipment.serial)}</td>
            <td>${escapeHTML(formatDate(employee.departureDate))}</td>
            <td>
                <button type="button" class="restore-employee-button" data-employee-id="${escapeHTML(employee.id)}"
                    aria-label="Restaurar a ${escapeHTML(employee.name)}">
                    <i class="bi bi-arrow-counterclockwise"></i>
                    <span>Restaurar</span>
                </button>
            </td>
        </tr>
    `).join("");

    employeeHistoryCount.textContent =
        `${formerEmployees.length} registro${formerEmployees.length === 1 ? "" : "s"}`;
    employeeHistoryEmpty.classList.toggle("d-none", formerEmployees.length > 0);
    employeeHistoryBody.closest("table").classList.toggle("d-none", formerEmployees.length === 0);

    employeeHistoryBody.querySelectorAll(".restore-employee-button").forEach(button => {
        button.addEventListener("click", () => {
            const employee = employees.find(item => item.id === button.dataset.employeeId);
            if (!employee || employee.status !== "Baja" || !employee.formerEquipment) return;

            const confirmed = window.confirm(`¿Restaurar a ${employee.name} al directorio de empleados?`);
            if (!confirmed) return;

            employee.equipment = { ...employee.formerEquipment };
            employee.status = employee.statusBeforeBaja || "Activo";
            delete employee.formerEquipment;
            delete employee.statusBeforeBaja;
            delete employee.departureDate;

            populateCompanies();
            renderSummary();
            renderEmployees();
            renderEmployeeHistory();
        });
    });
}

searchInput.addEventListener("input", renderEmployees);
companyFilter.addEventListener("change", renderEmployees);
statusFilter.addEventListener("change", renderEmployees);

editEmployeeButton.addEventListener("click", () => {
    const employee = employees.find(item => item.id === selectedEmployeeId);
    if (employee && employee.status !== "Baja") renderEmployeeEditor(employee);
});

dismissEmployeeButton.addEventListener("click", () => {
    const employee = employees.find(item => item.id === selectedEmployeeId);
    if (!employee || employee.status === "Baja") return;

    const confirmed = window.confirm(`¿Dar de baja a ${employee.name}? El registro pasará al historial de bajas.`);
    if (!confirmed) return;

    employee.statusBeforeBaja = employee.status;
    employee.formerEquipment = { ...employee.equipment };
    employee.departureDate = getLocalDateString();
    employee.status = "Baja";

    populateCompanies();
    renderSummary();
    renderEmployees();
    renderEmployeeHistory();
    dialog.close();
});

document.getElementById("closeEmployeeDialog").addEventListener("click", () => {
    dialog.close();
});

document.getElementById("closeEquipmentQrDialog").addEventListener("click", () => {
    equipmentQrDialog.close();
});

dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
});

equipmentQrDialog.addEventListener("click", event => {
    if (event.target === equipmentQrDialog) equipmentQrDialog.close();
});

populateCompanies();
renderSummary();
renderEmployees();
renderEmployeeHistory();

const requestedEquipment = new URLSearchParams(window.location.search).get("equipo");
if (requestedEquipment) {
    const equipment = getEquipmentInventory().find(item => item.id === requestedEquipment);
    if (equipment) {
        openEquipmentDialog(equipment);
    } else {
        console.warn(`No se encontró el equipo con el identificador ${requestedEquipment}.`);
    }
}
