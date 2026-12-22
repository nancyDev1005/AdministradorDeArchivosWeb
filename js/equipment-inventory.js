import {
    createEquipment,
    loadEquipmentData,
    updateEquipment
} from "../database/equipment-api.js";

const equipmentLabels = [
    ["etiqueta_equipo", "Etiqueta"],
    ["nombre_equipo", "Nombre del equipo"],
    ["tipo_equipo", "Tipo de equipo"],
    ["marca_equipo", "Marca"],
    ["modelo_equipo", "Modelo"],
    ["serie_equipo", "Número de serie"],
    ["tarjetamadre_equipo", "Tarjeta madre"],
    ["ram_equipo", "Memoria RAM"],
    ["disco_equipo", "Disco Duro"],
    ["monitor1_equipo", "Monitor 1"],
    ["monitor2_equipo", "Monitor 2"],
    ["marca_teclado", "Marca del teclado"],
    ["marca_mouse", "Marca del mouse"],
    ["nobreak_equipo", "No Break"],
    ["windowsversion_equipo", "Versión de Windows"],
    ["licenciaWindows_equipo", "Licencia de Windows"]
];
const equipmentStatuses = ["En uso", "Libre", "En revisión", "Dañado", "Baja"];
const requiredEquipmentFields = new Set([
    "empresa_equipo",
    "tipo_equipo",
    "marca_equipo",
    "modelo_equipo",
    "serie_equipo",
    "tarjetamadre_equipo",
    "ram_equipo",
    "disco_equipo",
    "monitor1_equipo",
    "marca_teclado",
    "marca_mouse",
    "nobreak_equipo",
    "windowsversion_equipo",
    "licenciaWindows_equipo"
]);

const tableBody = document.getElementById("employeesTableBody");
const searchInput = document.getElementById("employeeSearch");
const companyFilter = document.getElementById("companyFilter");
const stateFilter = document.getElementById("stateFilter");
const employeeCount = document.getElementById("employeeCount");
const emptyState = document.getElementById("employeesEmpty");
const emptyTitle = emptyState.querySelector("h5");
const emptyDescription = emptyState.querySelector("p");
const table = tableBody.closest("table");
const pageMessage = document.getElementById("equipmentMessage");
const reloadButton = document.getElementById("reloadEquipment");
const dialog = document.getElementById("equipmentDialog");
const dialogName = document.getElementById("dialogEquipmentName");
const dialogEyebrow = document.getElementById("equipmentDialogEyebrow");
const dialogContent = document.getElementById("equipmentDialogContent");
const editButton = document.getElementById("editEquipmentButton");
const qrDialog = document.getElementById("equipmentQrDialog");
const qrCode = document.getElementById("equipmentQrCode");
const qrEquipmentName = document.getElementById("qrEquipmentName");
const qrEmployeeName = document.getElementById("qrEmployeeName");
const qrDescription = document.getElementById("qrEquipmentDescription");
const qrLink = document.getElementById("equipmentQrLink");

let equipmentRows = [];
let companies = [];
let employees = [];
let selectedEquipmentId = null;

function displayValue(value, fallback = "—") {
    return value === null || value === undefined || value === ""
        ? fallback
        : String(value);
}

function getDiskUnit(value) {
    const size = Number(String(value).trim());
    return Number.isFinite(size) && size >= 1000 ? "T" : "GB";
}

function getEquipmentDisplayValue(field, value) {
    if (value === null || value === undefined || value === "") return value;
    if (field === "ram_equipo") return `${value} GB`;
    if (field === "disco_equipo") {
        const size = Number(value);
        if (Number.isFinite(size) && size >= 1000) {
            const terabytes = Number((size / 1000).toFixed(3));
            return `${terabytes} T`;
        }
        return `${value} GB`;
    }
    return value;
}

function openNewEquipmentDialog() {
    selectedEquipmentId = null;
    renderEquipmentEditor();

    if (typeof dialog.showModal === "function") {
        dialog.showModal();
    } else {
        dialog.setAttribute("open", "");
    }
}

function getCompanyName(id) {
    const company = companies.find(item => String(item.id_empresa) === String(id));
    return company?.nombre_empresa || displayValue(id, "Sin empresa");
}

function getResponsibleName(id) {
    if (id === null || id === undefined || id === "") return "Sin asignar";
    const employee = employees.find(item => String(item.id_empleado) === String(id));
    return employee?.nombre_empleado || `ID ${id}`;
}

