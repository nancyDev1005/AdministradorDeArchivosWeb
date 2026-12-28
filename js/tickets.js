import {
    createTicketTopic,
    deleteTicketTopic,
    loadTicketTopics,
    loadTickets,
    updateTicketTopic,
    updateTicket
} from "../database/ticket-api.js";
import { getCurrentUser } from "../database/auth.js";

const tableBody = document.getElementById("ticketsTableBody");
const countLabel = document.getElementById("ticketsCount");
const closedTicketHistoryBody = document.getElementById("closedTicketHistoryBody");
const closedTicketHistoryCount = document.getElementById("closedTicketHistoryCount");
const closedTicketHistoryEmpty = document.getElementById("closedTicketHistoryEmpty");
const ticketHistoryDateFilter = document.getElementById("ticketHistoryDateFilter");
const ticketHistoryCustomDateLabel = document.getElementById("ticketHistoryCustomDateLabel");
const ticketHistoryCustomDate = document.getElementById("ticketHistoryCustomDate");
const searchInput = document.getElementById("ticketSearch");
const statusFilter = document.getElementById("ticketStatusFilter");
const emptyState = document.getElementById("ticketsEmpty");
const errorMessage = document.getElementById("ticketsError");
const loadingMessage = document.getElementById("ticketsLoading");
const reloadButton = document.getElementById("reloadTickets");
const closeTicketDialog = document.getElementById("closeTicketDialog");
const closeTicketForm = document.getElementById("closeTicketForm");
const closeTicketComment = document.getElementById("closeTicketComment");
const closeTicketError = document.getElementById("closeTicketError");
const confirmCloseTicketButton = document.getElementById("confirmCloseTicket");
const cancelCloseTicketButton = document.getElementById("cancelCloseTicketButton");
const cancelCloseTicket = document.getElementById("cancelCloseTicket");
const addTicketTopicButton = document.getElementById("addTicketTopic");
const ticketTopicDialog = document.getElementById("ticketTopicDialog");
const ticketTopicForm = document.getElementById("ticketTopicForm");
const ticketTopicName = document.getElementById("ticketTopicName");
const ticketTopicError = document.getElementById("ticketTopicError");
const ticketTopicList = document.getElementById("ticketTopicList");
const ticketTopicListError = document.getElementById("ticketTopicListError");
const ticketTopicListView = document.getElementById("ticketTopicListView");
const ticketTopicEditor = document.getElementById("ticketTopicForm");
const newTicketTopicButton = document.getElementById("newTicketTopic");
const saveTicketTopicButton = document.getElementById("saveTicketTopic");
const cancelTicketTopicButton = document.getElementById("cancelTicketTopicButton");
const cancelTicketTopic = document.getElementById("cancelTicketTopic");
const ticketStatuses = ["nuevo", "en revisión"];
const ticketNotesDialog = document.getElementById("ticketNotesDialog");
const ticketNotesForm = document.getElementById("ticketNotesForm");
const ticketNotesInput = document.getElementById("ticketNotesInput");
const ticketNotesTitle = document.getElementById("ticketNotesTitle");
const ticketNotesError = document.getElementById("ticketNotesError");
const saveTicketNotesButton = document.getElementById("saveTicketNotes");
const cancelTicketNotesButton = document.getElementById("cancelTicketNotesButton");
const cancelTicketNotes = document.getElementById("cancelTicketNotes");

let tickets = [];
let employees = [];
let emails = [];
let ticketToClose = null;
let ticketTopics = [];
let editingTicketTopic = null;
let ticketToEditNotes = null;

function displayValue(value, fallback = "—") {
    return value === null || value === undefined || value === ""
        ? fallback
        : String(value);
}

function getRelatedValue(items, id, idField, valueField) {
    const related = items.find(item => String(item[idField]) === String(id));
    return related ? displayValue(related[valueField]) : "No encontrado";
}

