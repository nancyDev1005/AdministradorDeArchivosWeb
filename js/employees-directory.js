import {
    actualizarBaja,
    createEmployee,
    darDeBaja,
    loadEmployeeDirectoryData,
    reactivarEmpleado,
    updateEmployee
} from "../database/equipment-api.js";

const employeeFields = [
    ["id_empleado", "ID"],
    ["nombre_empleado", "Nombre"],
    ["area_empleado", "Área"],
    ["cargo_empleado", "Cargo"],
    ["cuentaofficeDisplay", "Cuenta Office"]
];

const tableBody = document.getElementById("employeesTableBody");
const statusMessage = document.getElementById("employeesStatus");
const errorMessage = document.getElementById("employeesError");
const employeeCount = document.getElementById("employeeCount");
const searchInput = document.getElementById("employeeSearch");
const sortSelect = document.getElementById("employeeSort");
const companyFilter = document.getElementById("companyFilter");
const emptyTitle = document.querySelector("#employeesEmpty h5");
const emptyDescription = document.querySelector("#employeesEmpty p");
const employeeDialog = document.getElementById("employeeDialog");
const dialogName = document.getElementById("dialogEmployeeName");
const dialogEyebrow = document.getElementById("employeeDialogEyebrow");
const dialogContent = document.getElementById("employeeDialogContent");
const editButton = document.getElementById("editEmployeeButton");
let employees = [];
let companies = [];
let employeeEmails = [];
let officeAccounts = [];
let kasperskyAccounts = [];
let equipment = [];
let bajas = [];
const statusFilter = document.getElementById("statusFilter");
let selectedEmployeeId = null;

function displayValue(value) {
    return value === null || value === undefined || value === ""
        ? "—"
        : String(value);
}

function addEmployeeDisplayValues(employee) {
    const account = officeAccounts.find(item =>
        String(item.id_cuenta) === String(employee.cuentaoffice_empleado)
    );
    const kaspersky = employee.kaspersky || kasperskyAccounts.find(item =>
        String(item.id_kas) === String(employee.kaspersky_empleado)
    );
    const accountId = employee.cuentaoffice_empleado;
    const accountName = String(account?.cuenta ?? "").trim();
    const kasperskyAccount = String(kaspersky?.cuenta_kas ?? "").trim();
    const kasperskyLicense = String(kaspersky?.licencia_kas ?? "").trim();

    return {
        ...employee,
        kaspersky: kaspersky ?? null,
        cuentaoffice: accountName,
        cuentaofficeDisplay: accountName || (
            accountId !== null && accountId !== undefined && String(accountId).trim()
                ? `No se encontró cuenta para el ID ${accountId}`
                : "Sin cuenta asignada"
        ),
        kasperskyDisplay: `${kasperskyAccount || "Sin cuenta asignada"} · Licencia: ${
            kasperskyLicense || "Sin licencia asignada"
        }`
    };
}

function renderEmployees(search = searchInput.value) {
    const query = search.trim().toLocaleLowerCase();
    const companyId = companyFilter.value;
    const sortField = sortSelect.value === "id" ? "id_empleado" : "nombre_empleado";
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
        const matchesStatus = !statusFilter.value || employee.estado === statusFilter.value;
        return matchesSearch && matchesCompany && matchesStatus;
    }).sort((first, second) =>
        String(first[sortField] ?? "").localeCompare(
            String(second[sortField] ?? ""),
            "es",
            { numeric: sortField === "id_empleado", sensitivity: "base" }
        )
    );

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

        const actions = document.createElement("td");
        actions.dataset.label = "";
        const detailButton = document.createElement("button");
        detailButton.type = "button";
        detailButton.className = "detail-button";
        detailButton.setAttribute(
            "aria-label",
            `Ver detalles de ${displayValue(employee.nombre_empleado)}`
        );
        detailButton.innerHTML = '<i class="bi bi-eye"></i>';
        detailButton.addEventListener("click", () => openEmployeeDialog(employee));
        actions.appendChild(detailButton);
        row.appendChild(actions);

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

function getEmployeeEquipment(employee) {
    return equipment.filter(item =>
        String(item.responsable_equipo) === String(employee.id_empleado)
    );
}

