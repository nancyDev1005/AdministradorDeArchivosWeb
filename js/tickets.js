import { loadTickets, updateTicket } from "../database/ticket-api.js";
import { getCurrentUser } from "../database/auth.js";

const tableBody = document.getElementById("ticketsTableBody");
const countLabel = document.getElementById("ticketsCount");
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
const ticketStatuses = ["nuevo", "en revisión"];

let tickets = [];
let employees = [];
let emails = [];
let ticketToClose = null;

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

function addCell(row, label, value) {
    const cell = document.createElement("td");
    cell.dataset.label = label;
    cell.textContent = value;
    row.appendChild(cell);
    return cell;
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

    if (status === "cerrado") {
        const statusLabel = document.createElement("span");
        statusLabel.className = "ticket-status-label";
        statusLabel.textContent = "Cerrado";
        statusControl.appendChild(statusLabel);
        cell.appendChild(statusControl);
        return;
    }

    const actions = document.createElement("div");
    actions.className = "ticket-status-actions";
    if (ticketStatuses.includes(status)) {
        const select = document.createElement("select");
        select.className = "ticket-status-select";
        select.setAttribute("aria-label", `Cambiar estado del ticket ${ticket.id}`);
        ticketStatuses.forEach(value => {
            select.add(new Option(value === "en revisión" ? "En revisión" : "Nuevo", value));
        });
        select.value = status;
        select.addEventListener("change", () => saveTicketStatus(ticket, select, statusControl));
        statusControl.appendChild(select);
    } else {
        const statusLabel = document.createElement("span");
        statusLabel.className = "ticket-status-label";
        statusLabel.textContent = displayValue(status);
        statusControl.appendChild(statusLabel);
    }
    actions.appendChild(statusControl);

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "btn btn-sm btn-outline-success ticket-close-button";
    closeButton.textContent = "Cerrar";
    closeButton.setAttribute("aria-label", `Cerrar ticket ${ticket.id}`);
    closeButton.addEventListener("click", () => openCloseTicketDialog(ticket));
    actions.appendChild(closeButton);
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

function renderTickets() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const selectedStatus = statusFilter.value;
    const visibleTickets = tickets.filter(ticket => {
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
            ticket.id,
            ticket.tema_ayuda,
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
        const row = document.createElement("tr");
        addCell(row, "Ticket", displayValue(ticket.id));
        addCell(row, "Tema de ayuda", displayValue(ticket.tema_ayuda));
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
        tableBody.appendChild(row);
    });

    countLabel.textContent = `${visibleTickets.length} ticket${visibleTickets.length === 1 ? "" : "s"}`;
    emptyState.classList.toggle("d-none", visibleTickets.length > 0);
    emptyState.querySelector("h5").textContent = tickets.length
        ? "No se encontraron tickets"
        : "No hay tickets";
    emptyState.querySelector("p").textContent = tickets.length
        ? "Prueba con otra búsqueda o cambia el filtro de estado."
        : "Los tickets que envíen los empleados aparecerán aquí.";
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

loadTicketList();
