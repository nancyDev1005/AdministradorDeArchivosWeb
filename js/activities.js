import {
    createActivity,
    loadActivitiesData,
    updateActivity
} from "../database/equipment-api.js";

const activityStatuses = [
    "Programado",
    "En proceso",
    "En espera de autorización",
    "Finalizado"
];
const otherStatusValue = "__otro__";
const tableBody = document.getElementById("activitiesTableBody");
const statusMessage = document.getElementById("activitiesStatus");
const errorMessage = document.getElementById("activitiesError");
const activityCount = document.getElementById("activityCount");
const searchInput = document.getElementById("employeeSearch");
const companyFilter = document.getElementById("companyFilter");
const emptyTitle = document.querySelector("#activitiesEmpty h5");
const emptyDescription = document.querySelector("#activitiesEmpty p");
const newActivityForm = document.getElementById("newActivityForm");
const newActivityCompany = document.getElementById("newActivityCompany");
const newActivityResponsible = document.getElementById("newActivityResponsible");
const newActivityStatus = document.getElementById("newActivityStatus");
const newActivityCustomStatus = document.getElementById("newActivityCustomStatus");
const newActivityFeedback = document.getElementById("newActivityFeedback");

let activities = [];
let companies = [];
let employees = [];
let newActivityFeedbackTimeout = null;

function displayValue(value) {
    return value === null || value === undefined || String(value).trim() === ""
        ? "—"
        : String(value);
}

function showNewActivityFeedback(message, isError = false) {
    clearTimeout(newActivityFeedbackTimeout);
    newActivityFeedback.className = `alert alert-${isError ? "danger" : "success"} mb-0`;
    newActivityFeedback.setAttribute("role", isError ? "alert" : "status");
    newActivityFeedback.textContent = message;
    newActivityFeedback.hidden = false;

    if (!isError) {
        newActivityFeedbackTimeout = window.setTimeout(() => {
            newActivityFeedback.hidden = true;
            newActivityFeedbackTimeout = null;
        }, 4000);
    }
}

function getCompanyName(id) {
    return companies.find(company => String(company.id_empresa) === String(id))
        ?.nombre_empresa || "Empresa sin nombre";
}

function getCompanyColorHue(id) {
    const companyIndex = companies.findIndex(
        company => String(company.id_empresa) === String(id)
    );
    return companyIndex < 0 || !companies.length
        ? 210
        : Math.round(companyIndex * 360 / companies.length);
}

function getEmployeeName(id) {
    return employees.find(employee => String(employee.id_empleado) === String(id))
        ?.nombre_empleado || (id == null ? "—" : `Empleado #${id}`);
}

function showActivityError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}

async function saveActivityStatus(activity, status, control, select, saveButton) {
    const previousStatus = activity.status ?? "";
    if (select) select.disabled = true;
    if (saveButton) saveButton.disabled = true;

    try {
        const updatedActivity = await updateActivity(activity.id_actividad, { status });
        const index = activities.findIndex(item =>
            String(item.id_actividad) === String(activity.id_actividad)
        );
        activities[index] = { ...activity, ...updatedActivity };
        errorMessage.hidden = true;
        renderActivities();
    } catch (error) {
        console.error("No se pudo actualizar el status de la actividad en Supabase.", error);
        control.dataset.status = previousStatus;
        if (select) {
            select.value = previousStatus;
            select.disabled = false;
        }
        if (saveButton) saveButton.disabled = false;
        showActivityError(`No se pudo guardar el status: ${error.message}`);
    }
}

async function toggleActivityUrgency(activity, button) {
    const urgent = activity.urgente !== true;
    button.disabled = true;

    try {
        const updatedActivity = await updateActivity(activity.id_actividad, {
            urgente: urgent
        });
        const index = activities.findIndex(item =>
            String(item.id_actividad) === String(activity.id_actividad)
        );
        activities[index] = {
            ...activity,
            ...updatedActivity,
            urgente: updatedActivity.urgente ?? urgent
        };
        errorMessage.hidden = true;
        renderActivities();
    } catch (error) {
        console.error("No se pudo actualizar la urgencia de la actividad en Supabase.", error);
        button.disabled = false;
        showActivityError(`No se pudo actualizar la urgencia: ${error.message}`);
    }
}

function createUrgencyButton(activity) {
    const isUrgent = activity.urgente === true;
    const button = document.createElement("button");
    button.type = "button";
    button.className = isUrgent
        ? "btn btn-sm btn-warning activity-urgent-button"
        : "btn btn-sm btn-outline-warning activity-urgent-button";
    button.setAttribute("aria-pressed", String(isUrgent));
    button.setAttribute(
        "aria-label",
        `${isUrgent ? "Quitar marca de urgente" : "Marcar urgente"}: ${displayValue(activity.actividad)}`
    );
    button.innerHTML = isUrgent
        ? '<i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>Urgente'
        : '<i class="bi bi-exclamation-triangle me-1" aria-hidden="true"></i>Marcar urgente';
    button.addEventListener("click", () => toggleActivityUrgency(activity, button));
    return button;
}