function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return displayValue(value);
    return new Intl.DateTimeFormat("es-MX", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(date);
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

function matchesHistoryDateFilter(ticket) {
    const closedDate = getLocalDateKey(ticket.cerrado_en);
    if (!closedDate) return false;

    switch (ticketHistoryDateFilter.value) {
        case "today":
            return closedDate === getRelativeDateKey(0);
        case "yesterday":
            return closedDate === getRelativeDateKey(-1);
        case "two-days-ago":
            return closedDate === getRelativeDateKey(-2);
        case "custom":
            return Boolean(ticketHistoryCustomDate.value) &&
                closedDate === ticketHistoryCustomDate.value;
        default:
            return false;
    }
}

function addCell(row, label, value) {
    const cell = document.createElement("td");
    cell.dataset.label = label;
    cell.textContent = value;
    row.appendChild(cell);
    return cell;
}

function addPriorityCell(row, ticket) {
    const cell = addCell(row, "Prioridad", "");
    const currentPriority = ["alto", "medio", "bajo"].includes(ticket.prioridad)
        ? ticket.prioridad
        : "medio";
    const control = document.createElement("div");
    control.className = "ticket-priority-control";
    control.dataset.priority = currentPriority;

    const select = document.createElement("select");
    select.className = "ticket-priority-select";
    select.setAttribute("aria-label", `Cambiar prioridad del ticket ${ticket.folio}`);
    ["alto", "medio", "bajo"].forEach(priority => {
        const label = priority.charAt(0).toLocaleUpperCase() + priority.slice(1);
        select.add(new Option(label, priority));
    });
    select.value = currentPriority;
    select.addEventListener("change", () => saveTicketPriority(ticket, select, control));
    control.appendChild(select);
    cell.appendChild(control);
}

function addClosedCell(row, ticket) {
    const cell = addCell(row, "Cerrado", "");
    const closedDate = document.createElement("span");
    closedDate.textContent = formatDate(ticket.cerrado_en);
    cell.appendChild(closedDate);

    if (ticket.cerrado_por_nombre) {
        const closerName = document.createElement("small");
        closerName.className = "ticket-closed-by";
        closerName.textContent = ticket.cerrado_por_nombre;
        cell.appendChild(closerName);
    }
}

function showTicketError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}


function showTicketStatus(ticket, cell) {
    const status = String(ticket.estado ?? "");
    const statusControl = document.createElement("div");
    statusControl.className = "ticket-status-control";
    statusControl.dataset.status = status;

    const actions = document.createElement("div");
    actions.className = "ticket-status-actions";

    if (status === "cerrado") {
        const statusLabel = document.createElement("span");
        statusLabel.className = "ticket-status-label";
        statusLabel.textContent = "Cerrado";
        statusControl.appendChild(statusLabel);
    } else if (ticketStatuses.includes(status)) {
        const select = document.createElement("select");
        select.className = "ticket-status-select";
        select.setAttribute("aria-label", `Cambiar estado del ticket ${ticket.folio}`);

        ticketStatuses.forEach(value => {
            select.add(new Option(
                value === "en revisión" ? "En revisión" : "Nuevo",
                value
            ));
        });

        select.value = status;
        select.addEventListener("change", () =>
            saveTicketStatus(ticket, select, statusControl)
        );

        statusControl.appendChild(select);
    } else {
        const statusLabel = document.createElement("span");
        statusLabel.className = "ticket-status-label";
        statusLabel.textContent = displayValue(status);
        statusControl.appendChild(statusLabel);
    }

    actions.appendChild(statusControl);

    // Botón para agregar o editar notas
    const notesButton = document.createElement("button");
    notesButton.type = "button";
    notesButton.className = "btn btn-sm btn-outline-primary ticket-note-button";
    notesButton.innerHTML = '<i class="bi bi-pencil"></i>';
    notesButton.title = "Agregar o editar notas";
    notesButton.setAttribute(
        "aria-label",
        `Agregar o editar notas del ticket ${ticket.folio}`
    );

    notesButton.addEventListener("click", () =>
        openTicketNotesDialog(ticket)
    );

    actions.appendChild(notesButton);

    // El botón de cerrar solo aparece en tickets abiertos
    if (status !== "cerrado") {
        const closeButton = document.createElement("button");
        closeButton.type = "button";
        closeButton.className = "btn btn-sm btn-outline-success ticket-close-button";
        closeButton.textContent = "Cerrar";
        closeButton.setAttribute("aria-label", `Cerrar ticket ${ticket.folio}`);
        closeButton.addEventListener("click", () =>
            openCloseTicketDialog(ticket)
        );

        actions.appendChild(closeButton);
    }

    cell.appendChild(actions);
}


async function saveTicketStatus(ticket, select, statusControl) {
    const previousStatus = ticket.estado;
    select.disabled = true;
    statusControl.dataset.status = select.value;
    errorMessage.hidden = true;

    try {
        const updated = await updateTicket(ticket.id, { estado: select.value });
        replaceTicket(updated);
        populateStatusFilter();
        renderTickets();
    } catch (error) {
        console.error("No se pudo actualizar el estado del ticket en Supabase.", error);
        select.value = previousStatus;
        statusControl.dataset.status = previousStatus ?? "";
        showTicketError(`No se pudo guardar el estado: ${error.message}`);
    } finally {
        if (select.isConnected) select.disabled = false;
    }
}

