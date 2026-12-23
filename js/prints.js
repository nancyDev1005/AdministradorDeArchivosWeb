
import {
    createPrinter,
    loadPrinterMaintenance,
    loadCompanies,
    updatePrinter
} from "../database/printer-maintenance-api.js";

const MONTHS = Array.from({ length: 12 }, (_, index) =>
    new Date(2000, index, 1).toLocaleDateString("es-MX", { month: "short" })
);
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

let printers = [];
let companies = [];
let completedMaintenance = [];
let selectedPrinter = null;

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

function sortPrintersByCode(printers) {
    return [...printers].sort((a, b) => {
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

function maintenanceCount(printerId) {
    return completedMaintenance.filter(item =>
        String(item.impresora_id) === String(printerId)
    ).length;
}

function renderStatistics() {
    const totalCompleted = completedMaintenance.filter(item =>
        printers.some(printer =>
            String(printer.id_impresora) === String(item.impresora_id)
        )
    ).length;

    const expected = printers.length * 12;
    const completion = expected
        ? Math.round((totalCompleted / expected) * 100)
        : 0;

    printerStats.innerHTML = `
        <article class="printer-stat-card">
            <span class="printer-stat-icon"><i class="bi bi-printer"></i></span>
            <div><span>Impresoras registradas</span><strong>${printers.length}</strong></div>
        </article>
        <article class="printer-stat-card">
            <span class="printer-stat-icon printer-stat-icon-green"><i class="bi bi-tools"></i></span>
            <div><span>Mantenimientos ${CURRENT_YEAR}</span><strong>${totalCompleted}</strong></div>
        </article>
        <article class="printer-stat-card">
            <span class="printer-stat-icon printer-stat-icon-purple"><i class="bi bi-graph-up-arrow"></i></span>
            <div><span>Avance anual</span><strong>${completion}%</strong></div>
        </article>`;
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
        const count = maintenanceCount(printer.id_impresora);
        const progress = Math.round((count / 12) * 100);

        return `
            <button type="button" class="printer-card"
                data-printer-id="${escapeHTML(printer.id_impresora)}"
                aria-label="Ver detalles de ${escapeHTML(printer.nombre)}">

                <span class="printer-card-top">
                    <span class="printer-card-icon">
                        <i class="bi bi-printer-fill" aria-hidden="true"></i>
                    </span>
                    <span class="printer-code">${escapeHTML(displayValue(printer.codigo))}</span>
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
                    <span>Mantenimiento ${CURRENT_YEAR}</span>
                    <strong>${count}/12</strong>
                </span>

                <span class="printer-progress" aria-hidden="true">
                    <span style="width: ${progress}%"></span>
                </span>
            </button>`;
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

function renderDetails(printer) {
    const count = maintenanceCount(printer.id_impresora);
    const progress = Math.round((count / 12) * 100);

    const monthGrid = MONTHS.map((month, index) => {
        const complete = completedMaintenance.some(item =>
            String(item.impresora_id) === String(printer.id_impresora)
            && Number(item.mes) === index + 1
        );

        return `
            <span class="printer-month ${complete ? "is-complete" : ""}">
                <i class="bi ${complete ? "bi-check-circle-fill" : "bi-circle"}"
                    aria-hidden="true"></i>
                ${escapeHTML(month)}
            </span>`;
    }).join("");

    detailTitle.textContent = displayValue(printer.nombre, "Impresora");

    detailContent.innerHTML = `
        <div class="printer-detail-stats">
            <article>
                <span>Mantenimientos completados</span>
                <strong>${count} / 12</strong>
            </article>
            <article>
                <span>Antigüedad</span>
                <strong>${escapeHTML(getOwnershipDuration(printer))}</strong>
            </article>
        </div>

        <div class="printer-detail-progress" role="progressbar"
            aria-label="Avance de mantenimiento ${CURRENT_YEAR}"
            aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}">
            <span style="width: ${progress}%"></span>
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

        <h4 class="printer-detail-heading">
            Mantenimientos de ${CURRENT_YEAR}
        </h4>

        <div class="printer-month-grid">${monthGrid}</div>`;
}

function showDialog(dialog) {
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
    if (!printer) {
        printerForm.elements.namedItem("estado").value = "en uso";
    }

    printerForm.elements.namedItem("id_impresora").readOnly =
        Boolean(printer);

    showDialog(formDialog);
}

async function loadPrinters() {
    printerStatus.hidden = false;
    printerStatus.textContent = "Cargando impresoras…";
    printerError.hidden = true;

    try {
        const [companyData, result] = await Promise.all([
            loadCompanies(),
            loadPrinterMaintenance(CURRENT_YEAR)
        ]);

        companies = companyData;
        printers = sortPrintersByCode(result.printers);        
        completedMaintenance = result.completedMonths;
        renderCompanyOptions();
        renderStatistics();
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

// Evitar que los modales se cierren al hacer clic fuera
for (const dialog of [detailDialog, formDialog]) {
    dialog.addEventListener("cancel", event => {
        event.preventDefault();
    });
}

printerForm.addEventListener("submit", async event => {
    event.preventDefault();

    savePrinterButton.disabled = true;
    printerFormError.hidden = true;

    const formData = new FormData(printerForm);
    const printer = Object.fromEntries(formData.entries());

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

loadPrinters();