function createCustomStatusEditor(activity, control, select) {
    select.hidden = true;
    control.dataset.editing = "true";

    const editor = document.createElement("form");
    editor.className = "activity-status-editor";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "activity-status-input";
    input.setAttribute("aria-label", "Escribir otro status");
    input.placeholder = "Escribe el status";
    input.required = true;
    input.value = activityStatuses.includes(activity.status)
        ? ""
        : activity.status ?? "";

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "activity-status-save";
    saveButton.setAttribute("aria-label", "Guardar status");
    saveButton.innerHTML = '<i class="bi bi-check-lg" aria-hidden="true"></i>';

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "activity-status-cancel";
    cancelButton.setAttribute("aria-label", "Cancelar cambio de status");
    cancelButton.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>';
    cancelButton.addEventListener("click", renderActivities);

    editor.append(input, saveButton, cancelButton);
    control.appendChild(editor);
    input.focus();

    editor.addEventListener("submit", event => {
        event.preventDefault();
        const status = input.value.trim();
        if (!status) {
            input.setCustomValidity("Escribe un status.");
            input.reportValidity();
            return;
        }
        input.setCustomValidity("");
        saveActivityStatus(activity, status, control, select, saveButton);
    });
    input.addEventListener("input", () => input.setCustomValidity(""));
}

function createActivityStatusControl(activity) {
    const currentStatus = activity.status ?? "";
    const control = document.createElement("div");
    control.className = "activity-status-control";
    control.dataset.status = currentStatus;

    const select = document.createElement("select");
    select.className = "activity-status-select";
    select.setAttribute(
        "aria-label",
        `Cambiar status de ${displayValue(activity.actividad)}`
    );
    select.add(new Option("Selecciona un status", ""));
    activityStatuses.forEach(status => select.add(new Option(status, status)));

    const hasCustomStatus = currentStatus && !activityStatuses.includes(currentStatus);
    if (hasCustomStatus) select.add(new Option(currentStatus, currentStatus));
    select.add(new Option("Otro...", otherStatusValue));
    select.value = currentStatus;
    select.addEventListener("change", () => {
        if (select.value === otherStatusValue) {
            createCustomStatusEditor(activity, control, select);
            return;
        }
        control.dataset.status = select.value;
        if (select.value) {
            saveActivityStatus(activity, select.value, control, select);
        }
    });
    control.appendChild(select);
    return control;
}

function createActivityNotesEditor(activity) {
    const form = document.createElement("form");
    form.className = "activity-notes-editor";

    const input = document.createElement("textarea");
    input.className = "activity-notes-input";
    input.rows = 1;
    input.setAttribute(
        "aria-label",
        `Notas de ${displayValue(activity.actividad)}`
    );
    input.placeholder = "Escribe notas...";
    input.value = activity.nota_actividad ?? "";

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "btn btn-sm btn-outline-primary activity-notes-save";
    saveButton.textContent = "Guardar";

    form.append(input, saveButton);
    form.addEventListener("submit", async event => {
        event.preventDefault();
        saveButton.disabled = true;

        try {
            const updatedActivity = await updateActivity(activity.id_actividad, {
                nota_actividad: input.value
            });
            const index = activities.findIndex(item =>
                String(item.id_actividad) === String(activity.id_actividad)
            );
            activities[index] = { ...activity, ...updatedActivity };
            errorMessage.hidden = true;
            renderActivities();
        } catch (error) {
            console.error("No se pudieron guardar las notas de la actividad en Supabase.", error);
            saveButton.disabled = false;
            showActivityError(`No se pudieron guardar las notas: ${error.message}`);
        }
    });

    return form;
}