function getEquipment(id) {
    return equipmentRows.find(item => String(item.id_equipo) === String(id));
}

function findDuplicateEquipmentIdentifier(changes, excludedId = null) {
    const identifiers = [
        ["etiqueta_equipo", "La etiqueta"],
        ["serie_equipo", "El número de serie"]
    ];

    return identifiers.find(([field]) => {
        const value = String(changes[field] ?? "").trim().toLocaleLowerCase();
        return value && equipmentRows.some(item =>
            (excludedId === null || String(item.id_equipo) !== String(excludedId)) &&
            String(item[field] ?? "").trim().toLocaleLowerCase() === value
        );
    });
}

function showPageMessage(text, tone = "info") {
    pageMessage.className = `alert alert-${tone} mb-4`;
    pageMessage.textContent = text;
    pageMessage.classList.remove("d-none");
}

function hidePageMessage() {
    pageMessage.classList.add("d-none");
}

function showDialogMessage(text, tone = "success") {
    const message = document.createElement("div");
    message.className = `alert alert-${tone} employee-dialog-message mb-0`;
    message.setAttribute("role", tone === "danger" ? "alert" : "status");
    message.setAttribute("aria-live", tone === "danger" ? "assertive" : "polite");
    message.textContent = text;
    dialogContent.prepend(message);
}

function populateCompanies() {
    const selected = companyFilter.value;
    companyFilter.replaceChildren(new Option("Todas las empresas", ""));

    companies.forEach(company => {
        companyFilter.add(new Option(
            company.nombre_empresa,
            String(company.id_empresa)
        ));
    });

    companyFilter.value = companies.some(item =>
        String(item.id_empresa) === selected
    ) ? selected : "";
}

function populateStatuses() {
    const selected = stateFilter.value;
    stateFilter.replaceChildren(new Option("Todos los estados", ""));

    equipmentStatuses.forEach(status => {
        stateFilter.add(new Option(status, status));
    });

    stateFilter.value = equipmentStatuses.includes(selected) ? selected : "";
}

function getFilteredEquipment() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const companyId = companyFilter.value;
    const status = stateFilter.value;

    return equipmentRows.filter(item => {
        const searchable = [
            item.id_equipo,
            getCompanyName(item.empresa_equipo),
            item.empresa_equipo,
            getResponsibleName(item.responsable_equipo),
            item.responsable_equipo,
            item.estado_equipo,
            ...equipmentLabels.map(([field]) => item[field])
        ].map(value => displayValue(value)).join(" ").toLocaleLowerCase();

        return (!query || searchable.includes(query))
            && (!companyId || String(item.empresa_equipo) === companyId)
            && (!status || item.estado_equipo === status);
    });
}

async function saveEquipmentStatus(item, select) {
    const previousStatus = item.estado_equipo ?? "";
    select.disabled = true;

    try {
        const updated = await updateEquipment(item.id_equipo, {
            estado_equipo: select.value
        });
        const index = equipmentRows.findIndex(
            row => String(row.id_equipo) === String(item.id_equipo)
        );
        equipmentRows[index] = updated;
        renderInventory();
    } catch (error) {
        console.error("No se pudo actualizar el estado del equipo en Supabase.", error);
        select.value = previousStatus;
        select.parentElement.dataset.status = previousStatus;
        showPageMessage(`No se pudo guardar el estado: ${error.message}`, "danger");
    } finally {
        if (select.isConnected) select.disabled = false;
    }
}