function appendDetail(label, value, wide = false) {
    const detail = document.createElement("article");
    detail.className = `employee-detail${wide ? " employee-detail-wide" : ""}`;
    const caption = document.createElement("span");
    caption.textContent = label;
    const content = document.createElement("strong");
    content.textContent = displayValue(value);
    detail.append(caption, content);
    dialogContent.appendChild(detail);
}

function renderEmployeeDetails(employee) {
    dialogEyebrow.textContent = "Detalle del empleado";
    dialogContent.replaceChildren();
    dialogContent.classList.remove("is-editing");
    appendDetail("ID", employee.id_empleado);
    appendDetail("Nombre", employee.nombre_empleado);
    appendDetail("Área", employee.area_empleado);
    appendDetail("Cargo", employee.cargo_empleado);
    appendDetail("Cuenta de Office", employee.cuentaofficeDisplay);
    appendDetail("Cuenta de Kaspersky", employee.kasperskyDisplay);

    const assignedEquipment = getEmployeeEquipment(employee);
    appendDetail(
        "ID del equipo asignado",
        assignedEquipment.length
            ? assignedEquipment.map(item =>
                `${item.id_equipo}${item.nombre_equipo ? ` · ${item.nombre_equipo}` : ""}`
            ).join(", ")
            : "Sin equipo asignado",
        true
    );

    const emailDetails = getEmployeeEmails(employee).map(email =>
        `${getCompanyName(email.empresa)}: ${email.correo_electronico}`
    );
    appendDetail("Correos", emailDetails.join(" · "), true);

    const isInactive = employee.estado === "Baja";
    editButton.hidden = isInactive;
    if (isInactive) {
        renderChecklist(employee);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-success";
        button.textContent = "Volver a dar de alta";
        button.addEventListener("click", () => renderAltaForm(employee, button));
        dialogContent.appendChild(button);
    } else {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-outline-danger";
        button.textContent = "Dar de baja";
        button.addEventListener("click", () => renderBajaForm(employee, button));
        dialogContent.appendChild(button);
    }
}

async function reloadAndShow(id) {
    await loadEmployees();
    const employee = employees.find(item => String(item.id_empleado) === String(id));
    if (employee) renderEmployeeDetails(employee);
}

function renderBajaForm(employee, button) {
    const form = document.createElement("form");
    form.className = "employee-detail employee-detail-wide";
    form.innerHTML = `
        <label>Fecha de baja <input type="date" name="fecha" class="form-control" required></label>
        <label>Motivo <input name="motivo" class="form-control"></label>
        <p class="small mb-2">Se liberarán sus cuentas y equipo, y sus correos quedarán desactivados.</p>
        <p class="text-danger" role="alert" hidden></p>
        <button type="submit" class="btn btn-danger">Confirmar baja</button>`;
    form.addEventListener("submit", async event => {
        event.preventDefault();
        const submit = form.querySelector("button");
        const error = form.querySelector("[role=alert]");
        submit.disabled = true;
        try {
            const data = new FormData(form);
            await darDeBaja(employee.id_empleado, data.get("fecha"), data.get("motivo"));
            await reloadAndShow(employee.id_empleado);
        } catch (failure) {
            error.textContent = failure.message;
            error.hidden = false;
            submit.disabled = false;
        }
    });
    button.replaceWith(form);
}

function renderChecklist(employee) {
    const baja = bajas.find(item => item.id_empleado === String(employee.id_empleado));
    if (!baja) return;
    const old = baja.asignaciones;
    const office = officeAccounts.find(item => String(item.id_cuenta) === String(old.office));
    const kaspersky = kasperskyAccounts.find(item => String(item.id_kas) === String(old.kaspersky));
    appendDetail("Fecha de baja", baja.fecha);
    appendDetail("Motivo", baja.motivo);
    appendDetail("Tenía asignado", [
        `Office: ${office?.cuenta ?? "ninguna"}`,
        `Kaspersky: ${kaspersky?.cuenta_kas ?? "ninguna"}`,
        `Equipos: ${old.equipos.join(", ") || "ninguno"}`
    ].join(" · "), true);

    const box = document.createElement("fieldset");
    box.className = "employee-detail employee-detail-wide";
    [
        ["p_correo", "correo_eliminado", "Correo eliminado en el servidor"],
        ["p_office", "office_listo", "Office: contraseña cambiada y sesiones cerradas"],
        ["p_kaspersky", "kaspersky_listo", "Kaspersky: contraseña cambiada y dispositivo quitado"],
        ["p_equipo", "equipo_revisado", "Equipo revisado y sin cuentas de la persona"]
    ].forEach(([parameter, column, text]) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.name = parameter;
        input.checked = baja[column];
        label.append(input, ` ${text}`);
        box.appendChild(label);
    });
    box.addEventListener("change", async () => {
        const steps = Object.fromEntries(
            [...box.querySelectorAll("input")].map(input => [input.name, input.checked])
        );
        box.disabled = true;
        try {
            await actualizarBaja(employee.id_empleado, steps);
            await reloadAndShow(employee.id_empleado);
        } catch (failure) {
            box.disabled = false;
            window.alert(failure.message);
        }
    });
    dialogContent.appendChild(box);
}