function renderActivities() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const companyId = companyFilter.value;
    const sortedActivities = [...activities].sort((first, second) =>
        getCompanyName(first.empresa).localeCompare(
            getCompanyName(second.empresa),
            "es",
            { sensitivity: "base" }
        ) || String(first.id_actividad).localeCompare(
            String(second.id_actividad),
            "es",
            { numeric: true }
        )
    );
    const filteredActivities = sortedActivities.filter(activity => {
        const companyName = getCompanyName(activity.empresa);
        const employeeName = getEmployeeName(activity.responsable);
        const matchesCompany = !companyId || String(activity.empresa) === companyId;
        const searchableValues = [
            activity.urgente ? "Urgente" : "",
            companyName,
            activity.actividad,
            employeeName,
            activity.nota_actividad,
            activity.status
        ];
        const matchesSearch = searchableValues.some(value =>
            displayValue(value).toLocaleLowerCase().includes(query)
        );
        return matchesCompany && matchesSearch;
    });

    tableBody.replaceChildren();
    filteredActivities.forEach(activity => {
        const row = document.createElement("tr");
        row.classList.toggle("is-urgent", activity.urgente === true);
        const values = [
            ["Prioridad", activity.urgente],
            ["Empresa", getCompanyName(activity.empresa)],
            ["Actividad", activity.actividad],
            ["Responsable", getEmployeeName(activity.responsable)],
            ["Notas", activity.nota_actividad],
            ["Status", activity.status]
        ];

        values.forEach(([label, value], index) => {
            const cell = document.createElement("td");
            cell.dataset.label = label;
            if (index === 0) {
                cell.appendChild(createUrgencyButton(activity));
            } else if (index === 1) {
                const companyBadge = document.createElement("span");
                companyBadge.className = "activity-company-name";
                const companyName = getCompanyName(activity.empresa);
                if (companyName.trim().toLocaleUpperCase() === "ABJ MANZANILLO") {
                    companyBadge.classList.add("activity-company-abj-manzanillo");
                }
                companyBadge.style.setProperty(
                    "--company-hue",
                    String(getCompanyColorHue(activity.empresa))
                );
                companyBadge.textContent = companyName;
                cell.appendChild(companyBadge);
            } else if (index === 5) {
                cell.appendChild(createActivityStatusControl(activity));
            } else if (index === 4) {
                cell.appendChild(createActivityNotesEditor(activity));
            } else {
                cell.textContent = displayValue(value);
            }
            row.appendChild(cell);
        });
        tableBody.appendChild(row);
    });

    activityCount.textContent =
        `${filteredActivities.length} ${filteredActivities.length === 1 ? "actividad" : "actividades"}`;
    emptyTitle.textContent = query || companyId
        ? "No hay coincidencias"
        : "No hay actividades visibles";
    emptyDescription.textContent = query || companyId
        ? "Prueba con otro término o selecciona otra empresa."
        : "Si la tabla tiene registros, revisa el permiso SELECT de RLS y la conexión a Supabase.";
    document.getElementById("activitiesEmpty").classList.toggle(
        "d-none",
        filteredActivities.length > 0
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

function populateNewActivityForm() {
    newActivityCompany.replaceChildren(new Option("Selecciona una empresa", ""));
    companies.forEach(company => {
        newActivityCompany.add(new Option(
            company.nombre_empresa,
            String(company.id_empresa)
        ));
    });

    newActivityResponsible.replaceChildren(new Option("Selecciona un responsable", ""));
    employees.forEach(employee => {
        newActivityResponsible.add(new Option(
            employee.nombre_empleado,
            String(employee.id_empleado)
        ));
    });
}

function updateCustomStatusVisibility() {
    const isCustomStatus = newActivityStatus.value === otherStatusValue;
    newActivityCustomStatus.hidden = !isCustomStatus;
    newActivityCustomStatus.required = isCustomStatus;
    if (!isCustomStatus) newActivityCustomStatus.value = "";
}

async function submitNewActivity(event) {
    event.preventDefault();
    clearTimeout(newActivityFeedbackTimeout);
    newActivityFeedbackTimeout = null;
    newActivityFeedback.hidden = true;

    const formData = new FormData(newActivityForm);
    const status = newActivityStatus.value === otherStatusValue
        ? newActivityCustomStatus.value.trim()
        : newActivityStatus.value;
    if (!status) {
        newActivityCustomStatus.setCustomValidity("Escribe un status.");
        newActivityCustomStatus.reportValidity();
        return;
    }
    newActivityCustomStatus.setCustomValidity("");

    const submitButton = newActivityForm.querySelector('[type="submit"]');
    submitButton.disabled = true;

    try {
        const activity = await createActivity({
            empresa: Number(formData.get("empresa")),
            actividad: String(formData.get("actividad") || "").trim(),
            responsable: Number(formData.get("responsable")),
            nota_actividad: String(formData.get("nota_actividad") || ""),
            status,
            urgente: formData.has("urgente")
        });
        activities.push(activity);
        searchInput.value = "";
        companyFilter.value = "";
        newActivityForm.reset();
        updateCustomStatusVisibility();
        renderActivities();
        showNewActivityFeedback("La actividad se agregó correctamente.");
    } catch (error) {
        console.error("No se pudo crear la actividad en Supabase.", error);
        showNewActivityFeedback(error.message, true);
    } finally {
        submitButton.disabled = false;
    }
}

async function loadActivities() {
    statusMessage.hidden = false;
    statusMessage.textContent = "Cargando actividades…";
    errorMessage.hidden = true;

    try {
        const data = await loadActivitiesData();
        activities = data.activities;
        companies = data.companies;
        employees = data.employees;
        populateCompanyFilter();
        populateNewActivityForm();
        renderActivities();
        statusMessage.hidden = true;
    } catch (error) {
        console.error("No se pudieron cargar actividades, empresas y responsables desde Supabase.", error);
        statusMessage.hidden = true;
        errorMessage.textContent = error instanceof TypeError
            ? "No se pudo conectar con Supabase. Revisa la conexión y las políticas RLS."
            : error.message;
        errorMessage.hidden = false;
    }
}

searchInput.addEventListener("input", renderActivities);
companyFilter.addEventListener("change", renderActivities);
newActivityStatus.addEventListener("change", updateCustomStatusVisibility);
newActivityCustomStatus.addEventListener("input", () =>
    newActivityCustomStatus.setCustomValidity("")
);
newActivityForm.addEventListener("submit", submitNewActivity);
document.getElementById("reloadActivities").addEventListener("click", loadActivities);

loadActivities();