function renderInventory() {
    const items = getFilteredEquipment();
    tableBody.replaceChildren();

    items.forEach(item => {
        const row = document.createElement("tr");
        const values = [
            ["ID del equipo", item.id_equipo],
            ["Empresa", getCompanyName(item.empresa_equipo)],
            ["Etiqueta", item.etiqueta_equipo],
            ["Nombre del equipo", item.nombre_equipo],
            ["Responsable", getResponsibleName(item.responsable_equipo)],
            ["Estado", item.estado_equipo]
        ];

        values.forEach(([label, value]) => {
            const cell = document.createElement("td");
            cell.dataset.label = label;
            if (label === "Estado") {
                const statusControl = document.createElement("div");
                statusControl.className = "equipment-status-control";
                statusControl.dataset.status = value ?? "";

                const select = document.createElement("select");
                select.className = "equipment-status-select";
                select.setAttribute(
                    "aria-label",
                    `Cambiar estado de ${displayValue(item.nombre_equipo)}`
                );
                select.add(new Option("Selecciona un estado", ""));
                equipmentStatuses.forEach(status => {
                    select.add(new Option(status, status));
                });
                select.value = value ?? "";
                select.addEventListener("change", () => {
                    statusControl.dataset.status = select.value;
                    saveEquipmentStatus(item, select);
                });
                statusControl.appendChild(select);
                cell.appendChild(statusControl);
            } else {
                cell.textContent = displayValue(value);
            }
            row.appendChild(cell);
        });

        const actions = document.createElement("td");
        actions.dataset.label = "Acciones";
        const actionGroup = document.createElement("div");
        actionGroup.className = "employee-row-actions";

        const detailButton = document.createElement("button");
        detailButton.type = "button";
        detailButton.className = "detail-button";
        detailButton.setAttribute("aria-label", `Ver detalles de ${displayValue(item.nombre_equipo)}`);
        detailButton.innerHTML = '<i class="bi bi-eye"></i>';
        detailButton.addEventListener("click", () => openEquipmentDialog(item));

        const codeButton = document.createElement("button");
        codeButton.type = "button";
        codeButton.className = "qr-button";
        codeButton.setAttribute("aria-label", `Generar QR para ${displayValue(item.nombre_equipo)}`);
        codeButton.innerHTML = '<i class="bi bi-qr-code"></i>';
        codeButton.addEventListener("click", () => openQrDialog(item));

        actionGroup.append(detailButton, codeButton);
        actions.appendChild(actionGroup);
        row.appendChild(actions);
        tableBody.appendChild(row);
    });

    employeeCount.textContent = `${items.length} equipo${items.length === 1 ? "" : "s"}`;
    emptyTitle.textContent = equipmentRows.length
        ? "No se encontraron equipos"
        : "No hay equipos registrados";
    emptyDescription.textContent = equipmentRows.length
        ? "Prueba con otro nombre o cambia los filtros de empresa y estado."
        : "Cuando agregues registros a la tabla equipos, aparecerán aquí.";
    emptyState.classList.toggle("d-none", items.length > 0);
    table.classList.toggle("d-none", items.length === 0);
}

function appendDetail(label, value) {
    const detail = document.createElement("article");
    detail.className = "employee-detail";

    const caption = document.createElement("span");
    caption.textContent = label;
    const content = document.createElement("strong");
    content.textContent = displayValue(value);

    detail.append(caption, content);
    dialogContent.appendChild(detail);
}

function renderEquipmentDetails(item) {
    dialogEyebrow.textContent = "Detalle del equipo";
    dialogContent.replaceChildren();
    dialogContent.classList.remove("is-editing");
    appendDetail("ID del equipo", item.id_equipo);
    appendDetail("Empresa", getCompanyName(item.empresa_equipo));
    appendDetail("Responsable", getResponsibleName(item.responsable_equipo));
    appendDetail("Estado", item.estado_equipo);

    equipmentLabels.forEach(([field, label]) => {
        appendDetail(label, getEquipmentDisplayValue(field, item[field]));
    });
}

function addSelectField(
    form,
    labelText,
    name,
    options,
    currentValue,
    emptyLabel,
    required = false
) {
    const label = document.createElement("label");
    label.className = "employee-editor-field";

    const caption = document.createElement("span");
    caption.textContent = required ? `${labelText} (obligatorio)` : labelText;
    const select = document.createElement("select");
    select.className = "form-select";
    select.name = name;
    select.required = required;

    if (emptyLabel) select.add(new Option(emptyLabel, ""));
    options.forEach(option => {
        select.add(new Option(option.label, option.value));
    });

    const current = currentValue === null || currentValue === undefined
        ? ""
        : String(currentValue);
    if (current && !Array.from(select.options).some(option => option.value === current)) {
        select.add(new Option(`ID ${current} (sin coincidencia)`, current));
    }
    select.value = current;
    label.append(caption, select);
    form.querySelector(".employee-editor-grid").appendChild(label);
}

function addTextField(form, item, field, labelText, required = false) {
    const label = document.createElement("label");
    label.className = "employee-editor-field";

    const caption = document.createElement("span");
    caption.textContent = required ? `${labelText} (obligatorio)` : labelText;
    const input = document.createElement("input");
    input.name = field;
    input.value = item[field] ?? "";
    input.required = required;
    if (field === "ram_equipo" || field === "disco_equipo") {
        const inputGroup = document.createElement("div");
        inputGroup.className = "employee-editor-input-group";

        const unit = document.createElement("span");
        unit.className = "employee-editor-input-unit";
        unit.id = `${field}-unit`;
        unit.setAttribute("aria-live", "polite");
        unit.textContent = field === "ram_equipo" ? "GB" : getDiskUnit(input.value);
        input.setAttribute("aria-describedby", unit.id);


        inputGroup.append(input, unit);
        label.append(caption, inputGroup);
    } else {
        label.append(caption, input);
    }
    form.querySelector(".employee-editor-grid").appendChild(label);
}

