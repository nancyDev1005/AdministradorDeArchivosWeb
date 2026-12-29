import { loadActivitiesData } from "../database/equipment-api.js";

const button = document.getElementById("generateReport");
const report = document.getElementById("activityReport");

// Área útil de una hoja carta horizontal con márgenes de 8 mm (en píxeles)
const PAGE_WIDTH = 990;
const PAGE_HEIGHT = 745;
const MIN_ZOOM = 0.6; // por debajo de esto ya no se lee

function text(value) {
    return value === null || value === undefined || String(value).trim() === ""
        ? "—"
        : String(value);
}

function dateKey(value) {
    const date = new Date(value);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function element(tag, content, className) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    if (className) node.className = className;
    return node;
}

function createTable(headers, rows, emptyMessage) {
    if (!rows.length) return element("p", emptyMessage);

    const table = element("table");
    const headRow = element("tr");
    headers.forEach(header => headRow.appendChild(element("th", header)));
    table.appendChild(element("thead")).appendChild(headRow);

    const body = table.appendChild(element("tbody"));
    rows.forEach(values => {
        const row = body.appendChild(element("tr"));
        values.forEach(value => row.appendChild(element("td", text(value))));
    });
    return table;
}

function buildReport({ activities, companies, employees }) {
    const company = id => companies.find(c => String(c.id_empresa) === String(id))
        ?.nombre_empresa || "Empresa sin nombre";
    const employee = id => employees.find(e => String(e.id_empleado) === String(id))
        ?.nombre_empleado;
    const priority = a => ["Alto", "Medio", "Bajo"].includes(a.prioridad)
        ? a.prioridad
        : a.urgente === true ? "Alto" : "Medio";
    const isFinalized = a =>
        String(a.status ?? "").trim().toLocaleLowerCase() === "finalizado";
    const byCompany = (a, b) =>
        company(a.empresa).localeCompare(company(b.empresa), "es") ||
        a.id_actividad - b.id_actividad;

    const today = new Date();
    // Se trabaja de lunes a sábado: el lunes (1) se toma el sábado, 2 días atrás
    const isMonday = today.getDay() === 1;
    const previousDay = new Date(today);
    previousDay.setDate(today.getDate() - (isMonday ? 2 : 1));
    const longDate = date => date.toLocaleDateString("es-MX", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
    });

    const registered = activities
        .filter(a => !isFinalized(a) && a.oculta_historial !== true)
        .sort(byCompany);
    // Incluye las ocultas con "Limpiar": de todos modos se concluyeron ayer
    const finished = activities
        .filter(a => isFinalized(a) && a.fecha_finalizacion &&
            dateKey(a.fecha_finalizacion) === dateKey(previousDay))
        .sort(byCompany);

    report.replaceChildren(
        element("h1", "Reporte de actividades · Área TI"),
        element("p", `Generado el ${longDate(today)}`),
        element("h2", `Actividades registradas (${registered.length})`),
        createTable(
            ["Prioridad", "Empresa", "Actividad", "Responsable", "Notas", "Status"],
            registered.map(a => [
                priority(a), company(a.empresa), a.actividad,
                employee(a.responsable), a.nota_actividad, a.status
            ]),
            "No hay actividades registradas."
        ),
        element("h2", `Concluidas ${isMonday ? "el" : "ayer,"} ${longDate(previousDay)} (${finished.length})`),
        createTable(
            ["Empresa", "Actividad", "Responsable", "Notas", "Hora"],
            finished.map(a => [
                company(a.empresa), a.actividad, employee(a.responsable), a.nota_actividad,
                new Date(a.fecha_finalizacion).toLocaleTimeString("es-MX", {
                    hour: "2-digit", minute: "2-digit"
                })
            ]),
            `No se concluyeron actividades ${isMonday ? "el sábado" : "ayer"}.`
        )
    );
}

// Reduce el reporte lo necesario para que quepa en una sola hoja
function fitToPage() {
    let zoom = 1;
    report.classList.add("is-measuring");
    report.style.zoom = "";
    report.style.width = `${PAGE_WIDTH}px`;
    while (report.scrollHeight * zoom > PAGE_HEIGHT && zoom > MIN_ZOOM) {
        zoom -= 0.02;
        report.style.width = `${PAGE_WIDTH / zoom}px`;
    }
    report.style.zoom = zoom;
    report.classList.remove("is-measuring");
}

button.addEventListener("click", async () => {
    const error = document.getElementById("activitiesError");
    button.disabled = true;
    error.hidden = true;
    try {
        buildReport(await loadActivitiesData()); // datos recién consultados
        fitToPage();
        window.print();
    } catch (exception) {
        console.error("No se pudo generar el reporte.", exception);
        error.textContent = `No se pudo generar el reporte: ${exception.message}`;
        error.hidden = false;
    } finally {
        button.disabled = false;
    }
});
