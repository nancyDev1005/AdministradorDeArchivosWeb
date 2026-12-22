import {
    createTicket,
    loadTicketFormOptions,
    loadTicketTopics
} from "../database/ticket-api.js";

const form = document.getElementById("ticketForm");
const employeeSelect = document.getElementById("ticketEmployee");
const emailSelect = document.getElementById("ticketEmail");
const topicSelect = document.getElementById("ticketTopic");
const detailInput = document.getElementById("ticketDetail");
const submitButton = document.getElementById("submitTicket");
const statusMessage = document.getElementById("ticketFormStatus");
const errorMessage = document.getElementById("ticketFormError");
const emailsByEmployee = new Map();

function setMessage(element, message) {
    element.textContent = message;
    element.hidden = !message;
}

function populateEmployees(options) {
    const namesById = new Map();
    options.forEach(option => {
        const employeeId = String(option.id_empleado);
        if (!namesById.has(employeeId)) {
            namesById.set(employeeId, option.nombre_empleado);
        }
        if (!emailsByEmployee.has(employeeId)) {
            emailsByEmployee.set(employeeId, []);
        }
        emailsByEmployee.get(employeeId).push(option);
    });

    [...namesById.entries()].forEach(([id, name]) => {
        employeeSelect.add(new Option(name, id));
    });

    if (!namesById.size) {
        throw new Error("No hay empleados con correo disponible para crear tickets.");
    }
}

function populateEmails(employeeId) {
    emailSelect.replaceChildren(new Option("Selecciona tu correo", ""));
    const emails = emailsByEmployee.get(employeeId) || [];
    emails.forEach(email => {
        emailSelect.add(new Option(email.correo_electronico, String(email.id_correo)));
    });
    emailSelect.disabled = emails.length === 0;
}

function populateTopics(topics) {
    topicSelect.replaceChildren(new Option("Selecciona un tema de ayuda", ""));
    topics.forEach(topic => {
        topicSelect.add(new Option(topic.nombre, topic.nombre));
    });
    if (!topics.length) {
        throw new Error("No hay temas de ayuda disponibles. Contacta al equipo de TI.");
    }
}

async function initializeForm() {
    submitButton.disabled = true;
    setMessage(statusMessage, "Cargando empleados, correos y temas de ayuda…");
    setMessage(errorMessage, "");

    try {
        const [options, topics] = await Promise.all([
            loadTicketFormOptions(),
            loadTicketTopics()
        ]);
        populateEmployees(options);
        populateTopics(topics);
        setMessage(statusMessage, "");
        submitButton.disabled = false;
    } catch (error) {
        console.error("No se pudieron cargar las opciones del formulario de tickets.", error);
        setMessage(statusMessage, "");
        setMessage(
            errorMessage,
            `${error.message} Revisa que exista la vista ticket_form_options y que ticket_temas_ayuda permita lectura en Supabase.`
        );
    }
}

employeeSelect.addEventListener("change", () => {
    populateEmails(employeeSelect.value);
});

form.addEventListener("submit", async event => {
    event.preventDefault();
    setMessage(errorMessage, "");
    setMessage(statusMessage, "");

    if (!form.reportValidity()) return;
    submitButton.disabled = true;
    submitButton.textContent = "Enviando…";

    try {
        await createTicket({
            detalle: detailInput.value.trim(),
            estado: "nuevo",
            tema_ayuda: topicSelect.value,
            nombre_empleadoT: employeeSelect.value,
            correo_empleadoT: emailSelect.value
        });
        form.reset();
        emailSelect.replaceChildren(new Option("Selecciona primero tu nombre", ""));
        emailSelect.disabled = true;
        setMessage(statusMessage, "Tu ticket se envió correctamente. El equipo de TI lo revisará pronto.");
    } catch (error) {
        console.error("No se pudo crear el ticket.", error);
        const setupHint = error.message.includes("tickets_detalle_check")
            ? "Ejecuta database/tickets-rls.sql para actualizar la restricción del detalle."
            : "Revisa los permisos, las políticas RLS y las restricciones de la tabla en Supabase.";
        setMessage(
            errorMessage,
            `${error.message} ${setupHint}`
        );
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Enviar ticket";
    }
});

initializeForm();
