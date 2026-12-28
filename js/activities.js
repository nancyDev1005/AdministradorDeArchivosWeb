import {
    createActivity,
    hideFinalizedActivities,
    loadActivitiesData,
    updateActivity
} from "../database/equipment-api.js";

const activityStatuses = [
    "Sin iniciar",
    "Programado",
    "En proceso",
    "En espera de autorización",
    "Autorizado",
    "Rechazado"
];
const finalizedStatus = "Finalizado";
const otherStatusValue = "__otro__";
const tableBody = document.getElementById("activitiesTableBody");
const statusMessage = document.getElementById("activitiesStatus");
const errorMessage = document.getElementById("activitiesError");
const activityCount = document.getElementById("activityCount");
const searchInput = document.getElementById("employeeSearch");
const companyFilter = document.getElementById("companyFilter");
const historyButton = document.getElementById("toggleActivityHistory");
const emptyTitle = document.querySelector("#activitiesEmpty h5");
const emptyDescription = document.querySelector("#activitiesEmpty p");
const historyDialog = document.getElementById("activitiesHistoryDialog");
const historyTableBody = document.getElementById("finalizedActivitiesTableBody");
const historyCount = document.getElementById("finalizedActivityCount");
const historyEmpty = document.getElementById("finalizedActivitiesEmpty");
const historyFeedback = document.getElementById("activityHistoryFeedback");
const clearHistoryButton = document.getElementById("clearFinalizedActivities");
const clearHistoryConfirmDialog = document.getElementById("clearHistoryConfirmDialog");
const clearHistoryConfirmMessage = document.getElementById("clearHistoryConfirmMessage");
const confirmClearHistoryButton = document.getElementById("confirmClearHistory");
const historyDateFilter = document.getElementById("historyDateFilter");
const historyCustomDateLabel = document.getElementById("historyCustomDateLabel");
const historyCustomDate = document.getElementById("historyCustomDate");
const newActivityForm = document.getElementById("newActivityForm");
const newActivityCompany = document.getElementById("newActivityCompany");
const newActivityResponsible = document.getElementById("newActivityResponsible");
const newActivityStatus = document.getElementById("newActivityStatus");
const newActivityCustomStatus = document.getElementById("newActivityCustomStatus");
const newActivityPriority = document.getElementById("newActivityPriority");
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

function isActivityFinalized(activity) {
    return String(activity.status ?? "").trim().toLocaleLowerCase() ===
        finalizedStatus.toLocaleLowerCase();
}

function getActivityPriority(activity) {
    const priority = String(activity.prioridad ?? "").trim();
    if (["Alto", "Medio", "Bajo"].includes(priority)) return priority;
    return activity.urgente === true ? "Alto" : "Medio";
}

function createActivityPriorityControl(activity) {
    const control = document.createElement("div");
    control.className = "activity-priority-control";

    const select = document.createElement("select");
    select.className = "activity-priority-select";
    select.setAttribute(
        "aria-label",
        `Cambiar prioridad de ${displayValue(activity.actividad)}`
    );

    ["Alto", "Medio", "Bajo"].forEach(priority =>
        select.add(new Option(priority, priority))
    );
    select.value = getActivityPriority(activity);
    control.dataset.priority = select.value;
    control.classList.add(`activity-priority-${select.value.toLocaleLowerCase()}`);

    select.addEventListener("change", async () => {
        const priority = select.value;
        select.disabled = true;
        try {
            const updatedActivity = await updateActivity(activity.id_actividad, {
                prioridad: priority,
                urgente: priority === "Alto"
            });
            const index = activities.findIndex(item =>
                String(item.id_actividad) === String(activity.id_actividad)
            );
            activities[index] = {
                ...activity,
                ...updatedActivity,
                prioridad: updatedActivity.prioridad ?? priority,
                urgente: updatedActivity.urgente ?? priority === "Alto"
            };
            errorMessage.hidden = true;
            renderActivities();
            if (historyDialog.open) renderFinalizedHistory();
        } catch (error) {
            console.error("No se pudo actualizar la prioridad de la actividad.", error);
            select.value = getActivityPriority(activity);
            select.disabled = false;
            showActivityError(`No se pudo actualizar la prioridad: ${error.message}`);
        }
    });

    control.appendChild(select);
    return control;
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

function getSortedActivities(items) {
    return [...items].sort((first, second) =>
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
}

function createCompanyBadge(activity) {
    const companyBadge = document.createElement("span");
    const companyName = getCompanyName(activity.empresa);
    companyBadge.className = "activity-company-name";
    if (companyName.trim().toLocaleUpperCase() === "ABJ MANZANILLO") {
        companyBadge.classList.add("activity-company-abj-manzanillo");
    }
    companyBadge.style.setProperty(
        "--company-hue",
        String(getCompanyColorHue(activity.empresa))
    );
    companyBadge.textContent = companyName;
    return companyBadge;
}

function getLocalDateTimeValue(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
}

function getLocalDateKey(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getRelativeDateKey(daysOffset) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + daysOffset);
    return getLocalDateKey(date);
}

function matchesHistoryDateFilter(activity) {
    const filter = historyDateFilter.value;
    if (!filter) return true;

    const activityDateKey = getLocalDateKey(activity.fecha_finalizacion);
    if (!activityDateKey) return false;

    if (filter === "today") {
        return activityDateKey === getRelativeDateKey(0);
    }
    if (filter === "yesterday") {
        return activityDateKey === getRelativeDateKey(-1);
    }
    if (filter === "two-days-ago") {
        return activityDateKey === getRelativeDateKey(-2);
    }
    if (filter === "custom") {
        return Boolean(historyCustomDate.value) &&
            activityDateKey === historyCustomDate.value;
    }
    return true;
}

function showActivityError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}