async function saveTicketPriority(ticket, select, priorityControl) {
    const previousPriority = ["alto", "medio", "bajo"].includes(ticket.prioridad)
        ? ticket.prioridad
        : "medio";
    select.disabled = true;
    priorityControl.dataset.priority = select.value;
    errorMessage.hidden = true;

    try {
        const updated = await updateTicket(ticket.id, { prioridad: select.value });
        replaceTicket(updated);
        renderTickets();
    } catch (error) {
        console.error("No se pudo actualizar la prioridad del ticket en Supabase.", error);
        select.value = previousPriority;
        priorityControl.dataset.priority = previousPriority;
        showTicketError(`No se pudo guardar la prioridad: ${error.message}`);
    } finally {
        if (select.isConnected) select.disabled = false;
    }
}

function replaceTicket(updatedTicket) {
    const index = tickets.findIndex(ticket => String(ticket.id) === String(updatedTicket.id));
    if (index !== -1) tickets[index] = { ...tickets[index], ...updatedTicket };
}

function openCloseTicketDialog(ticket) {
    ticketToClose = ticket;
    closeTicketForm.reset();
    closeTicketComment.setCustomValidity("");
    closeTicketError.hidden = true;

    if (typeof closeTicketDialog.showModal === "function") {
        closeTicketDialog.showModal();
    } else {
        closeTicketDialog.setAttribute("open", "");
    }
    closeTicketComment.focus();
}


function openTicketNotesDialog(ticket) {
    ticketToEditNotes = ticket;

    ticketNotesForm.reset();
    ticketNotesError.hidden = true;

    ticketNotesTitle.textContent = `Notas del ticket ${ticket.folio}`;
    ticketNotesInput.value = ticket.notas_ticket ?? "";

    if (typeof ticketNotesDialog.showModal === "function") {
        ticketNotesDialog.showModal();
    } else {
        ticketNotesDialog.setAttribute("open", "");
    }

    ticketNotesInput.focus();
}

function dismissTicketNotesDialog() {
    if (typeof ticketNotesDialog.close === "function" && ticketNotesDialog.open) {
        ticketNotesDialog.close();
    } else {
        ticketNotesDialog.removeAttribute("open");
    }

    ticketToEditNotes = null;
}

async function saveTicketNotes(event) {
    event.preventDefault();

    if (!ticketToEditNotes) return;

    const notes = ticketNotesInput.value.trim();

    saveTicketNotesButton.disabled = true;
    ticketNotesError.hidden = true;

    try {
        const updated = await updateTicket(ticketToEditNotes.id, {
            notas_ticket: notes || null
        });

        replaceTicket(updated);

        dismissTicketNotesDialog();
        renderTickets();

    } catch (error) {
        console.error("No se pudieron guardar las notas del ticket.", error);

        ticketNotesError.textContent =
            `No se pudieron guardar las notas: ${error.message}`;

        ticketNotesError.hidden = false;

    } finally {
        saveTicketNotesButton.disabled = false;
    }
}


function dismissCloseTicketDialog() {
    if (typeof closeTicketDialog.close === "function" && closeTicketDialog.open) {
        closeTicketDialog.close();
    } else {
        closeTicketDialog.removeAttribute("open");
    }
    ticketToClose = null;
}

async function closeTicket(event) {
    event.preventDefault();
    if (!ticketToClose) return;

    const comment = closeTicketComment.value.trim();
    closeTicketComment.setCustomValidity(
        comment ? "" : "Escribe un comentario de cierre."
    );
    if (!closeTicketForm.reportValidity()) return;

    confirmCloseTicketButton.disabled = true;
    closeTicketError.hidden = true;
    errorMessage.hidden = true;

    try {
        const currentUser = getCurrentUser();
        const closerId = currentUser?.id;
        const closerName = currentUser?.user_metadata?.full_name ||
            currentUser?.user_metadata?.name ||
            currentUser?.email?.split("@")[0];
        if (!closerId || !closerName) {
            throw new Error("No se pudo obtener el usuario de la sesión para cerrar el ticket.");
        }

        const updated = await updateTicket(ticketToClose.id, {
            estado: "cerrado",
            comentario_cierre: comment,
            cerrado_en: new Date().toISOString(),
            cerrado_por_id: closerId,
            cerrado_por_nombre: closerName
        });
        replaceTicket(updated);
        dismissCloseTicketDialog();
        populateStatusFilter();
        ticketHistoryDateFilter.value = "today";
        ticketHistoryCustomDateLabel.hidden = true;
        renderTickets();
    } catch (error) {
        console.error("No se pudo cerrar el ticket en Supabase.", error);
        closeTicketError.textContent = `No se pudo cerrar el ticket: ${error.message}`;
        closeTicketError.hidden = false;
    } finally {
        confirmCloseTicketButton.disabled = false;
    }
}

