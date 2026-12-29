import {
    createBackupDevice,
    updateBackupDevice,
    deleteBackupDevice,
    loadBackupSchedule,
    setBackupWeek,
    clearBackupWeeks
} from "../database/backup-schedule-api.js";
import {
    loadPrinterMaintenance,
    createPrinterMaintenance,
    deletePrinterMaintenance
} from "../database/printer-maintenance-api.js";
import {
    loadComputerMaintenanceSchedule,
    setComputerMaintenanceMonth,
    clearComputerMaintenanceMonths
} from "../database/computer-maintenance-api.js";
import {
    createComputerMaintenanceLog,
    loadComputerMaintenanceLog
} from "../database/computer-maintenance-log-api.js";
import {
    createCalendarActivity,
    deleteCalendarActivity,
    loadCalendarActivities,
    setCalendarActivityDate
} from "../database/calendar-activities-api.js";
import { showConfirm } from "./dialogs.js";

const CRONOGRAMAS = [
    {
        nombre: "Cronograma de Respaldos",
        icono: "bi-database-check",
        color: "#1d5fd1",
        meses: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        dia: 5
    },
    {
        nombre: "Cronograma de Mantenimiento de equipos de impresión",
        icono: "bi-printer",
        color: "#0f7a5f",
        meses: []
    },
    {
        nombre: "Cronograma de Mantenimiento de equipos de cómputo",
        tipo: "computo",
        icono: "bi-pc-display",
        color: "#a8480f",
        meses: [],
        dia: 19
    },
    {
        nombre: "Bitácora de mantenimiento de equipos de cómputo",
        tipo: "bitacora",
        icono: "bi-clipboard2-check",
        color: "#6b4bb8",
        meses: []
    }
];

const CAMPOS_BITACORA = [
    { campo: "cpu", nombre: "CPU", opciones: [["revisado", "✓"], ["no_revisado", "✗"]] },
    { campo: "teclado", nombre: "Teclado", opciones: [["revisado", "✓"], ["no_revisado", "✗"]] },
    { campo: "mouse", nombre: "Mouse", opciones: [["revisado", "✓"], ["no_revisado", "✗"]] },
    { campo: "pantalla", nombre: "Pantalla", opciones: [["revisado", "✓"], ["no_revisado", "✗"]] },
    { campo: "nobreak", nombre: "No break", opciones: [["ok", "OK"], ["no_tiene", "No tiene"]] },
    { campo: "sistema_operativo", nombre: "S.O.", opciones: [["ok", "OK"], ["no_tiene", "No tiene"]] },
    { campo: "depuracion_so", nombre: "Depuración S.O.", opciones: [["aplicado", "Aplicado"]] },
    { campo: "office", nombre: "Office", opciones: [["activado", "Activado"]] },
    { campo: "antivirus", nombre: "Antivirus", opciones: [["activado", "Activado"]] }
];

const ETIQUETAS_ESTADO_BITACORA = {
    revisado: "✓",
    no_revisado: "✗",
    ok: "OK",
    no_tiene: "No tiene",
    aplicado: "Aplicado",
    activado: "Activado"
};

const MESES = Array.from({ length: 12 }, (_, index) =>
    new Date(2000, index, 1).toLocaleDateString("es-MX", { month: "long" })
);
const SEMANAS = [1, 2, 3, 4];
const $ = id => document.getElementById(id);
let anio = new Date().getFullYear();
let elegido = null;
let equiposRespaldo = [];
let semanasCompletadas = new Set();
let solicitudRespaldo = 0;
let cargandoRespaldos = false;
let editandoRespaldo = null;
let impresoras = [];
let filtroImpresora = "";
let mantenimientosImpresoras = [];
let solicitudImpresoras = 0;
let cargandoImpresoras = false;
let equiposComputo = [];
let mesesProgramadosComputo = new Set();
let mesesAplicadosComputo = new Set();
let solicitudComputo = 0;
let cargandoComputo = false;
let registrosBitacora = [];
let equiposBitacora = [];
let anioBitacora = new Date().getFullYear();
let solicitudBitacora = 0;
let cargandoBitacora = false;
let actividadesCalendario = [];
let fechasActividadesCalendario = [];
let actividadSeleccionada = null;
let solicitudActividades = 0;
let actividadesCalendarioCargadas = false;


function escaparHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function mostrarMensaje(message, kind = "info") {
    const status = $("cronogramaStatus");
    status.textContent = message;
    status.className = `alert alert-${kind} mb-3`;
    status.hidden = !message;
}

function botonExportarPDF(year = anio) {
    return `<button type="button" class="btn btn-outline-primary btn-sm" data-export-pdf data-anio="${year}">
        <i class="bi bi-file-earmark-pdf me-1"></i>Exportar PDF
    </button>`;
}

function exportarTablaPDF(button) {
    const table = $("panel").querySelector("table");
    if (!table) {
        mostrarMensaje("No hay una tabla disponible para exportar.", "warning");
        return;
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
        mostrarMensaje("El navegador bloqueó la ventana de impresión. Permite ventanas emergentes e inténtalo de nuevo.", "warning");
        return;
    }

    const printDocument = printWindow.document;
    printDocument.open();
    printDocument.write(`<!doctype html>
        <html lang="es">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title></title>
                <style>
                    @page { size: landscape; margin: 12mm; }
                    body { color: #17233a; font: 10px Arial, sans-serif; }
                    h1 { margin: 0 0 4px; font-size: 16px; }
                    .year { margin: 0 0 14px; color: #5d6b82; font-size: 11px; }
                    table { width: 100%; border-collapse: collapse; table-layout: auto; }
                    th, td { padding: 4px; border: 1px solid #7d8795; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
                    th { background: #e9edf3 !important; font-weight: 700; }
                    thead { display: table-header-group; }
                    tr { break-inside: avoid; }
                    .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin: 44px 20px 24px; text-align: center; break-inside: avoid; }
                    .signature { display: flex; flex-direction: column; justify-content: flex-end; min-height: 62px; }
                    .signature-line { border-top: 1px solid #17233a; margin-bottom: 7px; }
                    .seal { width: 110px; height: 72px; margin: 0 auto; border: 1px solid #7d8795; display: grid; place-items: center; color: #5d6b82; font-weight: 700; letter-spacing: 2px; break-inside: avoid; }
                    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
                </style>
            </head>
            <body>
                <main>
                    <h1></h1>
                    <p class="year"></p>
                    <div class="table-container"></div>
                    <section class="signatures">
                        <div class="signature"><div class="signature-line"></div><strong>Director General<br>Jesus ALvarez Nila</strong></div>
                        <div class="signature"><div class="signature-line"></div><strong>Gerente General<br>Hilda Yuritzi Molina Hinojosa</strong></div>
                        <div class="signature"><div class="signature-line"></div><strong>Encargado de TI<br>Ing. Yair Yuseth Garcia Navarrete</strong></div>
                    </section>
                    
                </main>
            </body>
        </html>`);
    printDocument.close();

    const title = $("panel").querySelector("h4, h5")?.textContent.trim() || "Cronograma";
    printDocument.title = title;
    printDocument.querySelector("h1").textContent = title;
    printDocument.querySelector(".year").textContent = `Año ${button.dataset.anio || anio}`;

    const printableTable = table.cloneNode(true);
    const actionColumn = Array.from(printableTable.tHead.rows[0].cells)
        .findIndex(cell => cell.textContent.trim() === "Acción");
    if (actionColumn >= 0) {
        Array.from(printableTable.rows).forEach(row => {
            if (row.cells.length > actionColumn) {
                row.deleteCell(actionColumn);
                return;
            }
            const spanningCell = Array.from(row.cells).find(cell => cell.colSpan > 1);
            if (spanningCell) spanningCell.colSpan--;
        });
    }
    printableTable.querySelectorAll("td").forEach(cell => {
        const checkboxes = [...cell.querySelectorAll('input[type="checkbox"]')];
        if (!checkboxes.length) return;

        if (cell.classList.contains("cr-backup-check")) {
            cell.style.whiteSpace = "pre-line";
            cell.textContent = checkboxes
                .map(checkbox => `S${checkbox.dataset.semana} ${checkbox.checked ? "✓" : "—"}`)
                .join("\n");
            return;
        }

        const status = checkboxes.length === 1
            ? (checkboxes[0].checked ? "✓" : "—")
            : checkboxes.some(checkbox => checkbox.checked)
                ? checkboxes.map(checkbox => {
                    const label = checkbox.closest("label")?.textContent.trim() || "";
                    return `${label}: ${checkbox.checked ? "✓" : "—"}`;
                }).join(" · ")
                : "";
        cell.replaceChildren(printDocument.createTextNode(status));
    });
    printDocument.querySelector(".table-container").append(printableTable);

    printWindow.onafterprint = () => printWindow.close();
    printWindow.focus();
    printWindow.print();
}

