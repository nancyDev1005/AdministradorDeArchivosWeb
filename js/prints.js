import {
    createPrinter,
    loadPrinterMaintenance,
    loadCompanies,
    updatePrinter,
    loadToners,
    createToner,
    updateToner,
    addTonerStock,
    loadTonerHistory,
    registerTonerChange
} from "../database/printer-maintenance-api.js";
import { getPrinterMetrics } from "./printer-stats.js";
import { extractInvoiceData } from "./invoice-reader.js";

const CURRENT_YEAR = new Date().getFullYear();

const printerGrid = document.getElementById("printerGrid");
const printerStats = document.getElementById("printerStats");
const printerSearch = document.getElementById("printerSearch");
const printerStatus = document.getElementById("printerStatus");
const printerError = document.getElementById("printerError");
const printerEmpty = document.getElementById("printerEmpty");

const detailDialog = document.getElementById("printerDetailDialog");
const detailTitle = document.getElementById("printerDetailTitle");
const detailContent = document.getElementById("printerDetailContent");

const formDialog = document.getElementById("printerFormDialog");
const printerForm = document.getElementById("printerForm");
const printerFormTitle = document.getElementById("printerFormTitle");
const printerFormError = document.getElementById("printerFormError");
const savePrinterButton = document.getElementById("savePrinterButton");
const companySelect = printerForm.elements.namedItem("empresa");
const invoiceFileInput = document.getElementById("printerInvoiceFile");
const invoiceStatus = document.getElementById("printerInvoiceStatus");
let invoiceReadId = 0;

const tonerInventoryDialog = document.getElementById("tonerInventoryDialog");
const tonerInventoryTable = document.getElementById("tonerInventoryTable");
const tonerInventoryError = document.getElementById("tonerInventoryError");
const tonerInventoryStatus = document.getElementById("tonerInventoryStatus");

const tonerModelForm = document.getElementById("tonerModelForm");
const tonerModelError = document.getElementById("tonerModelError");
const saveTonerModelButton = document.getElementById("saveTonerModelButton");

const tonerStockForm = document.getElementById("tonerStockForm");
const tonerStockError = document.getElementById("tonerStockError");
const addTonerStockButton = document.getElementById("addTonerStockButton");

let printers = [];
let companies = [];
let maintenanceRecords = [];
let tonerChanges = [];
let selectedPrinter = null;
let toners = [];
let editingTonerId = null;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function displayValue(value, fallback = "Sin registrar") {
    return value === null || value === undefined || String(value).trim() === ""
        ? fallback
        : String(value);
}

function getPrinterStatus(printer) {
    return printer.estado || "en uso";
}

function sortPrintersByCode(items) {
    return [...items].sort((a, b) => {
        return String(a.codigo ?? "").localeCompare(
            String(b.codigo ?? ""),
            "es",
            { numeric: true }
        );
    });
}

function renderPrinterStatus(status) {
    const statuses = {
        "en uso": "status-active",
        "dañada": "status-damaged",
        "en mantenimiento": "status-maintenance",
        "baja": "status-retired"
    };

    const labels = {
        "en uso": "En uso",
        "dañada": "Dañada",
        "en mantenimiento": "En mantenimiento",
        "baja": "Baja"
    };

    return `
        <span class="printer-status-badge ${statuses[status] || "status-active"}">
            ${labels[status] || escapeHTML(status)}
        </span>
    `;
}

function getCompanyName(companyId) {
    const company = companies.find(item =>
        String(item.id_empresa) === String(companyId)
    );

    return company?.nombre_empresa ?? "Sin empresa registrada";
}

function renderCompanyOptions() {
    companySelect.innerHTML = `
        <option value="">Selecciona una empresa</option>
        ${companies.map(company => `
            <option value="${escapeHTML(company.id_empresa)}">
                ${escapeHTML(company.nombre_empresa)}
            </option>
        `).join("")}
    `;
}

function getPurchaseDate(printer) {
    const value = String(printer.fecha_compra ?? "").slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatPurchaseDate(printer) {
    const date = getPurchaseDate(printer);

    return date
        ? date.toLocaleDateString("es-MX", {
            year: "numeric",
            month: "long",
            day: "numeric"
        })
        : "Sin fecha registrada";
}

function formatDate(value) {
    if (!value) return "Sin fecha";

    const dateValue = String(value).slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
        return "Fecha no válida";
    }

    const date = new Date(`${dateValue}T00:00:00`);

    return Number.isNaN(date.getTime())
        ? "Fecha no válida"
        : date.toLocaleDateString("es-MX", {
            year: "numeric",
            month: "long",
            day: "numeric"
        });
}

function getTodayLocal() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatNumber(value) {
    return Number(value ?? 0).toLocaleString("es-MX");
}

function getOwnershipDuration(printer) {
    const purchaseDate = getPurchaseDate(printer);
    if (!purchaseDate) return "Sin fecha de compra";

    const now = new Date();

    let months = (now.getFullYear() - purchaseDate.getFullYear()) * 12
        + now.getMonth() - purchaseDate.getMonth();

    if (now.getDate() < purchaseDate.getDate()) months -= 1;
    if (months < 0) return "La fecha de compra es futura";

    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;

    if (years && remainingMonths) return `${years} a. ${remainingMonths} m.`;
    if (years) return `${years} ${years === 1 ? "año" : "años"}`;

    return `${remainingMonths} ${remainingMonths === 1 ? "mes" : "meses"}`;
}