function renderAltaForm(employee, button) {
    const id = String(employee.id_empleado);
    const old = bajas.find(item => String(item.id_empleado) === id)?.asignaciones ?? {};
    const form = document.createElement("form");
    form.className = "employee-detail employee-detail-wide employee-alta-form";

    const addField = (text, control) => {
        const label = document.createElement("label");
        control.classList.add("form-control");
        label.append(text, control);
        form.appendChild(label);
        return control;
    };

    // Cuentas disponibles (pueden compartirse); preselecciona la que tenía antes
    const addAccountSelect = (text, accounts, idKey, nameKey, ready, previous) => {
        const select = document.createElement("select");
        select.add(new Option("Sin cuenta", ""));
        accounts.filter(account => {
            const accountId = String(account[idKey]);
            const pending = bajas.some(item =>
                String(item.id_empleado) !== id && !item[ready] &&
                String(item.asignaciones[text.toLowerCase()]) === accountId);
            return !pending;
        }).forEach(account => {
            const isOld = String(account[idKey]) === String(previous);
            select.add(new Option(
                `${idKey === "id_kas"
                    ? `${account.licencia_kas || "Sin licencia"} · ${account[nameKey]}`
                    : account[nameKey]}${isOld ? " (la que tenía)" : ""}`,
                String(account[idKey]), isOld, isOld
            ));
        });
        return addField(text, select);
    };

    const date = document.createElement("input");
    date.type = "date";
    date.required = true;
    addField("Fecha de reingreso", date);

    const office = addAccountSelect("Office", officeAccounts, "id_cuenta", "cuenta",
        "office_listo", old.office);
    const kaspersky = addAccountSelect("Kaspersky", kasperskyAccounts, "id_kas", "cuenta_kas",
        "kaspersky_listo", old.kaspersky);

    const devices = document.createElement("select");
    devices.add(new Option("Sin equipo", ""));
    const oldDevices = (old.equipos ?? []).map(String);
    equipment.filter(item =>
        !item.responsable_equipo && !["Dañado", "Baja"].includes(item.estado_equipo)
    ).forEach(item => {
        const isOld = oldDevices.includes(String(item.id_equipo));
        devices.add(new Option(
            `${item.id_equipo} · ${item.nombre_equipo ?? ""}${isOld ? " (el que tenía)" : ""}`,
            String(item.id_equipo), isOld, isOld
        ));
    });
    addField("Equipo", devices);

    // Un campo de correo por empresa; se llena con el anterior si sigue registrado
    const emailInputs = companies.map(company => {
        const input = document.createElement("input");
        input.type = "email";
        input.value = getEmployeeEmails(employee, String(company.id_empresa))[0]
            ?.correo_electronico ?? "";
        addField(`Correo ${company.nombre_empresa} (opcional)`, input);
        return { company: company.id_empresa, input };
    });

    const error = document.createElement("p");
    error.className = "text-danger";
    error.setAttribute("role", "alert");
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "btn btn-success";
    submit.textContent = "Confirmar alta";
    form.append(error, submit);

    form.addEventListener("submit", async event => {
        event.preventDefault();
        submit.disabled = true;
        error.textContent = "";
        try {
            await reactivarEmpleado({
                p_id: id,
                p_fecha: date.value,
                p_office: office.value || null,
                p_kaspersky: kaspersky.value || null,
                p_equipos: devices.value ? [devices.value] : [],
                p_correos: emailInputs
                    .filter(item => item.input.value.trim())
                    .map(item => ({
                        empresa: item.company,
                        correo_electronico: item.input.value.trim()
                    }))
            });
            await reloadAndShow(id);
            showEmployeeDialogMessage("El empleado se dio de alta nuevamente.");
        } catch (failure) {
            error.textContent = failure.message;
            submit.disabled = false;
        }
    });
    button.replaceWith(form);
}