function populateStatusFilter() {
    const selectedStatus = statusFilter.value;
    const statuses = [...new Set(tickets
        .filter(ticket => ticket.estado !== "cerrado")
        .map(ticket => String(ticket.estado ?? "").trim())
        .filter(Boolean))]
        .sort((first, second) => first.localeCompare(second, "es"));

    statusFilter.replaceChildren(new Option("Todos los estados", ""));
    statuses.forEach(status => {
        const label = status === "nuevo"
            ? "Nuevo"
            : status === "en revisión"
                ? "En revisión"
                : status === "cerrado"
                    ? "Cerrado"
                    : status;
        statusFilter.add(new Option(label, status));
    });
    statusFilter.value = statuses.includes(selectedStatus) ? selectedStatus : "";
}

function createTicketRow(ticket) {
    const row = document.createElement("tr");
    addCell(row, "Ticket", displayValue(ticket.folio));
    addCell(row, "Tema de ayuda", displayValue(ticket.tema_ayuda));
    addPriorityCell(row, ticket);
    addCell(row, "Detalle", displayValue(ticket.detalle));
    addCell(
        row,
        "Empleado",
        getRelatedValue(
            employees,
            ticket.nombre_empleadoT,
            "id_empleado",
            "nombre_empleado"
        )
    );
    addCell(
        row,
        "Correo",
        getRelatedValue(
            emails,
            ticket.correo_empleadoT,
            "id_correo",
            "correo_electronico"
        )
    );
    const statusCell = addCell(row, "Estado", "");
    showTicketStatus(ticket, statusCell);
    addCell(row, "Fecha", formatDate(ticket.creado_en));
    addClosedCell(row, ticket);
    addCell(row, "Comentario de cierre", displayValue(ticket.comentario_cierre));
    return row;
}

function renderClosedTickets() {
    const closedTickets = tickets
        .filter(ticket => ticket.estado === "cerrado" && matchesHistoryDateFilter(ticket))
        .sort((first, second) =>
            new Date(second.cerrado_en).getTime() - new Date(first.cerrado_en).getTime()
        );

    closedTicketHistoryBody.replaceChildren();
    closedTickets.forEach(ticket => {
        closedTicketHistoryBody.appendChild(createTicketRow(ticket));
    });

    closedTicketHistoryCount.textContent =
        `${closedTickets.length} ticket${closedTickets.length === 1 ? "" : "s"}`;
    closedTicketHistoryEmpty.classList.toggle("d-none", closedTickets.length > 0);
}

function renderTickets() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const selectedStatus = statusFilter.value;
    const activeTickets = tickets.filter(ticket => ticket.estado !== "cerrado");
    const visibleTickets = activeTickets.filter(ticket => {
        const employee = getRelatedValue(
            employees,
            ticket.nombre_empleadoT,
            "id_empleado",
            "nombre_empleado"
        );
        const email = getRelatedValue(
            emails,
            ticket.correo_empleadoT,
            "id_correo",
            "correo_electronico"
        );
        const searchable = [
            ticket.folio,
            ticket.tema_ayuda,
            ticket.prioridad,
            ticket.detalle,
            ticket.estado,
            ticket.cerrado_por_nombre,
            employee,
            email
        ].map(value => displayValue(value)).join(" ").toLocaleLowerCase();

        return (!selectedStatus || ticket.estado === selectedStatus) &&
            searchable.includes(query);
    });

    tableBody.replaceChildren();
    visibleTickets.forEach(ticket => {
        tableBody.appendChild(createTicketRow(ticket));
    });

    countLabel.textContent = `${visibleTickets.length} ticket${visibleTickets.length === 1 ? "" : "s"}`;
    emptyState.classList.toggle("d-none", visibleTickets.length > 0);
    emptyState.querySelector("h5").textContent = activeTickets.length
        ? "No se encontraron tickets"
        : "No hay tickets";
    emptyState.querySelector("p").textContent = activeTickets.length
        ? "Prueba con otra búsqueda o cambia el filtro de estado."
        : "Los tickets abiertos aparecerán aquí.";
    renderClosedTickets();
}