function renderEquipmentEditor(item = null) {
    const isNewEquipment = item === null;
    const equipment = item ?? {};
    dialogEyebrow.textContent = isNewEquipment ? "Nuevo equipo" : "Editar equipo";
    dialogName.textContent = isNewEquipment
        ? "Agregar equipo"
        : `Editar: ${displayValue(item.nombre_equipo)}`;
    editButton.hidden = isNewEquipment;
    dialogContent.replaceChildren();

    const form = document.createElement("form");
    form.className = "employee-editor-form";

    const section = document.createElement("section");
    section.className = "employee-editor-section";
    const heading = document.createElement("h4");
    heading.textContent = "Datos del equipo";
    const grid = document.createElement("div");
    grid.className = "employee-editor-grid";
    section.append(heading, grid);

    const error = document.createElement("p");
    error.className = "text-danger";
    error.setAttribute("role", "alert");
    error.hidden = true;

    const actions = document.createElement("div");
    actions.className = "employee-editor-actions";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "employee-editor-cancel";
    cancelButton.textContent = "Cancelar";
    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "employee-editor-save";
    saveButton.textContent = isNewEquipment ? "Agregar equipo" : "Guardar cambios";
    actions.append(cancelButton, saveButton);

    form.append(section, error, actions);
    dialogContent.appendChild(form);
    dialogContent.classList.add("is-editing");

    addSelectField(
        form,
        "Empresa",
        "empresa_equipo",
        companies.map(company => ({
            label: company.nombre_empresa,
            value: String(company.id_empresa)
        })),
        equipment.empresa_equipo,
        "Selecciona una empresa",
        true
    );
    addSelectField(
        form,
        "Responsable",
        "responsable_equipo",
        employees.filter(employee => employee.estado !== "Baja").map(employee => ({
            label: employee.nombre_empleado,
            value: String(employee.id_empleado)
        })),
        equipment.responsable_equipo,
        "Sin asignar"
    );
    addSelectField(
        form,
        "Estado",
        "estado_equipo",
        equipmentStatuses.map(status => ({ label: status, value: status })),
        equipment.estado_equipo,
        "Selecciona un estado"
    );
    equipmentLabels.forEach(([field, label]) => addTextField(
        form,
        equipment,
        field,
        label,
        isNewEquipment && requiredEquipmentFields.has(field)
    ));

    cancelButton.addEventListener("click", () => {
        if (isNewEquipment) {
            dialog.close();
            return;
        }
        dialogName.textContent = displayValue(item.nombre_equipo);
        dialogEyebrow.textContent = "Detalle del equipo";
        dialogContent.classList.remove("is-editing");
        editButton.hidden = false;
        renderEquipmentDetails(item);
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        error.hidden = true;

        const formData = new FormData(form);
        const changes = Object.fromEntries(
            equipmentLabels.map(([field]) => {
                const value = String(formData.get(field) || "").trim();
                return [field, isNewEquipment && !value ? null : value];
            })
        );
        changes.empresa_equipo = formData.get("empresa_equipo") || null;
        changes.responsable_equipo = formData.get("responsable_equipo") || null;
        changes.estado_equipo = formData.get("estado_equipo") || null;

        if (
            isNewEquipment &&
            Array.from(requiredEquipmentFields).some(field => !changes[field])
        ) {
            error.textContent = "Completa los campos obligatorios antes de guardar.";
            error.hidden = false;
            return;
        }

        const duplicateIdentifier = findDuplicateEquipmentIdentifier(
            changes,
            isNewEquipment ? null : item.id_equipo
        );
        if (duplicateIdentifier) {
            error.textContent = `${duplicateIdentifier[1]} ya existe en otro equipo y no puede repetirse.`;
            error.hidden = false;
            form.elements.namedItem(duplicateIdentifier[0]).focus();
            return;
        }

        saveButton.disabled = true;
        try {
            const savedEquipment = isNewEquipment
                ? await createEquipment(changes)
                : await updateEquipment(item.id_equipo, changes);
            if (isNewEquipment) {
                equipmentRows.push(savedEquipment);
            } else {
                const index = equipmentRows.findIndex(
                    row => String(row.id_equipo) === String(item.id_equipo)
                );
                equipmentRows[index] = savedEquipment;
            }
            renderInventory();
            selectedEquipmentId = String(savedEquipment.id_equipo);
            renderEquipmentDetails(savedEquipment);
            dialogName.textContent = displayValue(savedEquipment.nombre_equipo);
            dialogEyebrow.textContent = "Detalle del equipo";
            editButton.hidden = false;
            showDialogMessage(isNewEquipment
                ? "El equipo se agregó correctamente."
                : "Los cambios se guardaron correctamente.");
        } catch (saveError) {
            console.error(
                isNewEquipment
                    ? "No se pudo agregar el equipo en Supabase."
                    : "No se pudo actualizar el equipo en Supabase.",
                saveError
            );
            error.textContent = saveError.message;
            error.hidden = false;
        } finally {
            saveButton.disabled = false;
        }
    });
}