async function saveActivityStatus(
    activity,
    status,
    control,
    select,
    saveButton,
    options = {}
) {
    const previousStatus = activity.status ?? "";
    if (select) select.disabled = true;
    if (saveButton) saveButton.disabled = true;

    try {
        const changes = { status };
        if (isActivityFinalized({ status })) {
            changes.urgente = false;
            changes.fecha_finalizacion = new Date().toISOString();
        } else if (isActivityFinalized(activity) || options.clearFinalizationDate) {
            changes.fecha_finalizacion = null;
        }
        if (options.clearUrgency) {
            changes.urgente = false;
        }
        const updatedActivity = await updateActivity(activity.id_actividad, changes);
        const index = activities.findIndex(item =>
            String(item.id_actividad) === String(activity.id_actividad)
        );
        activities[index] = {
            ...activity,
            ...updatedActivity,
            ...(changes.urgente === false
                ? { urgente: updatedActivity.urgente ?? false }
                : {}),
            ...(Object.prototype.hasOwnProperty.call(changes, "fecha_finalizacion")
                ? {
                    fecha_finalizacion:
                        updatedActivity.fecha_finalizacion ?? changes.fecha_finalizacion
                }
                : {})
        };
        errorMessage.hidden = true;
        renderActivities();
        if (historyDialog.open) renderFinalizedHistory();
        if (options.onSuccess) options.onSuccess();
    } catch (error) {
        console.error("No se pudo actualizar el status de la actividad en Supabase.", error);
        if (control) control.dataset.status = previousStatus;
        if (select) {
            select.value = previousStatus;
            select.disabled = false;
        }
        if (saveButton) saveButton.disabled = false;
        const message = `No se pudo guardar el status: ${error.message}`;
        if (options.onError) {
            options.onError(message);
        } else {
            showActivityError(message);
        }
    }
}

async function toggleActivityUrgency(activity, button) {
    const urgent = activity.urgente !== true;
    button.disabled = true;

    try {
        const updatedActivity = await updateActivity(activity.id_actividad, {
            urgente: urgent,
            prioridad: urgent ? "Alto" : "Medio"
        });
        const index = activities.findIndex(item =>
            String(item.id_actividad) === String(activity.id_actividad)
        );
        activities[index] = {
            ...activity,
            ...updatedActivity,
            urgente: updatedActivity.urgente ?? urgent,
            prioridad: updatedActivity.prioridad ?? (urgent ? "Alto" : "Medio")
        };
        errorMessage.hidden = true;
        renderActivities();
        if (historyDialog.open) renderFinalizedHistory();
    } catch (error) {
        console.error("No se pudo actualizar la urgencia de la actividad en Supabase.", error);
        button.disabled = false;
        showActivityError(`No se pudo actualizar la urgencia: ${error.message}`);
    }
}