function showTicketTopicList() {
    editingTicketTopic = null;
    ticketTopicForm.reset();
    ticketTopicError.hidden = true;
    ticketTopicEditor.hidden = true;
    ticketTopicListView.hidden = false;
}

function openTicketTopicEditor(topic = null) {
    editingTicketTopic = topic;
    ticketTopicListView.hidden = true;
    ticketTopicEditor.hidden = false;
    ticketTopicError.hidden = true;
    ticketTopicForm.reset();
    ticketTopicName.value = topic ?? "";
    saveTicketTopicButton.innerHTML = topic
        ? '<i class="bi bi-check-lg me-1"></i>Guardar cambios'
        : '<i class="bi bi-plus-lg me-1"></i>Agregar tema';
    ticketTopicName.focus();
}

function renderTicketTopics() {
    ticketTopicList.replaceChildren();
    if (!ticketTopics.length) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "text-muted small mb-0";
        emptyMessage.textContent = "Todavía no hay temas de ayuda.";
        ticketTopicList.appendChild(emptyMessage);
        return;
    }

    ticketTopics.forEach(topic => {
        const item = document.createElement("div");
        item.className = "ticket-topic-item";

        const name = document.createElement("span");
        name.className = "ticket-topic-name";
        name.textContent = topic.nombre;

        const actions = document.createElement("div");
        actions.className = "ticket-topic-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "btn btn-sm btn-outline-primary";
        editButton.setAttribute("aria-label", `Editar tema ${topic.nombre}`);
        editButton.title = "Editar tema";
        editButton.innerHTML = '<i class="bi bi-pencil"></i>';
        editButton.addEventListener("click", () => openTicketTopicEditor(topic.nombre));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn btn-sm btn-outline-danger";
        deleteButton.setAttribute("aria-label", `Eliminar tema ${topic.nombre}`);
        deleteButton.title = "Eliminar tema";
        deleteButton.innerHTML = '<i class="bi bi-x-lg"></i>';
        deleteButton.addEventListener("click", () => removeTicketTopic(topic.nombre, deleteButton));

        actions.append(editButton, deleteButton);
        item.append(name, actions);
        ticketTopicList.appendChild(item);
    });
}

async function openTicketTopicDialog() {
    showTicketTopicList();
    ticketTopicListError.hidden = true;
    ticketTopicList.textContent = "Cargando temas…";
    if (typeof ticketTopicDialog.showModal === "function") {
        ticketTopicDialog.showModal();
    } else {
        ticketTopicDialog.setAttribute("open", "");
    }

    try {
        ticketTopics = await loadTicketTopics();
        renderTicketTopics();
    } catch (error) {
        console.error("No se pudieron cargar los temas de ayuda desde Supabase.", error);
        ticketTopicList.replaceChildren();
        ticketTopicListError.textContent = `No se pudieron cargar los temas de ayuda: ${error.message}`;
        ticketTopicListError.hidden = false;
    }
}

function dismissTicketTopicDialog() {
    if (typeof ticketTopicDialog.close === "function" && ticketTopicDialog.open) {
        ticketTopicDialog.close();
    } else {
        ticketTopicDialog.removeAttribute("open");
    }
}

async function saveTicketTopic(event) {
    event.preventDefault();
    const nombre = ticketTopicName.value.trim();
    if (!nombre) {
        ticketTopicName.setCustomValidity("Escribe el nombre del tema.");
        ticketTopicName.reportValidity();
        return;
    }
    ticketTopicName.setCustomValidity("");
    saveTicketTopicButton.disabled = true;
    ticketTopicError.hidden = true;

    try {
        if (editingTicketTopic) {
            const updatedTopic = await updateTicketTopic(editingTicketTopic, nombre);
            ticketTopics = ticketTopics.map(topic =>
                topic.nombre === editingTicketTopic ? updatedTopic : topic
            );
        } else {
            ticketTopics.push(await createTicketTopic(nombre));
        }
        ticketTopics.sort((first, second) => first.nombre.localeCompare(second.nombre, "es"));
        renderTicketTopics();
        showTicketTopicList();
    } catch (error) {
        console.error("No se pudo guardar el tema de ayuda en Supabase.", error);
        const errorDetails = error.message.toLocaleLowerCase();
        ticketTopicError.textContent = errorDetails.includes("ticket_temas_ayuda_nombre_ci")
            ? "Ya existe un tema con ese nombre."
            : errorDetails.includes("ticket_temas_ayuda")
                ? `${error.message} Revisa los permisos de escritura de ticket_temas_ayuda en Supabase.`
                : `No se pudo guardar el tema de ayuda: ${error.message}`;
        ticketTopicError.hidden = false;
    } finally {
        saveTicketTopicButton.disabled = false;
    }
}