function openEquipmentDialog(item) {
    selectedEquipmentId = String(item.id_equipo);
    editButton.hidden = false;
    renderEquipmentDetails(item);
    dialogName.textContent = displayValue(item.nombre_equipo);

    if (typeof dialog.showModal === "function") {
        dialog.showModal();
    } else {
        dialog.setAttribute("open", "");
    }
}

function openQrDialog(item) {
    const url = new URL("equipos.html", "https://controlti.netlify.app/");
    url.searchParams.set("equipo", item.id_equipo);

    const responsible = getResponsibleName(item.responsable_equipo);
    qrEquipmentName.textContent = displayValue(item.nombre_equipo);
    qrEmployeeName.textContent = responsible;
    qrDescription.textContent =
        `${getCompanyName(item.empresa_equipo)} · ${displayValue(item.tipo_equipo)} · ${displayValue(item.modelo_equipo)} · ID ${item.id_equipo}`;
    qrLink.href = url.href;
    qrLink.textContent = url.href;
    qrCode.replaceChildren();

    if (window.QRCode) {
        new window.QRCode(qrCode, {
            text: url.href,
            width: 240,
            height: 240,
            colorDark: "#172331",
            colorLight: "#ffffff",
            correctLevel: window.QRCode.CorrectLevel.M
        });
        qrCode.setAttribute("aria-label", `Código QR para ${displayValue(item.nombre_equipo)}`);
    } else {
        qrCode.textContent = "No se pudo generar el QR. Revisa tu conexión a internet e inténtalo nuevamente.";
        qrCode.setAttribute("role", "status");
    }

    if (typeof qrDialog.showModal === "function") {
        qrDialog.showModal();
    } else {
        qrDialog.setAttribute("open", "");
    }
}

async function loadInventory() {
    reloadButton.disabled = true;
    showPageMessage("Cargando equipos desde Supabase…", "info");

    try {
        const data = await loadEquipmentData();
        equipmentRows = data.equipment;
        companies = data.companies;
        employees = data.employees;
        populateCompanies();
        populateStatuses();
        renderInventory();
        hidePageMessage();

        const requestedId = new URLSearchParams(window.location.search).get("equipo");
        if (requestedId) {
            const requested = getEquipment(requestedId);
            if (requested) openEquipmentDialog(requested);
        }
    } catch (error) {
        console.error("No se pudo cargar el inventario desde Supabase.", error);
        showPageMessage(
            error instanceof TypeError
                ? "No se pudo conectar con Supabase. Revisa la conexión y las políticas RLS de equipos, empresas y empleados."
                : error.message,
            "danger"
        );
        equipmentRows = [];
        renderInventory();
    } finally {
        reloadButton.disabled = false;
    }
}

searchInput.addEventListener("input", renderInventory);
companyFilter.addEventListener("change", renderInventory);
stateFilter.addEventListener("change", renderInventory);
document.getElementById("addEquipment").addEventListener("click", openNewEquipmentDialog);
reloadButton.addEventListener("click", loadInventory);
editButton.addEventListener("click", () => {
    const item = getEquipment(selectedEquipmentId);
    if (item) renderEquipmentEditor(item);
});
document.getElementById("closeEquipmentDialog").addEventListener("click", () => dialog.close());
document.getElementById("closeEquipmentQrDialog").addEventListener("click", () => qrDialog.close());

dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
});
qrDialog.addEventListener("click", event => {
    if (event.target === qrDialog) qrDialog.close();
});

loadInventory();