function createUrgencyButton(activity) {
    const isFinalized = isActivityFinalized(activity);
    const isUrgent = activity.urgente === true;
    const button = document.createElement("button");
    button.type = "button";
    button.className = isFinalized && !isUrgent
        ? "btn btn-sm btn-outline-secondary activity-urgent-button"
        : isUrgent
            ? "btn btn-sm btn-warning activity-urgent-button"
            : "btn btn-sm btn-outline-warning activity-urgent-button";
    button.disabled = isFinalized && !isUrgent;
    button.setAttribute("aria-pressed", String(isUrgent));
    button.setAttribute(
        "aria-label",
        `${isFinalized && !isUrgent
            ? "Actividad finalizada sin urgencia"
            : isUrgent
                ? "Quitar marca de urgente"
                : "Marcar urgente"}: ${displayValue(activity.actividad)}`
    );
    button.innerHTML = isFinalized && !isUrgent
        ? '<i class="bi bi-check2 me-1" aria-hidden="true"></i>Sin urgencia'
        : isUrgent
            ? '<i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>Urgente'
            : '<i class="bi bi-exclamation-triangle me-1" aria-hidden="true"></i>Marcar urgente';
    if (!button.disabled) {
        button.addEventListener("click", () => toggleActivityUrgency(activity, button));
    }
    return button;
}

function createFinalizeButton(activity) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm btn-outline-success activity-finalize-button";
    button.setAttribute(
        "aria-label",
        `Finalizar actividad: ${displayValue(activity.actividad)}`
    );
    button.innerHTML = '<i class="bi bi-check2-circle me-1" aria-hidden="true"></i>Finalizar';
    button.addEventListener("click", () =>
        saveActivityStatus(activity, finalizedStatus, null, null, button)
    );
    return button;
}

function createRestoreActivityButton(activity) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm btn-outline-primary activity-restore-button";
    button.setAttribute(
        "aria-label",
        `Volver al registro como Programado: ${displayValue(activity.actividad)}`
    );
    button.innerHTML = '<i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Volver al registro';
    button.addEventListener("click", () =>
        saveActivityStatus(
            activity,
            "Programado",
            null,
            null,
            button,
            {
                clearUrgency: true,
                clearFinalizationDate: true,
                onError: message => showHistoryFeedback(message, true),
                onSuccess: () =>
                    showHistoryFeedback("La actividad volvió al registro con status Programado.")
            }
        )
    );
    return button;
}