function openEmployeeDialog(employee) {
    selectedEmployeeId = String(employee.id_empleado);
    editButton.hidden = false;
    renderEmployeeDetails(employee);
    dialogName.textContent = displayValue(employee.nombre_empleado);
    if (typeof employeeDialog.showModal === "function") {
        employeeDialog.showModal();
    } else {
        employeeDialog.setAttribute("open", "");
    }
}

function addEmployeeEditorField(form, field, labelText, value) {
    const label = document.createElement("label");
    label.className = "employee-editor-field";
    const caption = document.createElement("span");
    caption.textContent = labelText;
    const input = document.createElement("input");
    input.className = "form-control";
    input.name = field;
    input.value = value ?? "";
    input.required = field === "nombre_empleado";
    label.append(caption, input);
    form.querySelector(".employee-editor-grid").appendChild(label);
}

function renderEmployeeEditor(employee, isNew = false) {
    const currentEmployee = employee ?? {};
    dialogEyebrow.textContent = isNew ? "Nuevo empleado" : "Editar empleado";
    dialogContent.replaceChildren();
    const form = document.createElement("form");
    form.className = "employee-editor-form";

    const section = document.createElement("section");
    section.className = "employee-editor-section";
    const heading = document.createElement("h4");
    heading.textContent = "Datos del empleado";
    const grid = document.createElement("div");
    grid.className = "employee-editor-grid";
    section.append(heading, grid);
    form.appendChild(section);

    addEmployeeEditorField(form, "nombre_empleado", "Nombre", currentEmployee.nombre_empleado);
    addEmployeeEditorField(form, "area_empleado", "Área", currentEmployee.area_empleado);
    addEmployeeEditorField(form, "cargo_empleado", "Cargo", currentEmployee.cargo_empleado);

    const accountLabel = document.createElement("label");
    accountLabel.className = "employee-editor-field";
    const accountCaption = document.createElement("span");
    accountCaption.textContent = "Cuenta de Office";
    const accountSelect = document.createElement("select");
    accountSelect.className = "form-select";
    accountSelect.name = "cuentaoffice_empleado";
    accountSelect.add(new Option("Sin cuenta asignada", ""));
    officeAccounts.filter(account => !bajas.some(baja =>
        !baja.office_listo && String(baja.asignaciones.office) === String(account.id_cuenta)
    )).forEach(account => {
        accountSelect.add(new Option(
            displayValue(account.cuenta, `ID ${account.id_cuenta}`),
            String(account.id_cuenta)
        ));
    });
    const currentAccountId = currentEmployee.cuentaoffice_empleado == null
        ? ""
        : String(currentEmployee.cuentaoffice_empleado);
    if (
        currentAccountId &&
        !Array.from(accountSelect.options).some(option => option.value === currentAccountId)
    ) {
        accountSelect.add(new Option(
            `Cuenta no encontrada (ID ${currentAccountId})`,
            currentAccountId
        ));
    }
    accountSelect.value = currentAccountId;
    accountLabel.append(accountCaption, accountSelect);
    grid.appendChild(accountLabel);

    if (isNew) {
        const kasperskyLabel = document.createElement("label");
        kasperskyLabel.className = "employee-editor-field";
        const kasperskyCaption = document.createElement("span");
        kasperskyCaption.textContent = "Cuenta de Kaspersky";
        const kasperskySelect = document.createElement("select");
        kasperskySelect.className = "form-select";
        kasperskySelect.name = "kaspersky_empleado";
        kasperskySelect.add(new Option("Sin cuenta asignada", ""));
        kasperskyAccounts.filter(account => !bajas.some(baja =>
            !baja.kaspersky_listo && String(baja.asignaciones.kaspersky) === String(account.id_kas)
        )).forEach(account => {
            const accountName = displayValue(account.cuenta_kas, `ID ${account.id_kas}`);
            const license = String(account.licencia_kas ?? "").trim();
            kasperskySelect.add(new Option(
                license ? `${accountName} · Licencia: ${license}` : accountName,
                String(account.id_kas)
            ));
        });
        kasperskyLabel.append(kasperskyCaption, kasperskySelect);
        grid.appendChild(kasperskyLabel);
    }

    const error = document.createElement("p");
    error.className = "text-danger employee-editor-error";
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
    saveButton.textContent = isNew ? "Añadir empleado" : "Guardar cambios";
    actions.append(cancelButton, saveButton);
    form.append(error, actions);
    dialogContent.appendChild(form);
    dialogContent.classList.add("is-editing");

    cancelButton.addEventListener("click", () => {
        if (isNew) {
            employeeDialog.close();
            return;
        }
        dialogName.textContent = displayValue(currentEmployee.nombre_empleado);
        renderEmployeeDetails(currentEmployee);
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        error.hidden = true;
        saveButton.disabled = true;
        const formData = new FormData(form);
        const changes = {
            nombre_empleado: String(formData.get("nombre_empleado") || "").trim(),
            area_empleado: String(formData.get("area_empleado") || "").trim() || null,
            cargo_empleado: String(formData.get("cargo_empleado") || "").trim() || null,
            cuentaoffice_empleado: formData.get("cuentaoffice_empleado") || null,
            ...(isNew
                ? { kaspersky_empleado: formData.get("kaspersky_empleado") || null }
                : {})
        };

        try {
            const savedEmployee = isNew
                ? await createEmployee(changes)
                : {
                    ...currentEmployee,
                    ...await updateEmployee(currentEmployee.id_empleado, changes)
                };
            const updatedEmployee = addEmployeeDisplayValues(savedEmployee);
            if (isNew) {
                employees.push(updatedEmployee);
                searchInput.value = "";
                companyFilter.value = "";
            } else {
                const index = employees.findIndex(item =>
                    String(item.id_empleado) === String(currentEmployee.id_empleado)
                );
                employees[index] = updatedEmployee;
            }
            renderEmployees();
            selectedEmployeeId = String(updatedEmployee.id_empleado);
            editButton.hidden = false;
            dialogName.textContent = displayValue(updatedEmployee.nombre_empleado);
            renderEmployeeDetails(updatedEmployee);
            showEmployeeDialogMessage(isNew
                ? "El empleado se agregó correctamente."
                : "Los cambios se guardaron correctamente.");
        } catch (saveError) {
            console.error(
                isNew
                    ? "No se pudo crear el empleado en Supabase."
                    : "No se pudo actualizar el empleado en Supabase.",
                saveError
            );
            error.textContent = saveError.message;
            error.hidden = false;
        } finally {
            saveButton.disabled = false;
        }
    });
}