function mostrarMensajeActividad(message, kind = "info") {
    const status = $("calendarActivityStatus");
    status.textContent = message;
    status.className = `alert alert-${kind} mb-3`;
    status.hidden = !message;
}

function claveFecha(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function configurarFechaActividad() {
    $("anioActividades").textContent = anio;
}

function fechaLegible(dateString) {
    const [year, month, day] = dateString.slice(0, 10).split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("es-MX", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });
}

function renderizarActividadesCalendario() {
    const list = $("calendarActivityList");
    $("calendarActivitiesEmpty").hidden = !actividadesCalendarioCargadas || actividadesCalendario.length > 0;
    const selectedActivity = actividadesCalendario.find(item =>
        String(item.id) === String(actividadSeleccionada)
    );
    $("calendarActivitySelection").textContent = selectedActivity
        ? `Actividad seleccionada: ${selectedActivity.actividad}. Haz clic en los días para marcarla o quitarla.`
        : actividadesCalendario.length
            ? "Selecciona una actividad de la leyenda antes de marcar los días."
            : "Agrega una actividad para empezar a marcar días.";
    list.innerHTML = actividadesCalendario.map(activity => {
        const color = /^#[0-9a-f]{6}$/i.test(activity.color) ? activity.color : "#7c3aed";
        const selected = String(activity.id) === String(actividadSeleccionada);
        return `
            <div class="cr-activity-entry">
                <button type="button" class="cr-activity-option" data-activity-select="${escaparHTML(activity.id)}"
                    aria-pressed="${selected}" style="--activity-color:${color}">
                    <span class="cr-activity-swatch" aria-hidden="true"></span>
                    <span>${escaparHTML(activity.actividad)}</span>
                </button>
                <button type="button" class="cr-activity-delete" data-activity-delete="${escaparHTML(activity.id)}"
                    aria-label="Eliminar actividad ${escaparHTML(activity.actividad)}">
                    <i class="bi bi-trash"></i>
                </button>
            </div>
        `;
    }).join("");
}

function fecha(mes, dia) {
    const result = new Date(anio, mes - 1, dia);
    if (result.getDay() === 6) result.setDate(result.getDate() + 2);
    if (result.getDay() === 0) result.setDate(result.getDate() + 1);
    return result;
}