function createActivityActionButtons(activity) {
    const actions = document.createElement("div");
    actions.className = "activity-row-actions";
    actions.appendChild(createUrgencyButton(activity));
    if (!isActivityFinalized(activity)) {
        actions.appendChild(createFinalizeButton(activity));
    }
    return actions;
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
    input.value = activityStatuses.includes(activity.status) ||
        isActivityFinalized(activity)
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
    if (hasCustomStatus) {
        const currentStatusOption = new Option(currentStatus, currentStatus);
        currentStatusOption.disabled = isActivityFinalized(activity);
        select.add(currentStatusOption);
    }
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
    const filteredActivities = getSortedActivities(activities).filter(activity => {
        const matchesActiveList =
            !isActivityFinalized(activity) && activity.oculta_historial !== true;
        const companyName = getCompanyName(activity.empresa);
        const employeeName = getEmployeeName(activity.responsable);
        const matchesCompany = !companyId || String(activity.empresa) === companyId;
        const searchableValues = [
            activity.urgente ? "Urgente" : "",
            getActivityPriority(activity),
            companyName,
            activity.actividad,
            employeeName,
            activity.nota_actividad,
            activity.status
        ];
        const matchesSearch = searchableValues.some(value =>
            displayValue(value).toLocaleLowerCase().includes(query)
        );
        return matchesActiveList && matchesCompany && matchesSearch;
    });

    tableBody.replaceChildren();
    filteredActivities.forEach(activity => {
        const row = document.createElement("tr");
        row.classList.toggle("is-urgent", activity.urgente === true);
        row.classList.toggle("is-authorized", activity.status === "Autorizado");
        const values = [
            ["Prioridad", getActivityPriority(activity)],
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
                cell.appendChild(createActivityPriorityControl(activity));
                cell.appendChild(createActivityActionButtons(activity));
            } else if (index === 1) {
                cell.appendChild(createCompanyBadge(activity));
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
        : "No hay actividades activas";
    emptyDescription.textContent = query || companyId
        ? "Prueba con otro término o selecciona otra empresa."
        : "Las actividades finalizadas se conservan en el historial.";
    document.getElementById("activitiesEmpty").classList.toggle(
        "d-none",
        filteredActivities.length > 0
    );
}

function createFinalizationDateEditor(activity) {
    const form = document.createElement("form");
    form.className = "activity-finalized-date-editor";

    const input = document.createElement("input");
    input.type = "datetime-local";
    input.className = "form-control form-control-sm";
    input.setAttribute(
        "aria-label",
        `Fecha y hora de finalización para ${displayValue(activity.actividad)}`
    );
    input.value = getLocalDateTimeValue(activity.fecha_finalizacion);
    input.required = true;

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "btn btn-sm btn-outline-primary";
    saveButton.setAttribute(
        "aria-label",
        `Guardar fecha de finalización para ${displayValue(activity.actividad)}`
    );
    saveButton.innerHTML = '<i class="bi bi-check-lg" aria-hidden="true"></i>';

    form.append(input, saveButton);
    form.addEventListener("submit", async event => {
        event.preventDefault();
        const date = new Date(input.value);
        if (Number.isNaN(date.getTime())) {
            input.setCustomValidity("Ingresa una fecha y hora válida.");
            input.reportValidity();
            return;
        }
        input.setCustomValidity("");
        input.disabled = true;
        saveButton.disabled = true;

        try {
            const fechaFinalizacion = date.toISOString();
            const updatedActivity = await updateActivity(activity.id_actividad, {
                fecha_finalizacion: fechaFinalizacion
            });
            const index = activities.findIndex(item =>
                String(item.id_actividad) === String(activity.id_actividad)
            );
            activities[index] = {
                ...activities[index],
                ...updatedActivity,
                fecha_finalizacion:
                    updatedActivity.fecha_finalizacion ?? fechaFinalizacion
            };
            renderFinalizedHistory();
            showHistoryFeedback("La fecha de finalización se actualizó correctamente.");
        } catch (error) {
            console.error("No se pudo actualizar la fecha de finalización.", error);
            input.disabled = false;
            saveButton.disabled = false;
            showHistoryFeedback(
                `No se pudo guardar la fecha: ${error.message}`,
                true
            );
        }
    });
    input.addEventListener("input", () => input.setCustomValidity(""));

    return form;
}

function renderFinalizedHistory() {
    const finalizedActivities = getSortedActivities(
        activities.filter(activity =>
            isActivityFinalized(activity) &&
            activity.oculta_historial !== true &&
            matchesHistoryDateFilter(activity)
        )
    );
    historyTableBody.replaceChildren();

    finalizedActivities.forEach(activity => {
        const row = document.createElement("tr");
        const values = [
            ["Empresa", createCompanyBadge(activity)],
            ["Actividad", displayValue(activity.actividad)],
            ["Responsable", displayValue(getEmployeeName(activity.responsable))],
            ["Prioridad", getActivityPriority(activity)],
            ["Notas", displayValue(activity.nota_actividad)],
            ["Fecha de finalización", createFinalizationDateEditor(activity)],
            ["Status", displayValue(activity.status)],
            ["Acciones", ""]
        ];

        values.forEach(([label, value], index) => {
            const cell = document.createElement("td");
            cell.dataset.label = label;
            if (index === 0) {
                cell.appendChild(value);
            } else if (index === 3) {
                const badge = document.createElement("span");
                badge.className =
                    `activity-priority-badge activity-priority-badge-${value.toLocaleLowerCase()}`;
                badge.textContent = value;
                cell.appendChild(badge);
            } else if (index === 5) {
                cell.appendChild(value);
            } else if (index === 7) {
                cell.appendChild(createRestoreActivityButton(activity));
            } else {
                cell.textContent = value;
            }
            row.appendChild(cell);
        });
        historyTableBody.appendChild(row);
    });

    historyCount.textContent =
        `${finalizedActivities.length} ${finalizedActivities.length === 1 ? "actividad finalizada" : "actividades finalizadas"}`;
    const hasDateFilter = Boolean(historyDateFilter.value);
    historyEmpty.classList.toggle("d-none", finalizedActivities.length > 0);
    const emptyTitle = historyEmpty.querySelector("h5");
    const emptyDescription = historyEmpty.querySelector("p");
    emptyTitle.textContent = hasDateFilter
        ? "No hay actividades para esta fecha"
        : "No hay actividades finalizadas";
    emptyDescription.textContent = hasDateFilter
        ? "Prueba con otra fecha o selecciona todas las fechas."
        : "Las actividades que finalices aparecerán aquí.";
    const hasFinalizedActivities = activities.some(activity =>
        isActivityFinalized(activity) && activity.oculta_historial !== true
    );
    clearHistoryButton.disabled = !hasFinalizedActivities;
    historyFeedback.hidden = true;
}

function showHistoryFeedback(message, isError = false) {
    historyFeedback.className = `alert alert-${isError ? "danger" : "success"} mb-3`;
    historyFeedback.setAttribute("role", isError ? "alert" : "status");
    historyFeedback.textContent = message;
    historyFeedback.hidden = false;
}

function openClearHistoryConfirmation() {
    const finalizedActivities = activities.filter(activity =>
        isActivityFinalized(activity) && activity.oculta_historial !== true
    );
    if (!finalizedActivities.length) return;

    clearHistoryConfirmMessage.textContent =
        `Se ocultarán ${finalizedActivities.length} ${
            finalizedActivities.length === 1 ? "actividad finalizada" : "actividades finalizadas"
        } del historial. Los registros quedaran guardados en la base de datos`;
    if (typeof clearHistoryConfirmDialog.showModal === "function") {
        clearHistoryConfirmDialog.showModal();
    } else {
        clearHistoryConfirmDialog.setAttribute("open", "");
    }
}

async function clearFinalizedHistory() {
    const finalizedActivities = activities.filter(activity =>
        isActivityFinalized(activity) && activity.oculta_historial !== true
    );
    if (!finalizedActivities.length) return;

    clearHistoryButton.disabled = true;
    historyFeedback.hidden = true;
    try {
        const hiddenActivities = await hideFinalizedActivities(
            finalizedActivities.map(activity => activity.id_actividad)
        );
        const hiddenIds = new Set(hiddenActivities.map(activity =>
            String(activity.id_actividad)
        ));
        activities = activities.map(activity =>
            hiddenIds.has(String(activity.id_actividad))
                ? { ...activity, oculta_historial: true }
                : activity
        );
        renderActivities();
        renderFinalizedHistory();

        if (hiddenActivities.length === finalizedActivities.length) {
            showHistoryFeedback(
                "El historial se limpió. Las actividades siguen guardadas en Supabase."
            );
        } else {
            showHistoryFeedback(
                `Se ocultaron ${hiddenActivities.length} de ${finalizedActivities.length} actividades. Verifica los permisos UPDATE de Supabase.`,
                true
            );
        }
    } catch (error) {
        console.error("No se pudieron ocultar las actividades finalizadas.", error);
        showHistoryFeedback(error.message, true);
        clearHistoryButton.disabled = false;
    }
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
            prioridad: String(formData.get("prioridad") || "Medio"),
            urgente: String(formData.get("prioridad") || "Medio") === "Alto" ||
                formData.has("urgente")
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
historyDateFilter.addEventListener("change", () => {
    const isCustom = historyDateFilter.value === "custom";
    historyCustomDateLabel.hidden = !isCustom;
    if (isCustom && !historyCustomDate.value) {
        historyCustomDate.value = getRelativeDateKey(0);
    }
    renderFinalizedHistory();
});
historyCustomDate.addEventListener("change", renderFinalizedHistory);
historyButton.addEventListener("click", () => {
    renderFinalizedHistory();
    if (typeof historyDialog.showModal === "function") {
        historyDialog.showModal();
    } else {
        historyDialog.setAttribute("open", "");
    }
});
clearHistoryButton.addEventListener("click", openClearHistoryConfirmation);
confirmClearHistoryButton.addEventListener("click", () => {
    clearHistoryConfirmDialog.close();
    clearFinalizedHistory();
});
document.getElementById("cancelClearHistory").addEventListener("click", () => {
    clearHistoryConfirmDialog.close();
});
clearHistoryConfirmDialog.addEventListener("click", event => {
    if (event.target === clearHistoryConfirmDialog) {
        clearHistoryConfirmDialog.close();
    }
});
document.getElementById("closeActivityHistory").addEventListener("click", () => {
    historyDialog.close();
});
historyDialog.addEventListener("click", event => {
    if (event.target === historyDialog) historyDialog.close();
});
newActivityStatus.addEventListener("change", updateCustomStatusVisibility);
newActivityCustomStatus.addEventListener("input", () =>
    newActivityCustomStatus.setCustomValidity("")
);
newActivityForm.addEventListener("submit", submitNewActivity);
document.getElementById("reloadActivities").addEventListener("click", loadActivities);

loadActivities();