// Los registros llegan ordenados del más reciente al más antiguo
function maintenanceOf(printerId) {
    return maintenanceRecords.filter(item =>
        String(item.impresora_id) === String(printerId)
    );
}

function isCurrentYear(record) {
    return String(record.fecha).startsWith(`${CURRENT_YEAR}-`);
}

function countByType(records, type) {
    return records.filter(item => item.tipo === type).length;
}

function formatMaintenanceDate(value) {
    if (!value) return "Sin registro";

    const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

// ---------------------------------------------------------
// RANKING Y APROVECHAMIENTO
// ---------------------------------------------------------

function metricsOf(printerId) {
    return getPrinterMetrics(
        tonerChanges.filter(item => String(item.id_impresora) === String(printerId)),
        maintenanceOf(printerId),
        getTodayLocal()
    );
}

function formatMetric(value, suffix = "") {
    return value === null || value === undefined
        ? "Datos insuficientes"
        : `${Math.round(value).toLocaleString("es-MX")}${suffix}`;
}

function sumPagesBy(rows, getGroup) {
    const totals = new Map();

    rows.filter(row => row.pagesPerMonth !== null).forEach(row => {
        const group = getGroup(row.printer);
        totals.set(group, (totals.get(group) || 0) + row.pagesPerMonth);
    });

    return [...totals]
        .sort((a, b) => b[1] - a[1])
        .map(([group, pages]) => `${group}: ${formatMetric(pages)}`);
}

// Meses que alcanza el stock según el consumo mensual de las impresoras
function tonerAlerts(rows) {
    return toners.map(toner => {
        const monthly = rows
            .filter(row => String(row.lastTonerId) === String(toner.id_toner) && row.tonerDays)
            .reduce((total, row) => total + 30 / row.tonerDays, 0);

        return { toner, months: monthly ? Number(toner.stock) / monthly : null };
    })
        .filter(item => item.months !== null && item.months < 1)
        .map(item => `${item.toner.modelo}: quedan ${item.toner.stock}`);
}

function renderRanking() {
    const container = document.getElementById("printerRanking");
    const rows = printers
        .map(printer => ({ printer, ...metricsOf(printer.id_impresora) }))
        .sort((a, b) => (b.pagesPerMonth ?? -1) - (a.pagesPerMonth ?? -1));

    if (!rows.length) {
        container.innerHTML = "";
        return;
    }

    const name = row => `${row.printer.codigo || "Sin código"} · ${row.printer.nombre} · ${row.printer.modelo || "Sin modelo"}`;
    const withPages = rows.filter(row => row.pagesPerMonth !== null);
    const failing = [...rows].sort((a, b) => b.correctives - a.correctives)[0];

    const card = (title, lines) => `
        <div class="col-md-6 col-xl-4">
            <div class="border rounded-3 bg-white p-3 h-100">
                <span class="text-muted small d-block">${title}</span>
                ${lines.map(line => `<strong class="d-block">${escapeHTML(line)}</strong>`).join("")}
            </div>
        </div>`;

    const alerts = tonerAlerts(rows);

    container.innerHTML = `
        <h4 class="fw-bold">Ranking general</h4>

        <div class="row g-3 mb-3">
            ${card("La que más imprime", [withPages.length ? name(withPages[0]) : "Datos insuficientes"])}
            ${card("La que menos imprime", [withPages.length > 1 ? name(withPages.at(-1)) : "Datos insuficientes"])}
            ${card("Más correctivos", [failing.correctives ? `${name(failing)} (${failing.correctives} ${failing.correctives === 1 ? "correctivo" : "correctivos"})` : "Datos insuficientes"])}
            ${card("Páginas por mes por área", sumPagesBy(rows, printer => printer.area || "Sin área"))}
            ${card("Páginas por mes por empresa", sumPagesBy(rows, printer => getCompanyName(printer.empresa)))}
            ${card("Tóner para menos de un mes", alerts.length ? alerts : ["Sin alertas"])}
        </div>

        <div class="table-responsive bg-white border rounded-3">
            <table class="table table-hover align-middle mb-0">
                <thead>
                    <tr>
                        <th>#</th><th>Impresora</th><th>Área</th><th>Páginas por mes</th>
                        <th>Correctivos</th><th>Próximo cambio de tóner</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map((row, index) => `
                        <tr>
                            <td>${row.pagesPerMonth === null ? "—" : index + 1}</td>
                            <td>${escapeHTML(name(row))}</td>
                            <td>${escapeHTML(displayValue(row.printer.area))}</td>
                            <td>${formatMetric(row.pagesPerMonth)}</td>
                            <td>${row.correctives}</td>
                            <td>${row.nextChange ? escapeHTML(formatMaintenanceDate(row.nextChange)) : "Datos insuficientes"}</td>
                        </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
}

function renderUsage(printerId) {
    const m = metricsOf(printerId);
    const items = [
        ["Páginas por mes", formatMetric(m.pagesPerMonth)],
        ["Páginas por tóner", formatMetric(m.pagesPerToner)],
        ["Duración del tóner", formatMetric(m.tonerDays, " días")],
        ["Próximo cambio estimado", m.nextChange ? formatMaintenanceDate(m.nextChange) : "Datos insuficientes"],
        ["Tóneres usados este año", String(m.tonersThisYear)],
        ["Porcentaje de correctivos", formatMetric(m.correctivePercent, " %")],
        ["Días sin mantenimiento", formatMetric(m.daysSinceMaintenance)],
        ["Días promedio entre fallas", formatMetric(m.daysBetweenFailures)],
        ["Páginas entre fallas", formatMetric(m.pagesBetweenFailures)],
        ["Tóner que más rinde", m.bestToner
            ? `${m.bestToner.model} (${formatMetric(m.bestToner.pages)} páginas)`
            : "Datos insuficientes"]
    ];

    return `
        <h4 class="printer-detail-heading">Aprovechamiento</h4>
        <dl class="printer-detail-fields">
            ${items.map(([label, value]) =>
                `<div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>`
            ).join("")}
        </dl>`;
}

// ---------------------------------------------------------
// IMPRESORAS: TARJETAS Y ESTADÍSTICAS
// ---------------------------------------------------------

function renderStatistics() {
    const thisYear = maintenanceRecords.filter(item =>
        isCurrentYear(item) && printers.some(printer =>
            String(printer.id_impresora) === String(item.impresora_id)
        )
    );

    printerStats.innerHTML = `
        <article class="printer-stat-card">
            <span class="printer-stat-icon">
                <i class="bi bi-printer"></i>
            </span>
            <div>
                <span>Impresoras registradas</span>
                <strong>${printers.length}</strong>
            </div>
        </article>

        <article class="printer-stat-card">
            <span class="printer-stat-icon printer-stat-icon-green">
                <i class="bi bi-tools"></i>
            </span>
            <div>
                <span>Mantenimientos ${CURRENT_YEAR}</span>
                <strong>${thisYear.length}</strong>
            </div>
        </article>

        <article class="printer-stat-card">
            <span class="printer-stat-icon printer-stat-icon-purple">
                <i class="bi bi-graph-up-arrow"></i>
            </span>
            <div>
                <span>Preventivos / Correctivos</span>
                <strong>${countByType(thisYear, "Preventivo")} / ${countByType(thisYear, "Correctivo")}</strong>
            </div>
        </article>
    `;
}

function getFilteredPrinters() {
    const query = printerSearch.value.trim().toLocaleLowerCase();

    if (!query) return printers;

    return printers.filter(printer => [
        printer.id_impresora,
        printer.codigo,
        printer.nombre,
        printer.modelo,
        printer.numero_serie,
        printer.responsable,
        printer.ip,
        printer.area,
        printer.fecha_compra,
        printer.folio_factura,
        getCompanyName(printer.empresa)
    ].some(value =>
        String(value ?? "").toLocaleLowerCase().includes(query)
    ));
}

function renderPrinters() {
    const filtered = getFilteredPrinters();

    printerGrid.innerHTML = filtered.map(printer => {
        const records = maintenanceOf(printer.id_impresora);
        const count = records.filter(isCurrentYear).length;

        return `
            <button type="button" class="printer-card"
                data-printer-id="${escapeHTML(printer.id_impresora)}"
                aria-label="Ver detalles de ${escapeHTML(printer.nombre)}">

                <span class="printer-card-top">
                    <span class="printer-card-icon">
                        <i class="bi bi-printer-fill" aria-hidden="true"></i>
                    </span>

                    <span class="printer-code">
                        ${escapeHTML(displayValue(printer.codigo))}
                    </span>
                </span>

                ${renderPrinterStatus(getPrinterStatus(printer))}

                <span class="printer-card-name">
                    ${escapeHTML(displayValue(printer.nombre))}
                </span>

                <span class="printer-card-meta">
                    ${escapeHTML(displayValue(printer.modelo, "Modelo sin registrar"))}
                </span>

                <span class="printer-card-location">
                    <i class="bi bi-geo-alt" aria-hidden="true"></i>
                    ${escapeHTML(displayValue(printer.area))}
                </span>

                <span class="printer-card-meta">
                    ${escapeHTML(displayValue(printer.responsable))}
                </span>

                <span class="printer-card-meta">
                    <i class="bi bi-building"></i>
                    ${escapeHTML(getCompanyName(printer.empresa))}
                </span>

                <span class="printer-card-meta">
                    Folio: ${escapeHTML(displayValue(printer.folio_factura))}
                </span>

                <span class="printer-card-meta">
                    Compra: ${escapeHTML(formatPurchaseDate(printer))}
                </span>

                <span class="printer-card-progress-label">
                    <span>Mantenimientos ${CURRENT_YEAR}</span>
                    <strong>${count}</strong>
                </span>

                <span class="printer-card-meta">
                    Último: ${escapeHTML(formatMaintenanceDate(records[0]?.fecha))}
                </span>
            </button>
        `;
    }).join("");

    printerEmpty.hidden = filtered.length > 0;

    if (printers.length && !filtered.length) {
        printerEmpty.querySelector("h3").textContent = "No hay coincidencias";
        printerEmpty.querySelector("p").textContent =
            "Prueba con otro término de búsqueda.";
    } else {
        printerEmpty.querySelector("h3").textContent =
            "No hay impresoras registradas";
        printerEmpty.querySelector("p").textContent =
            "Agrega una impresora para comenzar el inventario.";
    }
}

// ---------------------------------------------------------
// DETALLES DE IMPRESORA
// ---------------------------------------------------------

function renderDetails(printer) {
    const records = maintenanceOf(printer.id_impresora);

    const historyRows = records.length
        ? records.map(item => `
            <tr>
                <td class="text-nowrap">${escapeHTML(formatMaintenanceDate(item.fecha))}</td>
                <td>${escapeHTML(item.tipo)}</td>
                <td>${escapeHTML(item.detalle)}</td>
                <td class="text-nowrap">${item.costo == null ? "—" : Number(item.costo).toLocaleString("es-MX", { style: "currency", currency: "MXN" })}</td>
            </tr>`).join("")
        : `<tr><td colspan="4" class="text-center text-muted">Sin mantenimientos registrados.</td></tr>`;

    detailTitle.textContent = displayValue(printer.nombre, "Impresora");

    detailContent.innerHTML = `
        <div class="printer-detail-stats">
            <article>
                <span>Mantenimientos totales</span>
                <strong>${records.length}</strong>
            </article>

            <article>
                <span>Preventivos</span>
                <strong>${countByType(records, "Preventivo")}</strong>
            </article>

            <article>
                <span>Correctivos</span>
                <strong>${countByType(records, "Correctivo")}</strong>
            </article>

            <article>
                <span>Último mantenimiento</span>
                <strong>${escapeHTML(formatMaintenanceDate(records[0]?.fecha))}</strong>
            </article>

            <article>
                <span>Antigüedad</span>
                <strong>${escapeHTML(getOwnershipDuration(printer))}</strong>
            </article>
        </div>

        <h4 class="printer-detail-heading">Datos de la impresora</h4>

        <dl class="printer-detail-fields">
            <div><dt>ID</dt><dd>${escapeHTML(displayValue(printer.id_impresora))}</dd></div>
            <div><dt>Código</dt><dd>${escapeHTML(displayValue(printer.codigo))}</dd></div>
            <div><dt>Modelo</dt><dd>${escapeHTML(displayValue(printer.modelo))}</dd></div>
            <div><dt>Número de serie</dt><dd>${escapeHTML(displayValue(printer.numero_serie))}</dd></div>
            <div><dt>Responsable</dt><dd>${escapeHTML(displayValue(printer.responsable))}</dd></div>
            <div><dt>IP</dt><dd>${escapeHTML(displayValue(printer.ip))}</dd></div>
            <div><dt>Empresa</dt><dd>${escapeHTML(getCompanyName(printer.empresa))}</dd></div>
            <div><dt>Área</dt><dd>${escapeHTML(displayValue(printer.area))}</dd></div>
            <div><dt>Fecha de compra</dt><dd>${escapeHTML(formatPurchaseDate(printer))}</dd></div>
            <div><dt>Folio de la factura</dt><dd>${escapeHTML(displayValue(printer.folio_factura))}</dd></div>
            <div><dt>Estado</dt><dd>${renderPrinterStatus(getPrinterStatus(printer))}</dd></div>
        </dl>

        <div id="printerUsageContent">${renderUsage(printer.id_impresora)}</div>

        <h4 class="printer-detail-heading">Historial de mantenimiento</h4>

        <div class="table-responsive mb-3">
            <table class="table table-sm align-middle">
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th>Costo</th></tr></thead>
                <tbody>${historyRows}</tbody>
            </table>
        </div>

        <div id="printerTonerContent">
            <p class="text-muted small">Cargando información de tóneres…</p>
        </div>
    `;

    loadPrinterTonerDetails(printer);
}

async function loadPrinterTonerDetails(printer) {
    const printerId = String(printer.id_impresora);
    const container = document.getElementById("printerTonerContent");

    if (!container) return;

    try {
        const [history, availableToners] = await Promise.all([
            loadTonerHistory(printerId),
            loadToners()
        ]);

        // RESUMEN DEL USO DE TÓNER
        const totalTonersUsed = history.length;

        // El contador más reciente representa las impresiones acumuladas
        const latestCounter = history.length
            ? Math.max(
                ...history.map(item => Number(item.contador_impresiones) || 0)
            )
            : 0;

        // Ordenar historial del más antiguo al más reciente
        const historyByDate = [...history].sort((a, b) =>
            new Date(a.fecha_cambio) - new Date(b.fecha_cambio)
        );

        // Calcular impresiones entre cambios consecutivos
        const tonerPerformances = [];

        for (let i = 1; i < historyByDate.length; i++) {
            const previous = Number(historyByDate[i - 1].contador_impresiones);
            const current = Number(historyByDate[i].contador_impresiones);

            if (
                Number.isFinite(previous) &&
                Number.isFinite(current) &&
                current > previous
            ) {
                tonerPerformances.push(current - previous);
            }
        }

        const averageTonerPerformance = tonerPerformances.length
            ? Math.round(
                tonerPerformances.reduce((total, value) => total + value, 0) /
                tonerPerformances.length
            )
            : 0;

        if (
            !selectedPrinter
            || String(selectedPrinter.id_impresora) !== printerId
            || !detailDialog.open
        ) {
            return;
        }

        // Solo mostrar modelos activos que tengan existencias.
        const tonersInStock = availableToners.filter(toner =>
            Number(toner.stock) > 0 && toner.activo !== false
        );

        const tonerOptions = tonersInStock.map(toner => `
            <option value="${escapeHTML(toner.id_toner)}">
                ${escapeHTML(toner.modelo)} — Stock: ${formatNumber(toner.stock)}
            </option>
        `).join("");

        const historyHTML = history.length
            ? history.map(item => `
                <article class="toner-history-item">
                    <div class="toner-history-top">
                        <strong>
                            ${escapeHTML(item.toneres?.modelo ?? "Modelo no disponible")}
                        </strong>
                        <span>${escapeHTML(formatDate(item.fecha_cambio))}</span>
                    </div>

                    <div class="toner-history-counter">
                        <i class="bi bi-printer"></i>
                        Contador:
                        <strong>${formatNumber(item.contador_impresiones)}</strong>
                        impresiones
                    </div>

                    ${item.observaciones ? `
                        <p>${escapeHTML(item.observaciones)}</p>
                    ` : ""}
                </article>
            `).join("")
            : `
                <p class="toner-muted">
                    Esta impresora todavía no tiene cambios de tóner registrados.
                </p>
            `;

        container.innerHTML = `
            <section class="toner-detail-section">
                <h4 class="printer-detail-heading">
                    <i class="bi bi-arrow-repeat me-1"></i>
                    Registrar cambio de tóner
                </h4>

                <p class="toner-section-description">
                    Puedes elegir cualquier modelo activo que tenga existencias
                    en el inventario. Al registrar el cambio se descontará una unidad.
                </p>

                <form id="tonerChangeForm" class="toner-change-form">
                    <label class="printer-form-field">
                        Modelo de tóner
                        <select class="form-select" name="id_toner" required
                            ${tonersInStock.length ? "" : "disabled"}>
                            <option value="">Selecciona un modelo</option>
                            ${tonerOptions}
                        </select>
                    </label>

                    <label class="printer-form-field">
                        Fecha del cambio
                        <input
                            class="form-control"
                            type="date"
                            name="fecha_cambio"
                            value="${getTodayLocal()}"
                            required
                        >
                    </label>

                    <label class="printer-form-field">
                        Contador de impresiones
                        <input
                            class="form-control"
                            type="number"
                            name="contador_impresiones"
                            min="0"
                            step="1"
                            placeholder="Ej. 12500"
                            required
                        >
                    </label>

                    <label class="printer-form-field">
                        Observaciones (opcional)
                        <textarea
                            class="form-control"
                            name="observaciones"
                            rows="2"
                            placeholder="Detalles del cambio"
                        ></textarea>
                    </label>

                    <p id="tonerChangeError"
                        class="text-danger small mb-0"
                        role="alert"
                        hidden>
                    </p>

                    ${tonersInStock.length ? "" : `
                        <p class="toner-muted">
                            No hay modelos de tóner con existencias disponibles.
                            Agrega unidades desde el inventario de tóneres.
                        </p>
                    `}

                    <button type="submit" class="btn btn-primary"
                        ${tonersInStock.length ? "" : "disabled"}>
                        <i class="bi bi-check2-circle me-1"></i>
                        Registrar cambio
                    </button>
                </form>
            </section>

            <section class="toner-detail-section">
                <h4 class="printer-detail-heading">
                    <i class="bi bi-clock-history me-1"></i>
                    <div class="toner-history-header">
                    <h3>Historial de cambios</h3>

                    <div class="toner-history-summary">
                        <div class="toner-summary-item">
                            <strong>${totalTonersUsed}</strong>
                            <span>Tóneres utilizados</span>
                        </div>

                        <div class="toner-summary-item">
                            <strong>${latestCounter.toLocaleString("es-MX")}</strong>
                            <span>Impresiones acumuladas</span>
                        </div>

                        <div class="toner-summary-item">
                            <strong>${averageTonerPerformance.toLocaleString("es-MX")}</strong>
                            <span>Rendimiento promedio</span>
                        </div>
                    </div>
                </div>
                </h4>

                <div class="toner-history-list">
                    ${historyHTML}
                </div>
            </section>
        `;
    } catch (error) {
        console.error(
            "No se pudo cargar la información de tóneres.",
            error
        );

        container.innerHTML = `
            <div class="alert alert-danger mb-0">
                No se pudo cargar la información de tóneres:
                ${escapeHTML(error.message)}
            </div>
        `;
    }
}

function showDialog(dialog) {
    if (dialog.open) return;

    if (typeof dialog.showModal === "function") {
        dialog.showModal();
    } else {
        dialog.setAttribute("open", "");
    }
}

function closeDialog(dialog) {
    if (typeof dialog.close === "function") {
        dialog.close();
    } else {
        dialog.removeAttribute("open");
    }
}

function openPrinterDetails(printer) {
    selectedPrinter = printer;
    renderDetails(printer);
    showDialog(detailDialog);
}

function openPrinterForm(printer = null) {
    selectedPrinter = printer;

    printerForm.reset();

    invoiceReadId += 1;
    invoiceStatus.textContent = "";
    invoiceFileInput.disabled = false;
    savePrinterButton.disabled = false;
    printerFormError.hidden = true;
    printerFormError.textContent = "";

    printerFormTitle.textContent = printer
        ? "Editar impresora"
        : "Añadir impresora";

    savePrinterButton.textContent = printer
        ? "Guardar cambios"
        : "Guardar impresora";

    for (const field of printerForm.elements) {
        if (!field.name) continue;
        field.value = printer?.[field.name] ?? "";
    }

    const idField = printerForm.elements.namedItem("id_impresora");

    // El ID siempre será de solo lectura.
    idField.readOnly = true;


function openPrinterForm(printer = null) {
    selectedPrinter = printer;

    printerForm.reset();

    invoiceReadId += 1;
    invoiceStatus.textContent = "";
    invoiceFileInput.disabled = false;
    savePrinterButton.disabled = false;
    printerFormError.hidden = true;
    printerFormError.textContent = "";

    printerFormTitle.textContent = printer
        ? "Editar impresora"
        : "Añadir impresora";

    savePrinterButton.textContent = printer
        ? "Guardar cambios"
        : "Guardar impresora";

    for (const field of printerForm.elements) {
        if (!field.name) continue;
        field.value = printer?.[field.name] ?? "";
    }

    const idField = printerForm.elements.namedItem("id_impresora");

    if (idField) {
        idField.value = printer ? printer.id_impresora : "";
        idField.readOnly = true;
    }

    if (!printer) {
        printerForm.elements.namedItem("estado").value = "en uso";
    }

    showDialog(formDialog);
}


    if (!printer) {
        // Mostrar una vista previa del siguiente ID.
        const nextId = printers.length
            ? Math.max(...printers.map(item => Number(item.id_impresora))) + 1
            : 1;

        idField.value = nextId;

        printerForm.elements.namedItem("estado").value = "en uso";
    }

    showDialog(formDialog);
}

// ---------------------------------------------------------
// CARGA DE IMPRESORAS
// ---------------------------------------------------------

async function loadPrinters() {
    printerStatus.hidden = false;
    printerStatus.textContent = "Cargando impresoras…";
    printerError.hidden = true;

    try {
        const [companyData, result, history, tonerData] = await Promise.all([
            loadCompanies(),
            loadPrinterMaintenance(),
            loadTonerHistory(),
            loadToners()
        ]);

        tonerChanges = history;
        toners = tonerData;

        companies = companyData;
        printers = sortPrintersByCode(result.printers);
        maintenanceRecords = result.records;

        renderCompanyOptions();
        renderStatistics();
        renderRanking();
        renderPrinters();

        printerStatus.textContent =
            `${printers.length} ${printers.length === 1 ? "impresora" : "impresoras"}`;

        return true;
    } catch (error) {
        console.error(
            "No se pudieron cargar las impresoras desde Supabase.",
            error
        );

        printerStatus.textContent = "";
        printerError.textContent = error.message;
        printerError.hidden = false;

        return false;
    }
}

// ---------------------------------------------------------
// INVENTARIO DE TÓNERES
// ---------------------------------------------------------

function renderTonerInventory() {
    if (!toners.length) {
        tonerInventoryTable.innerHTML = `
            <tr>
                <td colspan="4" class="text-center text-muted py-4">
                    No hay modelos de tóner registrados.
                </td>
            </tr>
        `;
    } else {
        tonerInventoryTable.innerHTML = toners.map(toner => `
            <tr>
                <td>
                    <strong>${escapeHTML(toner.modelo)}</strong>
                </td>
                <td>${escapeHTML(displayValue(toner.descripcion, "Sin descripción"))}</td>
                <td class="text-center">
                    <span class="toner-stock-badge ${Number(toner.stock) > 0 ? "has-stock" : "no-stock"}">
                        ${formatNumber(toner.stock)}
                    </span>
                </td>
                <td class="text-end">
                    <button type="button" class="btn btn-sm btn-outline-primary"
                        data-edit-toner="${escapeHTML(toner.id_toner)}"
                        aria-label="Editar ${escapeHTML(toner.modelo)}">
                        <i class="bi bi-pencil"></i> Editar
                    </button>
                </td>
            </tr>
        `).join("");
    }

    const stockSelect = tonerStockForm.elements.namedItem("id_toner");
    const selectedValue = stockSelect.value;

    stockSelect.innerHTML = `
        <option value="">Selecciona un modelo</option>
        ${toners.map(toner => `
            <option value="${escapeHTML(toner.id_toner)}">
                ${escapeHTML(toner.modelo)} — Stock: ${formatNumber(toner.stock)}
            </option>
        `).join("")}
    `;

    if (toners.some(toner => String(toner.id_toner) === selectedValue)) {
        stockSelect.value = selectedValue;
    }

    addTonerStockButton.disabled = toners.length === 0;

    tonerInventoryStatus.textContent =
        `${toners.length} ${toners.length === 1 ? "modelo registrado" : "modelos registrados"}`;
}

async function loadTonerInventory() {
    tonerInventoryError.hidden = true;
    tonerInventoryStatus.textContent = "Cargando inventario…";

    tonerInventoryTable.innerHTML = `
        <tr>
            <td colspan="4" class="text-center text-muted py-4">
                Cargando tóneres…
            </td>
        </tr>
    `;

    try {
        toners = await loadToners();
        renderTonerInventory();
    } catch (error) {
        console.error("No se pudo cargar el inventario de tóneres.", error);

        tonerInventoryStatus.textContent = "";
        tonerInventoryError.textContent = error.message;
        tonerInventoryError.hidden = false;

        tonerInventoryTable.innerHTML = `
            <tr>
                <td colspan="4" class="text-center text-danger py-4">
                    No se pudo cargar el inventario.
                </td>
            </tr>
        `;
    }
}

// Cambia el formulario entre "registrar" y "editar"
function setTonerFormMode(toner = null) {
    tonerModelForm.reset();
    tonerModelError.hidden = true;
    editingTonerId = toner ? toner.id_toner : null;

    if (toner) {
        tonerModelForm.elements.namedItem("modelo").value = toner.modelo;
        tonerModelForm.elements.namedItem("descripcion").value = toner.descripcion ?? "";
    }

    document.getElementById("tonerModelTitle").textContent =
        toner ? "Editar modelo" : "Registrar modelo";
    saveTonerModelButton.textContent = toner ? "Guardar cambios" : "Guardar modelo";
    document.getElementById("cancelTonerEdit").hidden = !toner;
}

tonerInventoryTable.addEventListener("click", event => {
    const button = event.target.closest("[data-edit-toner]");
    if (!button) return;

    const toner = toners.find(item => String(item.id_toner) === button.dataset.editToner);
    if (!toner) return;

    setTonerFormMode(toner);
    tonerModelForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
    tonerModelForm.elements.namedItem("descripcion").focus();
});

document.getElementById("cancelTonerEdit").addEventListener("click", () => setTonerFormMode());

function openTonerInventory() {
    setTonerFormMode();
    tonerStockForm.reset();

    tonerModelError.hidden = true;
    tonerStockError.hidden = true;
    tonerInventoryError.hidden = true;

    showDialog(tonerInventoryDialog);
    loadTonerInventory();
}

// ---------------------------------------------------------
// EVENTOS: IMPRESORAS
// ---------------------------------------------------------

printerGrid.addEventListener("click", event => {
    const card = event.target.closest("[data-printer-id]");
    if (!card) return;

    const printer = printers.find(item =>
        String(item.id_impresora) === card.dataset.printerId
    );

    if (printer) openPrinterDetails(printer);
});

document.getElementById("addPrinterButton").addEventListener("click", () => {
    openPrinterForm();
});

document.getElementById("reloadPrinters").addEventListener("click", loadPrinters);

printerSearch.addEventListener("input", renderPrinters);

document.getElementById("closePrinterDetails").addEventListener("click", () => {
    closeDialog(detailDialog);
});

document.getElementById("editPrinterButton").addEventListener("click", () => {
    closeDialog(detailDialog);
    openPrinterForm(selectedPrinter);
});

document.getElementById("closePrinterForm").addEventListener("click", () => {
    closeDialog(formDialog);
});

document.getElementById("cancelPrinterForm").addEventListener("click", () => {
    closeDialog(formDialog);
});

invoiceFileInput.addEventListener("change", async () => {
    const [file] = invoiceFileInput.files;
    if (!file) return;

    const readId = ++invoiceReadId;
    const folioInput = printerForm.elements.namedItem("folio_factura");
    const dateInput = printerForm.elements.namedItem("fecha_compra");

    // En una impresora nueva se limpian los datos de una factura anterior.
    // Al editar se conservan los ya guardados.
    if (!selectedPrinter) {
        folioInput.value = "";
        dateInput.value = "";
    }

    invoiceStatus.textContent = "Leyendo la factura en este navegador…";
    invoiceFileInput.disabled = true;
    savePrinterButton.disabled = true;

    try {
        const { invoiceFolio, issueDate } = await extractInvoiceData(file);
        if (readId !== invoiceReadId) return;

        if (invoiceFolio) folioInput.value = invoiceFolio;
        if (issueDate) dateInput.value = issueDate;

        const missing = [
            !invoiceFolio && "el folio de la factura",
            !issueDate && "la fecha de emisión"
        ].filter(Boolean);

        invoiceStatus.textContent = missing.length
            ? `No se detectó ${missing.join(" ni ")}. Captúralo manualmente y revisa los datos.`
            : "Se extrajeron el folio y la fecha de emisión. Revisa los datos.";
    } catch (error) {
        if (readId !== invoiceReadId) return;
        console.error("No se pudieron extraer los datos de la factura.", error);
        invoiceStatus.textContent =
            `${error.message || "No se pudo leer el archivo."} Captura los datos manualmente.`;
    } finally {
        if (readId === invoiceReadId) {
            invoiceFileInput.disabled = false;
            savePrinterButton.disabled = false;
        }
    }
});

printerForm.addEventListener("submit", async event => {
    event.preventDefault();

    savePrinterButton.disabled = true;
    printerFormError.hidden = true;

    const formData = new FormData(printerForm);
    const printer = Object.fromEntries(formData.entries());

    // El ID nunca se envía manualmente.
    // Supabase lo genera mediante la secuencia.
    delete printer.id_impresora;

    try {
        if (selectedPrinter) {
            await updatePrinter(selectedPrinter.id_impresora, printer);
        } else {
            await createPrinter(printer);
        }

        closeDialog(formDialog);
        await loadPrinters();
    } catch (error) {
        console.error("No se pudo guardar la impresora.", error);

        printerFormError.textContent = error.message;
        printerFormError.hidden = false;
    } finally {
        savePrinterButton.disabled = false;
    }
});

// ---------------------------------------------------------
// EVENTOS: INVENTARIO DE TÓNERES
// ---------------------------------------------------------

document.getElementById("tonerInventoryButton").addEventListener("click", openTonerInventory);

document.getElementById("closeTonerInventory").addEventListener("click", () => {
    closeDialog(tonerInventoryDialog);
});

document.getElementById("reloadTonersButton").addEventListener("click", loadTonerInventory);

tonerModelForm.addEventListener("submit", async event => {
    event.preventDefault();

    saveTonerModelButton.disabled = true;
    tonerModelError.hidden = true;

    const formData = new FormData(tonerModelForm);

    try {
        const data = {
            modelo: formData.get("modelo"),
            descripcion: formData.get("descripcion")
        };

        if (editingTonerId) {
            await updateToner(editingTonerId, data);
        } else {
            await createToner(data);
        }

        setTonerFormMode();
        await loadTonerInventory();
    } catch (error) {
        console.error("No se pudo guardar el modelo de tóner.", error);

        tonerModelError.textContent = error.message;
        tonerModelError.hidden = false;
    } finally {
        saveTonerModelButton.disabled = false;
    }
});

tonerStockForm.addEventListener("submit", async event => {
    event.preventDefault();

    addTonerStockButton.disabled = true;
    tonerStockError.hidden = true;

    const formData = new FormData(tonerStockForm);

    try {
        await addTonerStock(
            formData.get("id_toner"),
            formData.get("cantidad"),
            formData.get("observaciones")
        );

        tonerStockForm.reset();
        await loadTonerInventory();

        if (selectedPrinter && detailDialog.open) {
            await loadPrinterTonerDetails(selectedPrinter);
        }
    } catch (error) {
        console.error("No se pudo agregar el stock de tóner.", error);

        tonerStockError.textContent = error.message;
        tonerStockError.hidden = false;
    } finally {
        addTonerStockButton.disabled = toners.length === 0;
    }
});

// ---------------------------------------------------------
// EVENTOS: REGISTRO E HISTORIAL DE CAMBIOS DE TÓNER
// ---------------------------------------------------------

detailContent.addEventListener("submit", async event => {
    const form = event.target;

    if (form.id !== "tonerChangeForm") return;

    event.preventDefault();

    if (!selectedPrinter) return;

    const submitButton = form.querySelector('button[type="submit"]');
    const errorElement = document.getElementById("tonerChangeError");
    const formData = new FormData(form);

    submitButton.disabled = true;
    errorElement.hidden = true;

    try {
        await registerTonerChange({
            id_impresora: selectedPrinter.id_impresora,
            id_toner: formData.get("id_toner"),
            fecha_cambio: formData.get("fecha_cambio"),
            contador_impresiones: formData.get("contador_impresiones"),
            observaciones: formData.get("observaciones")
        });

        // Actualizar inventario y el historial de la impresora.
        await Promise.all([
            loadTonerInventory(),
            loadPrinterTonerDetails(selectedPrinter)
        ]);

        // Recalcular con el cambio recién registrado.
        tonerChanges = await loadTonerHistory();
        renderRanking();
        document.getElementById("printerUsageContent").innerHTML =
            renderUsage(selectedPrinter.id_impresora);
    } catch (error) {
        console.error("No se pudo registrar el cambio de tóner.", error);

        errorElement.textContent = error.message;
        errorElement.hidden = false;
        submitButton.disabled = false;
    }
});


// ---------------------------------------------------------
// CONTROL DE DIÁLOGOS
// ---------------------------------------------------------

for (const dialog of [detailDialog, formDialog, tonerInventoryDialog]) {
    dialog.addEventListener("cancel", event => {
        event.preventDefault();
    });
}

// Carga inicial
loadPrinters();