function renderizarCalendario() {
    const activitiesById = new Map(actividadesCalendario.map(activity => [
        String(activity.id),
        activity
    ]));
    const hoy = new Date().toDateString();
    $("calendario").innerHTML = Array.from({ length: 12 }, (_, monthIndex) => {
        const nombre = new Date(anio, monthIndex).toLocaleDateString("es-MX", { month: "long" });
        const huecos = (new Date(anio, monthIndex, 1).getDay() + 6) % 7;
        const totalDias = new Date(anio, monthIndex + 1, 0).getDate();
        let html = ["L", "M", "M", "J", "V", "S", "D"]
            .map(day => `<span class="cab">${day}</span>`).join("")
            + "<span></span>".repeat(huecos);

        for (let day = 1; day <= totalDias; day++) {
            const date = new Date(anio, monthIndex, day);
            const currentDate = date.toDateString();
            const dateKey = claveFecha(date);
            const customActivities = fechasActividadesCalendario
                .filter(item => String(item.fecha).slice(0, 10) === dateKey)
                .map(item => activitiesById.get(String(item.actividad_id)))
                .filter(Boolean);
            const assignedColor = customActivities.length > 0
                ? (/^#[0-9a-f]{6}$/i.test(customActivities[0].color) ? customActivities[0].color : "#7c3aed")
                : "";
            const assignedColorStyle = assignedColor ? `style="--assigned-color:${assignedColor}"` : "";
            const classNames = [
                customActivities.length ? "actividad" : "",
                currentDate === hoy ? "hoy" : ""
            ].filter(Boolean).join(" ");
            const title = customActivities.map(activity => activity.actividad).join(" · ");
            const dateLabel = fechaLegible(dateKey);
            const details = title ? ` Eventos: ${title}` : "";
            const markers = customActivities.slice(0, 3).map(activity => {
                const color = /^#[0-9a-f]{6}$/i.test(activity.color) ? activity.color : "#7c3aed";
                return `<span class="cr-cal-marker" style="--activity-color:${color}" aria-hidden="true"></span>`;
            }).join("");
            const additionalMarkers = customActivities.length > 3
                ? `<span class="cr-cal-marker-more" aria-hidden="true">+${customActivities.length - 3}</span>`
                : "";
            const selectedActivity = activitiesById.get(String(actividadSeleccionada));
            const action = selectedActivity
                ? `Marcar o quitar ${selectedActivity.actividad}`
                : "Selecciona primero una actividad de la leyenda";
            html += `<button type="button" class="${classNames}" data-fecha="${dateKey}"
                ${assignedColorStyle}
                aria-label="${escaparHTML(action)} el ${escaparHTML(dateLabel)}.${escaparHTML(details)}"
                title="${escaparHTML(title || `${action} el ${dateLabel}`)}">
                <span class="cr-cal-day-number">${day}</span>
                <span class="cr-cal-markers">${markers}${additionalMarkers}</span>
            </button>`;
        }
        return `<div class="cr-mes"><h4>${nombre}</h4><div class="cr-dias">${html}</div></div>`;
    }).join("");
}

function renderizarCronogramas() {
    $("anio").textContent = anio;
    configurarFechaActividad();
    $("tipos").innerHTML = CRONOGRAMAS.map((cronograma, index) => `
        <button type="button" class="cr-tipo" style="--c:${cronograma.color}" data-i="${index}" aria-pressed="${elegido === index}">
            <i class="bi ${cronograma.icono}"></i>
            <span><strong>${cronograma.nombre}</strong><small>${cronograma.tipo === "bitacora"
                ? "Historial de revisiones por equipo"
                : index === 1
                    ? "Registro por fecha realizada"
                    : index === 2
                    ? "Meses asignados por equipo"
                    : `${cronograma.meses.length} fechas al año`}</small></span>
        </button>`).join("");

    const panel = $("panel");
    panel.hidden = elegido === null;
    if (elegido !== null) {
        const cronograma = CRONOGRAMAS[elegido];
        panel.style.setProperty("--c", cronograma.color);
        if (elegido === 0) {
            renderizarPanelRespaldos();
        } else if (elegido === 1) {
            renderizarPanelImpresoras();
        } else if (elegido === 2) {
            renderizarPanelComputadoras();
        } else if (cronograma.tipo === "bitacora") {
            renderizarPanelBitacora();
        } else {
            panel.innerHTML = `
                <h4 class="fw-bold">${cronograma.nombre} ${anio}</h4>
                <div class="table-responsive">
                    <table class="table align-middle mb-0">
                        <thead><tr><th>Fecha</th><th>Actividad</th></tr></thead>
                        <tbody>${cronograma.meses.map(month => `<tr>
                            <td>${fecha(month, cronograma.dia).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</td>
                            <td>${cronograma.actividad}</td></tr>`).join("")}
                        </tbody>
                    </table>
                </div>`;
        }
    }

    renderizarCalendario();
}

function renderizarPanelRespaldos() {
    const body = equiposRespaldo.length
        ? equiposRespaldo.map(device => `
            <tr>
                <th scope="row">${escaparHTML(device.id_equipo)}</th>
                <td>${escaparHTML(device.dispositivo)}</td>
                <td>${escaparHTML(device.ip)}</td>
                ${MESES.map((month, index) => `
                    <td class="cr-backup-check">
                        <div class="cr-backup-weeks">
                            ${SEMANAS.map(week => `
                                <label title="Semana ${week}">
                                    <span>${week}</span>
                                    <input type="checkbox" class="form-check-input" data-equipo="${escaparHTML(device.id_equipo)}"
                                        data-mes="${index + 1}" data-semana="${week}"
                                        aria-label="Respaldo de ${escaparHTML(device.dispositivo)}, semana ${week} de ${month} de ${anio}"
                                        ${semanasCompletadas.has(`${device.id_equipo}:${index + 1}:${week}`) ? "checked" : ""} ${cargandoRespaldos ? "disabled" : ""}>
                                </label>`).join("")}
                        </div>
                    </td>`).join("")}
                <td>
                    <div class="d-flex gap-1">
                        <button type="button" class="btn btn-outline-primary btn-sm"
                            data-editar-respaldo="${escaparHTML(device.id_equipo)}"
                            aria-label="Editar ${escaparHTML(device.dispositivo)}"
                            ${cargandoRespaldos ? "disabled" : ""}>
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button type="button" class="btn btn-outline-danger btn-sm"
                            data-eliminar="${escaparHTML(device.id_equipo)}"
                            aria-label="Eliminar ${escaparHTML(device.dispositivo)}"
                            ${cargandoRespaldos ? "disabled" : ""}>
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>`).join("")
        : `<tr><td class="text-muted text-center py-4" colspan="16">Aún no hay equipos en el cronograma.</td></tr>`;

    $("panel").innerHTML = `
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
            <div>
                <h4 class="fw-bold mb-1">Cronograma de Respaldos ${anio}</h4>
                <p class="text-muted mb-0">Registra cada equipo y marca cada semana cuando se complete su respaldo.</p>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
                <span class="badge text-bg-primary">48 respaldos al año por equipo</span>

                <button type="button" class="btn btn-outline-danger btn-sm"
                    id="clearBackupWeeks" ${cargandoRespaldos ? "disabled" : ""}>
                    <i class="bi bi-x-circle me-1"></i>Desmarcar todos
                </button>

                ${botonExportarPDF()}
            </div>
        </div>
        <div id="cronogramaStatus" class="alert alert-info mb-3" role="status" aria-live="polite" hidden></div>
        <form id="backupDeviceForm" class="cr-backup-form mb-4">
            <label class="form-label">
                ID
                <input class="form-control"
                    name="id_equipo"
                    type="text"
                    maxlength="80"
                    required
                    placeholder="ID del equipo"
                    ${editandoRespaldo !== null ? "readonly" : ""}
                    value="${editandoRespaldo !== null
                        ? escaparHTML(editandoRespaldo)
                        : ""}">
            </label>

            <label class="form-label">
                Dispositivo
                <input class="form-control"
                    name="dispositivo"
                    type="text"
                    maxlength="160"
                    required
                    placeholder="Nombre del equipo"
                    ${cargandoRespaldos ? "disabled" : ""}>
            </label>

            <label class="form-label">
                IP
                <input class="form-control"
                    name="ip"
                    type="text"
                    maxlength="45"
                    required
                    placeholder="Ej. 192.168.1.10"
                    ${cargandoRespaldos ? "disabled" : ""}>
            </label>

            <button type="submit" class="btn btn-primary"
                ${cargandoRespaldos ? "disabled" : ""}>
                <i class="bi ${editandoRespaldo !== null ? "bi-check-lg" : "bi-plus-lg"} me-1"></i>
                ${editandoRespaldo !== null ? "Guardar cambios" : "Agregar equipo"}
            </button>

            ${editandoRespaldo !== null ? `
                <button type="button" class="btn btn-outline-secondary"
                    id="cancelarEdicionRespaldo">
                    Cancelar
                </button>
            ` : ""}

        </form>
        <div class="table-responsive cr-backup-table-wrap">
            <table class="table table-bordered table-hover align-middle mb-0 cr-backup-table">
                <thead>
                    <tr>
                        <th scope="col">ID</th>
                        <th scope="col">Dispositivo</th>
                        <th scope="col">IP</th>
                        ${MESES.map(month => `<th scope="col" class="cr-backup-month">${month}</th>`).join("")}
                        <th scope="col">Acción</th>
                    </tr>
                </thead>
                <tbody>${body}</tbody>
            </table>
        </div>`;
}

function renderizarPanelImpresoras() {
    const registros = filtroImpresora
        ? mantenimientosImpresoras.filter(item => String(item.impresora_id) === filtroImpresora)
        : mantenimientosImpresoras;
    const bloqueado = cargandoImpresoras || !impresoras.length ? "disabled" : "";
    const opciones = impresoras.map(printer => `
        <option value="${escaparHTML(printer.id_impresora)}">
            ${escaparHTML(printer.nombre)} · ${escaparHTML(printer.modelo || "Sin modelo")} · ${escaparHTML(printer.codigo)}
        </option>`).join("");
    const opcionesFiltro = impresoras.map(printer => `
        <option value="${escaparHTML(printer.id_impresora)}"
            ${String(printer.id_impresora) === filtroImpresora ? "selected" : ""}>
            ${escaparHTML(printer.nombre)} · ${escaparHTML(printer.modelo || "Sin modelo")} · ${escaparHTML(printer.codigo)}
        </option>`).join("");

    const body = registros.length
        ? registros.map(item => `
            <tr>
                <td>${escaparHTML(fechaBitacora(item.fecha))}</td>
                <th scope="row">${escaparHTML(item.impresora_id)}</th>
                <td>${escaparHTML(item.impresoras?.codigo || "—")}</td>
                <td>${escaparHTML(item.impresoras?.nombre || "—")}</td>
                <td>${escaparHTML(item.impresoras?.area || "—")}</td>
                <td>${escaparHTML(item.impresoras?.responsable || "—")}</td>
                <td>${escaparHTML(item.tipo)}</td>
                <td class="cr-log-observations">${escaparHTML(item.detalle)}</td>
                <td class="text-nowrap">${item.costo == null ? "—" : Number(item.costo).toLocaleString("es-MX", { style: "currency", currency: "MXN" })}</td>
                <td><button type="button" class="btn btn-sm btn-outline-danger" data-eliminar-mantenimiento="${escaparHTML(item.id)}"
                    aria-label="Eliminar registro"><i class="bi bi-trash"></i></button></td>
            </tr>`).join("")
        : `<tr><td class="text-muted text-center py-4" colspan="10">${
            cargandoImpresoras ? "Cargando…" : `No hay mantenimientos registrados en ${anio}.`
        }</td></tr>`;

    $("panel").innerHTML = `
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
            <div>
                <h4 class="fw-bold mb-1">Mantenimiento de equipos de impresión ${anio}</h4>
                <p class="text-muted mb-0">Registra la fecha y el trabajo realizado cada vez que se dé mantenimiento.</p>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
                <label class="cr-printer-filter">
                    <span class="form-label mb-1">Ver impresora</span>
                    <select id="printerMaintenanceFilter" class="form-select" ${bloqueado}>
                        <option value="">Todas las impresoras</option>
                        ${opcionesFiltro}
                    </select>
                </label>
                <span class="badge text-bg-success">${registros.length} mantenimiento(s)</span>
                ${botonExportarPDF()}
            </div>
        </div>
        <div id="cronogramaStatus" class="alert alert-info mb-3" role="status" aria-live="polite" hidden></div>
        <form id="printerMaintenanceForm" class="cr-maintenance-log-form mb-4">
            <label class="form-label">
                Impresora
                <select class="form-select" name="impresora_id" required ${bloqueado}>
                    <option value="">Selecciona una impresora</option>
                    ${opciones}
                </select>
            </label>
            <label class="form-label">
                Fecha de mantenimiento
                <input class="form-control" name="fecha" type="date" value="${claveFecha(new Date())}" max="${claveFecha(new Date())}" required ${bloqueado}>
            </label>
            <label class="form-label">
                Tipo
                <select class="form-select" name="tipo" required ${bloqueado}>
                    <option value="">Selecciona el tipo</option>
                    <option>Preventivo</option>
                    <option>Correctivo</option>
                </select>
            </label>
            <label class="form-label">
                Costo (MXN)
                <input class="form-control" name="costo" type="number" min="0" step="0.01" placeholder="0.00" ${bloqueado}>
            </label>
            <label class="form-label cr-log-observations-input">
                ¿Qué se le hizo?
                <textarea class="form-control" name="detalle" rows="2" maxlength="2000" required
                    placeholder="Ej. Cambio de rodillo y limpieza de cabezal" ${bloqueado}></textarea>
            </label>
            <button type="submit" class="btn btn-primary" ${bloqueado}>
                <i class="bi bi-plus-lg me-1"></i>Guardar mantenimiento
            </button>
        </form>
        <div class="table-responsive cr-backup-table-wrap">
            <table class="table table-bordered table-hover align-middle mb-0 cr-backup-table">
                <thead>
                    <tr>
                        ${["Fecha", "ID", "Código", "Nombre", "Área", "Responsable", "Tipo", "Detalle", "Costo", "Acción"]
                            .map(titulo => `<th scope="col">${titulo}</th>`).join("")}
                    </tr>
                </thead>
                <tbody>${body}</tbody>
            </table>
        </div>`;
}

function renderizarPanelComputadoras() {
    const body = equiposComputo.length
        ? equiposComputo.map(equipment => `
            <tr>
                <th scope="row">${escaparHTML(equipment.id_equipo)}</th>
                <td>${escaparHTML(equipment.etiqueta || "Sin etiqueta")}</td>
                <td>${escaparHTML(equipment.responsable)}</td>
                <td>${escaparHTML(equipment.area)}</td>
                ${MESES.map((month, index) => {
                    const key = `${equipment.id_equipo}:${index + 1}`;
                    const scheduled = mesesProgramadosComputo.has(key);
                    const applied = mesesAplicadosComputo.has(key);
                    return `<td class="cr-backup-check">
                        <div class="cr-computer-month">
                            <label title="Programar mantenimiento">
                                P
                                <input type="checkbox" class="form-check-input" data-equipo-computo="${escaparHTML(equipment.id_equipo)}" data-mes="${index + 1}" data-tipo-computo="programado"
                                    aria-label="Programar mantenimiento de ${escaparHTML(equipment.etiqueta || `equipo ${equipment.id_equipo}`)} en ${month} de ${anio}"
                                    ${scheduled ? "checked" : ""} ${cargandoComputo || applied ? "disabled" : ""}>
                            </label>
                            <label title="Marcar mantenimiento como aplicado">
                                A
                                <input type="checkbox" class="form-check-input" data-equipo-computo="${escaparHTML(equipment.id_equipo)}" data-mes="${index + 1}" data-tipo-computo="aplicado"
                                    aria-label="Marcar como aplicado el mantenimiento de ${escaparHTML(equipment.etiqueta || `equipo ${equipment.id_equipo}`)} en ${month} de ${anio}"
                                    ${applied ? "checked" : ""} ${cargandoComputo || !scheduled ? "disabled" : ""}>
                            </label>
                        </div>
                    </td>`;
                }).join("")}
            </tr>`).join("")
        : `<tr><td class="text-muted text-center py-4" colspan="16">No hay equipos de cómputo en el inventario.</td></tr>`;

    $("panel").innerHTML = `
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
            <div>
                <h4 class="fw-bold mb-1">Mantenimiento de equipos de cómputo ${anio}</h4>
                <p class="text-muted mb-0">Programa los meses al inicio del año y luego marca cada mantenimiento cuando se aplique. Los datos se toman del inventario de equipos.</p>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
                <span class="badge text-bg-warning">P = programado · A = aplicado</span>

                <button type="button" class="btn btn-outline-danger btn-sm"
                    id="clearComputerMaintenance" ${cargandoComputo ? "disabled" : ""}>
                    <i class="bi bi-x-circle me-1"></i>Desmarcar todos
                </button>

                ${botonExportarPDF()}
            </div>
        </div>
        <div class="alert alert-warning" role="note">Esta programación puede variar por petición de la misma área por fallas en el equipo, realizando el inmediato mantenimiento de los mismos.</div>
        <div id="cronogramaStatus" class="alert alert-info mb-3" role="status" aria-live="polite" hidden></div>
        <div class="table-responsive cr-backup-table-wrap">
            <table class="table table-bordered table-hover align-middle mb-0 cr-backup-table">
                <thead>
                    <tr>
                        <th scope="col">ID</th>
                        <th scope="col">Etiqueta</th>
                        <th scope="col">Responsable</th>
                        <th scope="col">Área</th>
                        ${MESES.map(month => `<th scope="col" class="cr-backup-month">${month}</th>`).join("")}
                    </tr>
                </thead>
                <tbody>${body}</tbody>
            </table>
        </div>`;
}

function renderizarPanelBitacora() {
    const equipmentOptions = equiposBitacora.map(equipment => `
        <option value="${escaparHTML(equipment.id_equipo)}">
            ${escaparHTML(equipment.id_equipo)} · ${escaparHTML(equipment.etiqueta || "Sin etiqueta")} · ${escaparHTML(equipment.responsable)}
        </option>`).join("");

    $("panel").innerHTML = `
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
            <div>
                <h4 class="fw-bold mb-1">Bitácora de mantenimiento de equipos de cómputo</h4>
                <p class="text-muted mb-0">Registra cada revisión con su fecha; el historial conserva una fila por mantenimiento realizado.</p>
            </div>
            <span class="badge text-bg-primary">Historial de mantenimiento</span>
        </div>
        <div id="cronogramaStatus" class="alert alert-info mb-3" role="status" aria-live="polite" hidden></div>
        <form id="computerMaintenanceLogForm" class="cr-maintenance-log-form mb-4">
            <label class="form-label">
                Equipo
                <select class="form-select" name="equipo_id" required ${cargandoBitacora || !equiposBitacora.length ? "disabled" : ""}>
                    <option value="">Selecciona un equipo</option>
                    ${equipmentOptions}
                </select>
            </label>
            <label class="form-label">
                Fecha de mantenimiento
                <input class="form-control" name="fecha" type="date" value="${claveFecha(new Date())}" required ${cargandoBitacora ? "disabled" : ""}>
            </label>
            ${CAMPOS_BITACORA.map(field => `
                <label class="form-label">
                    ${field.nombre}
                    <select class="form-select" name="${field.campo}" ${cargandoBitacora ? "disabled" : ""}>
                        <option value="">Sin registrar</option>
                        ${field.opciones.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}
                    </select>
                </label>`).join("")}
            <label class="form-label cr-log-observations-input">
                Observaciones
                <textarea class="form-control" name="observaciones" maxlength="2000" rows="2"
                    placeholder="Notas del mantenimiento" ${cargandoBitacora ? "disabled" : ""}></textarea>
            </label>
            <button type="submit" class="btn btn-primary" ${cargandoBitacora || !equiposBitacora.length ? "disabled" : ""}>
                <i class="bi bi-plus-lg me-1"></i>Guardar mantenimiento
            </button>
        </form>
        ${!cargandoBitacora && !equiposBitacora.length
            ? `<p class="alert alert-warning">No hay equipos de cómputo disponibles en el inventario.</p>`
            : ""}
        <section id="maintenanceLogHistory">${renderizarHistorialBitacora()}</section>`;
}

function renderizarHistorialBitacora() {
    const years = [...new Set([
        new Date().getFullYear(),
        anioBitacora,
        ...registrosBitacora
            .map(record => Number(String(record.fecha).slice(0, 4)))
            .filter(year => Number.isInteger(year) && year >= 1 && year <= 9999)
    ])].sort((first, second) => second - first);

    const filteredRecords = registrosBitacora.filter(record =>
        Number(String(record.fecha).slice(0, 4)) === anioBitacora
    );
    const rows = filteredRecords.length
        ? filteredRecords.map(record => `
            <tr>
                <td>${escaparHTML(fechaBitacora(record.fecha))}</td>
                <th scope="row">${escaparHTML(record.equipo_id)}</th>
                <td>${escaparHTML(record.etiqueta || "Sin etiqueta")}</td>
                <td>${escaparHTML(record.responsable)}</td>
                <td>${escaparHTML(record.cargo)}</td>
                <td>${escaparHTML(record.area)}</td>
                ${CAMPOS_BITACORA.map(field => {
                    const value = record[field.campo];
                    return `<td title="${escaparHTML(ETIQUETAS_ESTADO_BITACORA[value] || "Sin registrar")}">${escaparHTML(ETIQUETAS_ESTADO_BITACORA[value] || "—")}</td>`;
                }).join("")}
                <td class="cr-log-observations">${escaparHTML(record.observaciones || "—")}</td>
            </tr>`).join("")
        : `<tr><td class="text-muted text-center py-4" colspan="16">${
            registrosBitacora.length
                ? `No hay mantenimientos registrados en ${anioBitacora}.`
                : "Aún no hay mantenimientos registrados."
        }</td></tr>`;

    return `
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <h5 class="fw-bold mb-0">Historial</h5>
            <div class="d-flex align-items-center gap-2">
                <label class="d-flex align-items-center gap-2 mb-0">
                    Año
                    <select id="maintenanceLogYear" class="form-select form-select-sm w-auto" aria-label="Filtrar bitácora por año">
                        ${years.map(year => `<option value="${year}" ${year === anioBitacora ? "selected" : ""}>${year}</option>`).join("")}
                    </select>
                </label>
                ${botonExportarPDF(anioBitacora)}
            </div>
        </div>
        <div class="table-responsive cr-backup-table-wrap">
            <table class="table table-bordered table-hover align-middle mb-0 cr-backup-table cr-maintenance-log-table">
                <thead>
                    <tr>
                        <th scope="col">Fecha</th>
                        <th scope="col">ID</th>
                        <th scope="col">Etiqueta</th>
                        <th scope="col">Responsable</th>
                        <th scope="col">Cargo</th>
                        <th scope="col">Área</th>
                        ${CAMPOS_BITACORA.map(field => `<th scope="col">${field.nombre}</th>`).join("")}
                        <th scope="col">Observaciones</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>`;
}

function fechaBitacora(dateString) {
    if (!dateString) return "—";
    const [year, month, day] = String(dateString).slice(0, 10).split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

async function cargarRespaldos() {
    const requestId = ++solicitudRespaldo;
    cargandoRespaldos = true;
    semanasCompletadas = new Set();
    renderizarPanelRespaldos();
    mostrarMensaje("Cargando equipos y respaldos…");

    try {
        const result = await loadBackupSchedule(anio);
        if (requestId !== solicitudRespaldo) return;
        equiposRespaldo = result.devices;
        semanasCompletadas = new Set(result.completedWeeks.map(item =>
            `${item.equipo_id}:${item.mes}:${item.semana}`
        ));
        cargandoRespaldos = false;
        renderizarPanelRespaldos();
        mostrarMensaje("");
        return true;
    } catch (error) {
        if (requestId !== solicitudRespaldo) return;
        console.error("No se pudo cargar el cronograma de respaldos.", error);
        cargandoRespaldos = false;
        renderizarPanelRespaldos();
        mostrarMensaje(`${error.message} Ejecuta database/backup-schedule.sql en Supabase y revisa sus políticas RLS.`, "danger");
        return false;
    }
}

async function cargarMantenimientoImpresoras() {
    const requestId = ++solicitudImpresoras;
    const year = anio;
    cargandoImpresoras = true;
    mantenimientosImpresoras = [];
    renderizarPanelImpresoras();
    mostrarMensaje("Cargando impresoras y mantenimientos…");

    try {
        const result = await loadPrinterMaintenance(year);
        if (requestId !== solicitudImpresoras) return;
        impresoras = result.printers;
        if (!impresoras.some(printer => String(printer.id_impresora) === filtroImpresora)) {
            filtroImpresora = "";
        }
        mantenimientosImpresoras = result.records;
        cargandoImpresoras = false;
        renderizarPanelImpresoras();
        mostrarMensaje("");
        return true;
    } catch (error) {
        if (requestId !== solicitudImpresoras) return;
        console.error("No se pudo cargar el mantenimiento de impresoras.", error);
        cargandoImpresoras = false;
        renderizarPanelImpresoras();
        mostrarMensaje(`${error.message} Ejecuta database/mantenimientos-impresoras.sql en Supabase y revisa sus políticas RLS.`, "danger");
        return false;
    }
}

async function cargarMantenimientoComputadoras() {
    const requestId = ++solicitudComputo;
    const year = anio;
    cargandoComputo = true;
    mesesProgramadosComputo = new Set();
    mesesAplicadosComputo = new Set();
    renderizarPanelComputadoras();
    mostrarMensaje("Cargando equipos y meses programados…");

    try {
        const result = await loadComputerMaintenanceSchedule(year);
        if (requestId !== solicitudComputo) return;
        equiposComputo = result.equipment;
        mesesProgramadosComputo = new Set(result.scheduledMonths.map(item =>
            `${item.equipo_id}:${item.mes}`
        ));
        mesesAplicadosComputo = new Set(result.scheduledMonths
            .filter(item => item.aplicado_en)
            .map(item => `${item.equipo_id}:${item.mes}`));
        cargandoComputo = false;
        renderizarPanelComputadoras();
        renderizarCalendario();
        mostrarMensaje("");
        return true;
    } catch (error) {
        if (requestId !== solicitudComputo) return;
        console.error("No se pudo cargar la programación de mantenimiento de equipos de cómputo.", error);
        cargandoComputo = false;
        renderizarPanelComputadoras();
        renderizarCalendario();
        mostrarMensaje(`${error.message} Ejecuta database/backup-schedule.sql en Supabase y revisa sus políticas RLS.`, "danger");
        return false;
    }
}

async function cargarBitacora() {
    const requestId = ++solicitudBitacora;
    cargandoBitacora = true;
    equiposBitacora = [];
    registrosBitacora = [];
    renderizarPanelBitacora();
    mostrarMensaje("Cargando equipos e historial de mantenimiento…");

    try {
        const result = await loadComputerMaintenanceLog();
        if (requestId !== solicitudBitacora) return false;
        equiposBitacora = result.equipment;
        registrosBitacora = result.records;
        cargandoBitacora = false;
        renderizarPanelBitacora();
        mostrarMensaje("");
        return true;
    } catch (error) {
        if (requestId !== solicitudBitacora) return false;
        console.error("No se pudo cargar la bitácora de mantenimiento de equipos de cómputo.", error);
        cargandoBitacora = false;
        renderizarPanelBitacora();
        mostrarMensaje(`${error.message} Ejecuta database/backup-schedule.sql en Supabase y revisa sus políticas RLS.`, "danger");
        return false;
    }
}

async function cargarActividadesCalendario(year) {
    const requestId = ++solicitudActividades;
    actividadesCalendario = [];
    fechasActividadesCalendario = [];
    actividadSeleccionada = null;
    actividadesCalendarioCargadas = false;
    $("addCalendarActivity").disabled = true;
    renderizarActividadesCalendario();
    renderizarCalendario();
    mostrarMensajeActividad("Cargando actividades…");

    try {
        const result = await loadCalendarActivities(year);
        if (requestId !== solicitudActividades) return false;
        actividadesCalendario = result.activities;
        fechasActividadesCalendario = result.dates;
        actividadesCalendarioCargadas = true;
        $("addCalendarActivity").disabled = false;
        renderizarActividadesCalendario();
        renderizarCalendario();
        mostrarMensajeActividad("");
        return true;
    } catch (error) {
        if (requestId !== solicitudActividades) return false;
        console.error("No se pudieron cargar las actividades del calendario.", error);
        $("addCalendarActivity").disabled = false;
        mostrarMensajeActividad(`${error.message} Ejecuta database/backup-schedule.sql en Supabase y revisa sus políticas RLS.`, "danger");
        return false;
    }
}

$("tipos").addEventListener("click", event => {
    const button = event.target.closest("button[data-i]");
    if (!button) return;
    const index = Number(button.dataset.i);
    elegido = elegido === index ? null : index;
    solicitudBitacora++;
    cargandoBitacora = false;
    renderizarCronogramas();
    if (elegido === 0) {
        solicitudImpresoras++;
        solicitudComputo++;
        cargandoImpresoras = false;
        cargandoComputo = false;
        cargarRespaldos();
    }
    else if (elegido === 1) {
        solicitudRespaldo++;
        solicitudComputo++;
        cargandoRespaldos = false;
        cargandoComputo = false;
        cargarMantenimientoImpresoras();
    }
    else if (elegido === 2) {
        solicitudRespaldo++;
        solicitudImpresoras++;
        cargandoRespaldos = false;
        cargandoImpresoras = false;
        cargarMantenimientoComputadoras();
    }
    else if (elegido === 3) {
        solicitudRespaldo++;
        solicitudImpresoras++;
        solicitudComputo++;
        cargandoRespaldos = false;
        cargandoImpresoras = false;
        cargandoComputo = false;
        cargarBitacora();
    }
    else {
        solicitudRespaldo++;
        solicitudImpresoras++;
        solicitudComputo++;
        cargandoRespaldos = false;
        cargandoImpresoras = false;
        cargandoComputo = false;
        mostrarMensaje("");
    }
});

$("panel").addEventListener("submit", async event => {
    if (event.target.id !== "computerMaintenanceLogForm") return;
    event.preventDefault();
    const form = event.target;
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const submitButton = form.querySelector('button[type="submit"]');
    const log = {
        equipo_id: formData.get("equipo_id"),
        fecha: formData.get("fecha"),
        observaciones: formData.get("observaciones")
    };
    CAMPOS_BITACORA.forEach(field => {
        log[field.campo] = formData.get(field.campo);
    });
    submitButton.disabled = true;
    mostrarMensaje("Guardando mantenimiento…");

    try {
        await createComputerMaintenanceLog(log);
        anioBitacora = Number(String(log.fecha).slice(0, 4));
        if (elegido !== 3) return;
        if (await cargarBitacora()) {
            mostrarMensaje("El mantenimiento se agregó a la bitácora.", "success");
        }
    } catch (error) {
        console.error("No se pudo guardar el mantenimiento de equipo de cómputo.", error);
        mostrarMensaje(error.message, "danger");
        submitButton.disabled = false;
    }
});

$("panel").addEventListener("change", event => {
    if (event.target.id !== "maintenanceLogYear") return;
    const selectedYear = Number(event.target.value);
    if (!Number.isInteger(selectedYear)) {
        mostrarMensaje("Selecciona un año válido.", "warning");
        return;
    }

    anioBitacora = selectedYear;
    $("maintenanceLogHistory").innerHTML = renderizarHistorialBitacora();
});

$("calendarActivityForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const submitButton = $("addCalendarActivity");
    const formData = new FormData(form);
    submitButton.disabled = true;
    mostrarMensajeActividad("Guardando actividad…");

    try {
        const activity = await createCalendarActivity(
            formData.get("actividad"),
            formData.get("color")
        );
        actividadesCalendario.push(activity);
        actividadesCalendarioCargadas = true;
        actividadSeleccionada = activity.id;
        form.reset();
        renderizarActividadesCalendario();
        renderizarCalendario();
        mostrarMensajeActividad(`Se agregó «${activity.actividad}». Ahora haz clic en los días que le corresponden.`, "success");
    } catch (error) {
        console.error("No se pudo agregar la actividad al calendario.", error);
        mostrarMensajeActividad(error.message, "danger");
    } finally {
        submitButton.disabled = false;
    }
});

$("calendarActivityList").addEventListener("click", async event => {
    const selectButton = event.target.closest("button[data-activity-select]");
    if (selectButton) {
        const activityId = selectButton.dataset.activitySelect;
        actividadSeleccionada = String(actividadSeleccionada) === activityId
            ? null
            : activityId;
        renderizarActividadesCalendario();
        renderizarCalendario();
        const activity = actividadesCalendario.find(item => String(item.id) === activityId);
        mostrarMensajeActividad(
            actividadSeleccionada
                ? `Actividad seleccionada: ${activity.actividad}. Haz clic en los días para marcarla o quitarla.`
                : "Selecciona una actividad de la leyenda antes de marcar los días.",
            "info"
        );
        return;
    }

    const deleteButton = event.target.closest("button[data-activity-delete]");
    if (!deleteButton) return;
    const activityId = deleteButton.dataset.activityDelete;
    const activity = actividadesCalendario.find(item => String(item.id) === activityId);
    if (!activity || !window.confirm(`¿Eliminar «${activity.actividad}» y todas sus fechas del calendario?`)) return;

    deleteButton.disabled = true;
    try {
        await deleteCalendarActivity(activityId);
        actividadesCalendario = actividadesCalendario.filter(item => String(item.id) !== activityId);
        fechasActividadesCalendario = fechasActividadesCalendario.filter(item =>
            String(item.actividad_id) !== activityId
        );
        if (String(actividadSeleccionada) === activityId) actividadSeleccionada = null;
        renderizarActividadesCalendario();
        renderizarCalendario();
        mostrarMensajeActividad("La actividad y sus fechas se eliminaron.", "success");
    } catch (error) {
        console.error("No se pudo eliminar la actividad del calendario.", error);
        mostrarMensajeActividad(error.message, "danger");
        deleteButton.disabled = false;
    }
});

$("calendario").addEventListener("click", async event => {
    const dayButton = event.target.closest("button[data-fecha]");
    if (!dayButton) return;
    const activity = actividadesCalendario.find(item =>
        String(item.id) === String(actividadSeleccionada)
    );
    if (!activity) {
        mostrarMensajeActividad("Agrega una actividad y selecciónala en la leyenda antes de marcar días.", "warning");
        return;
    }

    const date = dayButton.dataset.fecha;
    const alreadyAssigned = fechasActividadesCalendario.some(item =>
        String(item.actividad_id) === String(activity.id) &&
        String(item.fecha).slice(0, 10) === date
    );
    dayButton.disabled = true;
    try {
        await setCalendarActivityDate(activity.id, date, !alreadyAssigned);
        if (alreadyAssigned) {
            fechasActividadesCalendario = fechasActividadesCalendario.filter(item =>
                !(String(item.actividad_id) === String(activity.id) && String(item.fecha).slice(0, 10) === date)
            );
        } else {
            fechasActividadesCalendario.push({
                actividad_id: activity.id,
                fecha: date
            });
        }
        renderizarCalendario();
        mostrarMensajeActividad(
            `${activity.actividad}: ${alreadyAssigned ? "se quitó" : "se marcó"} el ${fechaLegible(date)}.`,
            "success"
        );
    } catch (error) {
        console.error("No se pudo actualizar la fecha de la actividad.", error);
        mostrarMensajeActividad(error.message, "danger");
        dayButton.disabled = false;
    }
});

$("panel").addEventListener("submit", async event => {
    if (event.target.id !== "backupDeviceForm") return;

    event.preventDefault();

    const form = event.target;
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const submitButton = form.querySelector('button[type="submit"]');

    const device = {
        id_equipo: formData.get("id_equipo"),
        dispositivo: formData.get("dispositivo"),
        ip: formData.get("ip")
    };

    const esEdicion = editandoRespaldo !== null;

    submitButton.disabled = true;
    mostrarMensaje(
        esEdicion ? "Actualizando equipo…" : "Guardando equipo…"
    );

    try {
        if (esEdicion) {
            await updateBackupDevice(editandoRespaldo, device);

            editandoRespaldo = null;

            if (await cargarRespaldos()) {
                mostrarMensaje(
                    "Los datos del equipo se actualizaron correctamente.",
                    "success"
                );
            }
        } else {
            await createBackupDevice(device);

            form.reset();

            if (await cargarRespaldos()) {
                mostrarMensaje(
                    "El equipo se agregó al cronograma.",
                    "success"
                );
            }
        }

    } catch (error) {
        console.error("No se pudo guardar el equipo.", error);
        mostrarMensaje(error.message, "danger");
        submitButton.disabled = false;
    }
});

$("panel").addEventListener("change", async event => {
    const checkbox = event.target.closest('input[type="checkbox"][data-equipo][data-mes][data-semana]');
    if (!checkbox) return;
    const deviceId = checkbox.dataset.equipo;
    const month = Number(checkbox.dataset.mes);
    const week = Number(checkbox.dataset.semana);
    const year = anio;
    const isChecked = checkbox.checked;
    checkbox.disabled = true;

    try {
        await setBackupWeek(deviceId, year, month, week, isChecked);
        if (anio === year) {
            const key = `${deviceId}:${month}:${week}`;
            if (isChecked) semanasCompletadas.add(key);
            else semanasCompletadas.delete(key);
            checkbox.disabled = false;
            if (elegido === 0) {
                mostrarMensaje(`Respaldo de la semana ${week} de ${MESES[month - 1]} ${year} actualizado.`, "success");
            }
        }
    } catch (error) {
        console.error("No se pudo actualizar el estado mensual del respaldo.", error);
        checkbox.checked = !isChecked;
        checkbox.disabled = false;
        if (elegido === 0 && anio === year) mostrarMensaje(error.message, "danger");
    }
});

$("panel").addEventListener("change", async event => {
    if (event.target.id === "printerMaintenanceFilter") {
        filtroImpresora = event.target.value;
        renderizarPanelImpresoras();
        return;
    }
});

$("panel").addEventListener("submit", async event => {
    if (event.target.id !== "printerMaintenanceForm") return;
    event.preventDefault();
    const form = event.target;
    if (!form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form));
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    mostrarMensaje("Guardando mantenimiento…");

    try {
        await createPrinterMaintenance(data);
        if (elegido !== 1) return;
        if (await cargarMantenimientoImpresoras()) {
            const savedYear = Number(data.fecha.slice(0, 4));
            mostrarMensaje(savedYear === anio
                ? "El mantenimiento se registró."
                : `El mantenimiento se registró. Cambia al año ${savedYear} para verlo.`, "success");
        }
    } catch (error) {
        console.error("No se pudo guardar el mantenimiento de la impresora.", error);
        mostrarMensaje(error.message, "danger");
        submitButton.disabled = false;
    }
});

$("panel").addEventListener("click", async event => {
    const button = event.target.closest("button[data-eliminar-mantenimiento]");
    if (!button || !window.confirm("¿Eliminar este registro de mantenimiento?")) return;

    button.disabled = true;
    try {
        await deletePrinterMaintenance(button.dataset.eliminarMantenimiento);
        if (await cargarMantenimientoImpresoras()) {
            mostrarMensaje("El registro se eliminó.", "success");
        }
    } catch (error) {
        console.error("No se pudo eliminar el mantenimiento de la impresora.", error);
        mostrarMensaje(error.message, "danger");
        button.disabled = false;
    }
});

$("panel").addEventListener("change", async event => {
    const checkbox = event.target.closest('input[type="checkbox"][data-equipo-computo][data-mes][data-tipo-computo]');
    if (!checkbox) return;
    const equipmentId = checkbox.dataset.equipoComputo;
    const month = Number(checkbox.dataset.mes);
    const year = anio;
    const status = checkbox.dataset.tipoComputo;
    const isChecked = checkbox.checked;
    checkbox.disabled = true;

    try {
        await setComputerMaintenanceMonth(equipmentId, year, month, status, isChecked);
        if (anio === year) {
            const key = `${equipmentId}:${month}`;
            if (status === "programado") {
                if (isChecked) mesesProgramadosComputo.add(key);
                else mesesProgramadosComputo.delete(key);
                checkbox.closest("td")
                    .querySelector('input[data-tipo-computo="aplicado"]').disabled = !isChecked;
                renderizarCalendario();
            } else {
                if (isChecked) mesesAplicadosComputo.add(key);
                else mesesAplicadosComputo.delete(key);
                checkbox.closest("td")
                    .querySelector('input[data-tipo-computo="programado"]').disabled = isChecked;
            }
            if (elegido === 2) {
                const action = status === "programado"
                    ? (isChecked ? "programado" : "desprogramado")
                    : (isChecked ? "marcado como aplicado" : "marcado como pendiente");
                mostrarMensaje(`Mantenimiento de ${MESES[month - 1]} ${year} ${action}.`, "success");
            }
        }
    } catch (error) {
        console.error("No se pudo guardar el mes de mantenimiento del equipo de cómputo.", error);
        checkbox.checked = !isChecked;
        checkbox.disabled = false;
        if (elegido === 2 && anio === year) mostrarMensaje(error.message, "danger");
    }
});

$("panel").addEventListener("click", async event => {
    const exportButton = event.target.closest("button[data-export-pdf]");
    const clearButton = event.target.closest("#clearBackupWeeks");
    const clearComputerButton = event.target.closest("#clearComputerMaintenance");

    if (clearButton) {
        const year = anio;

        const confirmado = await showConfirm(
            `¿Estás seguro de que deseas desmarcar TODOS los respaldos del año ${year}? Esta acción eliminará todas las semanas registradas de todos los equipos.`,
            {
                title: "Desmarcar todos los respaldos",
                submitText: "Sí, desmarcar todos",
                cancelText: "Cancelar",
                icon: "bi-calendar-x-fill",
                tone: "danger"
            }
        );

        if (!confirmado) return;

        clearButton.disabled = true;

        // Evitar modificaciones mientras se procesa el borrado.
        $("panel").querySelectorAll('input[type="checkbox"][data-equipo]').forEach(check => {
            check.disabled = true;
        });

        mostrarMensaje("Desmarcando todos los respaldos…");

        try {
            await clearBackupWeeks(year);

            if (anio === year && elegido === 0) {
                semanasCompletadas.clear();
                renderizarPanelRespaldos();

                mostrarMensaje(
                    `Todos los respaldos del año ${year} se desmarcaron correctamente.`,
                    "success"
                );
            }
        } catch (error) {
            console.error("No se pudieron desmarcar todos los respaldos.", error);

            if (anio === year && elegido === 0) {
                await cargarRespaldos();
                mostrarMensaje(error.message, "danger");
            }
        }

        clearButton.disabled = false;

        // Reactivar las casillas de verificación.
        $("panel").querySelectorAll('input[type="checkbox"][data-equipo]').forEach(check => {
            check.disabled = false;
        });

        return;
    }
        if (clearComputerButton) {
        const year = anio;

        const confirmado = await showConfirm(
            `¿Estás seguro de que deseas desmarcar TODOS los mantenimientos del año ${year}? Esta acción eliminará tanto los meses programados como los mantenimientos aplicados de todos los equipos de cómputo.`,
            {
                title: "Desmarcar todos los mantenimientos",
                submitText: "Sí, desmarcar todos",
                cancelText: "Cancelar",
                icon: "bi-calendar-x-fill",
                tone: "danger"
            }
        );

        if (!confirmado) return;

        clearComputerButton.disabled = true;

        $("panel").querySelectorAll(
            'input[type="checkbox"][data-equipo-computo]'
        ).forEach(check => {
            check.disabled = true;
        });

        mostrarMensaje("Desmarcando todos los mantenimientos…");

        try {
            await clearComputerMaintenanceMonths(year);

            if (anio === year && elegido === 2) {
                mesesProgramadosComputo.clear();
                mesesAplicadosComputo.clear();

                renderizarPanelComputadoras();

                mostrarMensaje(
                    `Todos los mantenimientos del año ${year} se desmarcaron correctamente.`,
                    "success"
                );
            }
        } catch (error) {
            console.error(
                "No se pudieron desmarcar todos los mantenimientos.",
                error
            );

            if (anio === year && elegido === 2) {
                await cargarMantenimientoComputadoras();
                mostrarMensaje(error.message, "danger");
            }
        }

        return;
    }
    if (exportButton) {
        exportarTablaPDF(exportButton);
        return;
    }

    // EDITAR EQUIPO DE RESPALDO
    const editButton = event.target.closest("button[data-editar-respaldo]");

    if (editButton) {
        const deviceId = editButton.dataset.editarRespaldo;

        const device = equiposRespaldo.find(item =>
            String(item.id_equipo) === String(deviceId)
        );

        if (!device) return;

        editandoRespaldo = device.id_equipo;

        renderizarPanelRespaldos();

        const form = $("backupDeviceForm");

        form.elements.dispositivo.value = device.dispositivo;
        form.elements.ip.value = device.ip;

        mostrarMensaje(
            `Editando equipo ${device.dispositivo}. Modifica sus datos y guarda los cambios.`
        );

        form.elements.dispositivo.focus();

        return;
    }

    // CANCELAR EDICIÓN
    if (event.target.closest("#cancelarEdicionRespaldo")) {
        editandoRespaldo = null;

        renderizarPanelRespaldos();

        mostrarMensaje("Edición cancelada.", "info");

        return;
    }
    const button = event.target.closest("button[data-eliminar]");
    if (!button) return;
    const deviceId = button.dataset.eliminar;
    const device = equiposRespaldo.find(item => item.id_equipo === deviceId);
    if (!device || !window.confirm(`¿Eliminar ${device.dispositivo} y su historial de respaldos?`)) return;

    button.disabled = true;
    try {
        await deleteBackupDevice(deviceId);
        if (await cargarRespaldos()) {
            mostrarMensaje("El equipo y su historial se eliminaron.", "success");
        }
    } catch (error) {
        console.error("No se pudo eliminar el equipo del cronograma de respaldos.", error);
        mostrarMensaje(error.message, "danger");
        button.disabled = false;
    }
});

$("antes").addEventListener("click", () => {
    anio--;
    renderizarCronogramas();
    cargarActividadesCalendario(anio);
    if (elegido === 0) cargarRespaldos();
    if (elegido === 1) cargarMantenimientoImpresoras();
    if (elegido === 2) cargarMantenimientoComputadoras();
});
$("despues").addEventListener("click", () => {
    anio++;
    renderizarCronogramas();
    cargarActividadesCalendario(anio);
    if (elegido === 0) cargarRespaldos();
    if (elegido === 1) cargarMantenimientoImpresoras();
    if (elegido === 2) cargarMantenimientoComputadoras();
});
$("actual").addEventListener("click", () => {
    anio = new Date().getFullYear();
    renderizarCronogramas();
    cargarActividadesCalendario(anio);
    if (elegido === 0) cargarRespaldos();
    if (elegido === 1) cargarMantenimientoImpresoras();
    if (elegido === 2) cargarMantenimientoComputadoras();
});

renderizarCronogramas();
renderizarActividadesCalendario();
cargarActividadesCalendario(anio);