async function removeTicketTopic(nombre, button) {
    if (!window.confirm(`¿Eliminar el tema "${nombre}"?`)) return;
    button.disabled = true;
    ticketTopicListError.hidden = true;

    try {
        await deleteTicketTopic(nombre);
        ticketTopics = ticketTopics.filter(topic => topic.nombre !== nombre);
        renderTicketTopics();
    } catch (error) {
        console.error("No se pudo eliminar el tema de ayuda en Supabase.", error);
        ticketTopicListError.textContent = `No se pudo eliminar el tema de ayuda: ${error.message}`;
        ticketTopicListError.hidden = false;
        button.disabled = false;
    }
}

async function loadTicketList() {
    reloadButton.disabled = true;
    loadingMessage.hidden = false;
    loadingMessage.textContent = "Cargando tickets…";
    errorMessage.hidden = true;

    try {
        const data = await loadTickets();
        tickets = data.tickets;
        employees = data.employees;
        emails = data.emails;
        populateStatusFilter();
        renderTickets();
        loadingMessage.hidden = true;
    } catch (error) {
        console.error("No se pudieron cargar los tickets desde Supabase.", error);
        loadingMessage.hidden = true;
        errorMessage.textContent =
            `${error.message} Revisa los permisos de lectura de tickets, empleados y correos.`;
        errorMessage.hidden = false;
    } finally {
        reloadButton.disabled = false;
    }
}

searchInput.addEventListener("input", renderTickets);
statusFilter.addEventListener("change", renderTickets);
reloadButton.addEventListener("click", loadTicketList);
closeTicketForm.addEventListener("submit", closeTicket);
cancelCloseTicketButton.addEventListener("click", dismissCloseTicketDialog);
cancelCloseTicket.addEventListener("click", dismissCloseTicketDialog);
closeTicketComment.addEventListener("input", () => closeTicketComment.setCustomValidity(""));
closeTicketDialog.addEventListener("close", () => { ticketToClose = null; });
closeTicketDialog.addEventListener("cancel", event => {
    if (confirmCloseTicketButton.disabled) event.preventDefault();
});
addTicketTopicButton.addEventListener("click", openTicketTopicDialog);
newTicketTopicButton.addEventListener("click", () => openTicketTopicEditor());
ticketTopicForm.addEventListener("submit", saveTicketTopic);
ticketTopicName.addEventListener("input", () => ticketTopicName.setCustomValidity(""));
cancelTicketTopicButton.addEventListener("click", showTicketTopicList);
cancelTicketTopic.addEventListener("click", dismissTicketTopicDialog);
ticketTopicDialog.addEventListener("cancel", event => {
    if (saveTicketTopicButton.disabled) event.preventDefault();
});
ticketHistoryDateFilter.addEventListener("change", () => {
    const isCustomDate = ticketHistoryDateFilter.value === "custom";
    ticketHistoryCustomDateLabel.hidden = !isCustomDate;
    if (isCustomDate && !ticketHistoryCustomDate.value) {
        ticketHistoryCustomDate.value = getRelativeDateKey(0);
    }
    renderClosedTickets();
});
ticketHistoryCustomDate.addEventListener("change", renderClosedTickets);
ticketHistoryCustomDate.value = getRelativeDateKey(0);
ticketHistoryCustomDateLabel.hidden = ticketHistoryDateFilter.value !== "custom";
ticketNotesForm.addEventListener("submit", saveTicketNotes);

cancelTicketNotesButton.addEventListener(
    "click",
    dismissTicketNotesDialog
);

cancelTicketNotes.addEventListener(
    "click",
    dismissTicketNotesDialog
);

ticketNotesDialog.addEventListener("close", () => {
    ticketToEditNotes = null;
});

ticketNotesDialog.addEventListener("cancel", event => {
    if (saveTicketNotesButton.disabled) {
        event.preventDefault();
    }
});

loadTicketList();