function showEmployeeDialogMessage(text) {
    const message = document.createElement("div");
    message.className = "alert alert-success employee-dialog-message mb-0";
    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");
    message.textContent = text;
    dialogContent.prepend(message);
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
        officeAccounts = data.officeAccounts;
        kasperskyAccounts = data.kasperskyAccounts;
        equipment = data.equipment;
        bajas = data.bajas;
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

sortSelect.addEventListener("change", () => {
    renderEmployees();
});

statusFilter.addEventListener("change", () => {
    renderEmployees();
});

companyFilter.addEventListener("change", () => {
    renderEmployees();
});

document.getElementById("reloadEmployees").addEventListener("click", loadEmployees);
document.getElementById("addEmployeeButton").addEventListener("click", () => {
    selectedEmployeeId = null;
    editButton.hidden = true;
    dialogName.textContent = "Nuevo empleado";
    renderEmployeeEditor(null, true);
    if (typeof employeeDialog.showModal === "function") {
        employeeDialog.showModal();
    } else {
        employeeDialog.setAttribute("open", "");
    }
});
editButton.addEventListener("click", () => {
    const employee = employees.find(item =>
        String(item.id_empleado) === selectedEmployeeId
    );
    if (employee) renderEmployeeEditor(employee);
});
document.getElementById("closeEmployeeDialog").addEventListener("click", () => {
    employeeDialog.close();
});
employeeDialog.addEventListener("click", event => {
    if (event.target === employeeDialog) employeeDialog.close();
});

loadEmployees();