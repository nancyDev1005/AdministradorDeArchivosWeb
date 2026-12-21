import { loadEquipmentData } from "../database/equipment-api.js";
import { showAlert } from "./dialogs.js";
import { extractInvoiceData } from "./invoice-reader.js";

const recordSelect = document.getElementById("inventoryRecord");
const receivingCompanySelect = document.getElementById("reportReceivingCompany");
const deliveringCompanySelect = document.getElementById("reportDeliveringCompany");
const form = document.getElementById("reportForm");
const preview = document.getElementById("reportPreview");
const printButton = document.getElementById("printReport");
const employeeNameInput = document.getElementById("employeeName");
const employeePositionInput = document.getElementById("employeePosition");
const employeeAreaInput = document.getElementById("employeeArea");
const monitorCountInput = document.getElementById("monitorCount");
const monitorBrandsInput = document.getElementById("monitorBrands");
const noBreakPresentInput = document.getElementById("noBreakPresent");
const noBreakModelInput = document.getElementById("noBreakModel");
const equipmentConditionInput = document.getElementById("equipmentCondition");
const invoiceFileInput = document.getElementById("invoiceFile");
const invoiceFolioInput = document.getElementById("invoiceFolio");
const invoiceIssueDateInput = document.getElementById("invoiceIssueDate");
const invoiceStatus = document.getElementById("invoiceStatus");
const KASPERSKY_ACCOUNT = "kaspersky@hotmail.com";
const companyLogos = new Map([
    ["abjmanzanillo", "logoABJ.jpg"],
    ["abjguadalajara", "logoABJ.jpg"],
    ["afn", "logoAFN.jpg"],
    ["alvezfreight", "ALVEZ FREIGHT.jpg"],
    ["grupoalvez", "logoGRUPOALVEZ.jpg"],
    ["ralvez", "logoRALVEZ.jpg"]
]);

const equipmentFields = {
    number: document.getElementById("inventoryNumber"),
    label: document.getElementById("equipmentLabel"),
    computerName: document.getElementById("computerName"),
    motherboard: document.getElementById("motherboard"),
    type: document.getElementById("equipmentType"),
    model: document.getElementById("equipmentModel"),
    serial: document.getElementById("equipmentSerial"),
    ram: document.getElementById("equipmentRam"),
    keyboardBrand: document.getElementById("keyboardBrand"),
    mouseBrand: document.getElementById("mouseBrand"),
    windows: document.getElementById("windowsVersion"),
    officeAccount: document.getElementById("officeAccount"),
    kasperskyAccount: document.getElementById("kasperskyAccount"),
    specs: document.getElementById("equipmentSpecs")
};

let equipmentRows = [];
let companies = [];
let employees = [];
let kasperskyAccount = KASPERSKY_ACCOUNT;
let isReadingInvoice = false;
let invoiceReadId = 0;

function addOption(select, value, label) {
    select.add(new Option(label, value));
}

function displayValue(value, fallback = "—") {
    return value === null || value === undefined || value === ""
        ? fallback
        : String(value);
}

function normalizeValue(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();
}

function getDeliveringCompanyLogo() {
    const company = companies.find(
        item => String(item.id_empresa) === deliveringCompanySelect.value
    );
    const companyName = company?.nombre_empresa || "";
    const normalizedCompanyName = normalizeValue(companyName)
        .replace(/[^a-z0-9]/g, "");

    return {
        file: companyLogos.get(normalizedCompanyName) || "logoABJ.jpg",
        alt: companyName ? `Logotipo de ${companyName}` : "Logotipo de ABJ"
    };
}

function getSelectedEquipment() {
    return equipmentRows.find(
        item => String(item.id_equipo) === recordSelect.value
    );
}

function getResponsible(item) {
    return employees.find(
        employee => String(employee.id_empleado) === String(item.responsable_equipo)
    );
}

function populateCompanies() {
    [receivingCompanySelect, deliveringCompanySelect].forEach(select => {
        select.replaceChildren();
        addOption(select, "", "Selecciona una empresa");
        companies.forEach(company => {
            addOption(select, String(company.id_empresa), company.nombre_empresa);
        });
    });
}

function populateEquipment() {
    recordSelect.replaceChildren();
    addOption(recordSelect, "", "Selecciona un equipo");

    if (!equipmentRows.length) {
        recordSelect.options[0].textContent = "No hay equipos registrados en Supabase";
        recordSelect.disabled = true;
        clearEquipmentFields();
        return;
    }

    recordSelect.disabled = false;
    equipmentRows.forEach(item => {
        const responsible = getResponsible(item);
        const label = [
            `ID: ${displayValue(item.id_equipo)}`,
            `Etiqueta: ${displayValue(item.etiqueta_equipo)}`,
            displayValue(item.nombre_equipo, "Sin nombre"),
            `Responsable: ${responsible?.nombre_empleado || "Sin asignar"}`
        ].join(" · ");
        addOption(recordSelect, String(item.id_equipo), label);
    });
    clearEquipmentFields();
}

function clearEquipmentFields() {
    Object.values(equipmentFields).forEach(field => field.value = "");
    employeeNameInput.value = "";
    employeePositionInput.value = "";
    employeeAreaInput.value = "";
    receivingCompanySelect.value = "";
    monitorCountInput.value = "0";
    monitorBrandsInput.value = "";
    noBreakPresentInput.value = "no";
    noBreakModelInput.value = "";
    invoiceFileInput.value = "";
    invoiceFolioInput.value = "";
    invoiceIssueDateInput.value = "";
    invoiceStatus.textContent = "";
    kasperskyAccount = KASPERSKY_ACCOUNT;
}

function getNoBreakData(value) {
    const model = String(value ?? "").trim();
    const normalized = normalizeValue(model);
    const absentValues = ["no", "sin", "false", "0", "ninguno", "ninguna"];
    const presentValues = ["si", "yes", "true", "1", "con"];

    if (!normalized || absentValues.includes(normalized)) {
        return { present: false, model: "" };
    }
    if (presentValues.includes(normalized)) {
        return { present: true, model: "" };
    }
    return { present: true, model };
}

function updateEquipmentFields() {
    const item = getSelectedEquipment();
    invoiceFolioInput.value = "";
    invoiceIssueDateInput.value = "";
    invoiceFileInput.value = "";
    invoiceStatus.textContent = "";
    if (!item) {
        clearEquipmentFields();
        return;
    }

    const employee = getResponsible(item);
    const monitors = [item.monitor1_equipo, item.monitor2_equipo]
        .map(value => String(value ?? "").trim())
        .filter(value => value && !["no", "sin", "0"].includes(normalizeValue(value)));
    const noBreak = getNoBreakData(item.nobreak_equipo);

    equipmentFields.number.value = item.id_equipo ?? "";
    equipmentFields.label.value = item.etiqueta_equipo ?? "";
    equipmentFields.computerName.value = item.nombre_equipo ?? "";
    equipmentFields.motherboard.value = item.tarjetamadre_equipo ?? "";
    equipmentFields.type.value = item.tipo_equipo ?? "";
    equipmentFields.model.value = [
        item.marca_equipo,
        item.modelo_equipo
    ].filter(Boolean).join(" ");
    equipmentFields.serial.value = item.serie_equipo ?? "";
    equipmentFields.ram.value = item.ram_equipo ?? "";
    equipmentFields.keyboardBrand.value = item.marca_teclado ?? "";
    equipmentFields.mouseBrand.value = item.marca_mouse ?? "";
    equipmentFields.windows.value = item.windowsversion_equipo ?? "";
    equipmentFields.officeAccount.value = employee?.cuentaoffice ?? "";
    equipmentFields.kasperskyAccount.value = employee?.kaspersky?.cuenta_kas || KASPERSKY_ACCOUNT;
    equipmentFields.specs.value = "";
    employeeNameInput.value = employee?.nombre_empleado ?? "";
    employeePositionInput.value = employee?.cargo_empleado ?? "";
    employeeAreaInput.value = employee?.area_empleado ?? "";
    receivingCompanySelect.value = item.empresa_equipo == null
        ? ""
        : String(item.empresa_equipo);
    noBreakPresentInput.value = noBreak.present ? "si" : "no";
    noBreakModelInput.value = noBreak.model;

    const monitorCount = String(monitors.length);
    if (!Array.from(monitorCountInput.options).some(option => option.value === monitorCount)) {
        addOption(monitorCountInput, monitorCount, monitorCount);
    }
    monitorCountInput.value = monitorCount;
    monitorBrandsInput.value = monitors.join(", ");
    kasperskyAccount = employee?.kaspersky?.cuenta_kas || KASPERSKY_ACCOUNT;
}

function getFormValue(id, fallback = "No especificado") {
    const field = document.getElementById(id);
    const value = field instanceof HTMLSelectElement
        ? field.selectedOptions[0]?.textContent.trim()
        : field.value.trim();
    return value || fallback;
}

function appendParagraph(parent, text, className = "") {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    if (className) paragraph.className = className;
    parent.appendChild(paragraph);
    return paragraph;
}

function createEquipmentList() {
    const table = document.createElement("table");
    table.className = "report-equipment-table";
    const hasNoBreak = noBreakPresentInput.value === "si";
    const equipmentRows = [
        [
            ["Etiqueta (E)", getFormValue("equipmentLabel")],
            ["Tipo de equipo", getFormValue("equipmentType")]
        ],
        [
            ["N° de inventario", getFormValue("inventoryNumber")],
            ["Nombre del equipo", getFormValue("computerName")]
        ],
        [
            ["Número de serie", getFormValue("equipmentSerial")],
            ["Marca y modelo", getFormValue("equipmentModel")]
        ],
        [
            ["Tarjeta madre", getFormValue("motherboard")],
            ["Versión de Windows", getFormValue("windowsVersion")]
        ],
        [
            ["RAM", getFormValue("equipmentRam")],
            ["Marca del teclado", getFormValue("keyboardBrand")]
        ],
        [
            ["Marca del mouse", getFormValue("mouseBrand")],
            ["Cuenta de Office", getFormValue("officeAccount")]
        ],
        [
            ["No Break", hasNoBreak ? "Sí" : "No"],
            ["Kaspersky", getFormValue("kasperskyAccount", "No especificada")]
        ],
        [
            ["Modelo del No Break", hasNoBreak ? getFormValue("noBreakModel") : "No aplica"],
            ["Folio de factura", getFormValue("invoiceFolio")]
        ],
        [
            [
                "Fecha de emisión",
                invoiceIssueDateInput.value
                    ? formatDate(invoiceIssueDateInput.value)
                    : "No especificada"
            ]
        ],
        [
            ["Estado físico y funcional al recibir", getFormValue("equipmentCondition")]
        ]
    ];

    const specialNotes = equipmentFields.specs.value.trim();

    equipmentRows.forEach(fields => {
        const row = table.insertRow();
        fields.forEach(([label, value]) => {
            const cell = row.insertCell();
            if (fields.length === 1) cell.colSpan = 2;
            const strong = document.createElement("strong");
            strong.textContent = `${label}: `;
            cell.append(strong, document.createTextNode(value ?? ""));
        });
    });

    if (specialNotes) {
        const row = table.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 2;
        const strong = document.createElement("strong");
        strong.textContent = "Características o menciones especiales: ";
        cell.append(strong, document.createTextNode(specialNotes));
    }

    return table;
}

function createMonitorSection() {
    const section = document.createElement("section");
    section.className = "report-monitor-section";

    const heading = document.createElement("h3");
    heading.textContent = "Monitores asignados";
    section.appendChild(heading);

    const count = Number(monitorCountInput.value) || 0;
    if (!count) {
        appendParagraph(section, "No hay monitores registrados.");
    } else {
        appendParagraph(
            section,
            count === 1 ? "Cantidad: 1 monitor" : `Cantidad: ${count} monitores`
        );
        appendParagraph(section, `Marca(s): ${getFormValue("monitorBrands")}`);
    }
    return section;
}

function createCommitmentsList() {
    const commitments = [
        ["Uso adecuado: ", "Utilizar el equipo únicamente para fines laborales o académicos autorizados, cuidando su integridad física y funcional."],
        ["Software y seguridad: ", "No instalar software sin autorización, no alterar configuraciones de seguridad ni compartir contraseñas o accesos institucionales."],
        ["Resguardo y reporte: ", `Mantener el equipo bajo cuidado razonable y reportar de inmediato cualquier falla, daño, extravío o robo a ${getFormValue("itContact")}, Responsable de TI.`],
        ["Devolución: ", "Devolver el equipo y sus accesorios cuando sea requerido o al término de la relación laboral o asignación, salvo el desgaste natural por el uso ordinario."]
    ];
    const list = document.createElement("ol");
    list.className = "report-commitments";

    commitments.forEach(([heading, content]) => {
        const item = document.createElement("li");
        const strong = document.createElement("strong");
        strong.textContent = heading;
        item.append(strong, document.createTextNode(content));
        list.appendChild(item);
    });

    return list;
}

function formatDate(value) {
    if (!value) return "________________";
    return new Date(`${value}T12:00:00`).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function formatShortDate(date = new Date()) {
    return [
        String(date.getDate()).padStart(2, "0"),
        String(date.getMonth() + 1).padStart(2, "0"),
        date.getFullYear()
    ].join("/");
}

function createControlledDocumentFooter() {
    const footer = document.createElement("footer");
    footer.className = "report-controlled-footer";

    const heading = document.createElement("strong");
    heading.textContent = "DOCUMENTO CONTROLADO";
    footer.appendChild(heading);

    const metadata = document.createElement("p");
    [
        ["Código: ", "FOR-RH-012"],
        ["Versión: ", "01"],
        ["Fecha de emisión: ", formatShortDate()]
    ].forEach(([label, value], index) => {
        if (index) metadata.appendChild(document.createTextNode(" | "));
        const labelElement = document.createElement("strong");
        labelElement.textContent = label;
        metadata.append(labelElement, document.createTextNode(value));
    });
    footer.appendChild(metadata);

    const notice = document.createElement("p");
    const italicNotice = document.createElement("em");
    italicNotice.textContent = "Este documento es propiedad de Grupo ABJ del Pacífico. Queda prohibida su reproducción total o parcial sin autorización; cualquier copia impresa se considera \"Copia No Controlada\".";
    notice.appendChild(italicNotice);
    footer.appendChild(notice);

    return footer;
}

function renderPreview() {
    const name = getFormValue("employeeName");
    const cargo = getFormValue("employeePosition");
    const area = getFormValue("employeeArea");
    const place = getFormValue("reportReceivingCompany");
    const deliveringCompany = getFormValue("reportDeliveringCompany");
    const date = formatDate(document.getElementById("reportDate").value);

    preview.replaceChildren();

    const documentHeader = document.createElement("header");
    documentHeader.className = "report-document-header";

    const heading = document.createElement("h2");
    heading.textContent = "CARTA COMPROMISO Y RESPONSIVA DE USO DE EQUIPO DE CÓMPUTO";
    documentHeader.appendChild(heading);

    const logo = document.createElement("img");
    const companyLogo = getDeliveringCompanyLogo();
    logo.className = "report-document-logo";
    logo.src = `assets/img/${encodeURIComponent(companyLogo.file)}`;
    logo.alt = companyLogo.alt;
    documentHeader.appendChild(logo);
    preview.appendChild(documentHeader);

    appendParagraph(preview, `Lugar y fecha: ${place ? `${place}, ` : ""}${date}`);
    appendParagraph(
        preview,
        `Por medio de la presente, yo, ${name}, quien se desempeña como ${cargo} del área de ${area}, hago constar que recibo en resguardo y para uso exclusivo de las actividades asignadas el siguiente equipo de cómputo y accesorios, propiedad de Grupo ABJ del Pacífico:`
    );
    preview.appendChild(createEquipmentList());
    preview.appendChild(createMonitorSection());
    appendParagraph(preview, "Compromisos del usuario:");
    preview.appendChild(createCommitmentsList());
    appendParagraph(
        preview,
        "El desgaste natural de las herramientas de trabajo corresponde al uso ordinario y no debe confundirse con daños imputables.",
        "report-note"
    );
    const signatureSpacer = document.createElement("div");
    signatureSpacer.className = "report-signature-spacer";
    preview.appendChild(signatureSpacer);
    appendParagraph(preview, "Firmas de conformidad:", "report-signature-heading");

    const signatures = document.createElement("table");
    signatures.className = "report-signatures";
    const row = signatures.insertRow();
    [
        {
            label: `Entrega (Área de TI | ${deliveringCompany})`,
            signer: getFormValue("itContact")
        },
        {
            label: "Recursos Humanos",
            signer: getFormValue("hrContact")
        },
        {
            label: `Recibe (${cargo} de ${area})`,
            signer: name
        }
    ].forEach(signature => {
        const cell = row.insertCell();
        const line = document.createElement("p");
        line.className = "signature-line";
        const signer = document.createElement("strong");
        signer.textContent = signature.signer;
        const label = document.createElement("span");
        label.textContent = signature.label;
        cell.append(line, signer, label);
    });
    preview.appendChild(signatures);
    preview.appendChild(createControlledDocumentFooter());

    preview.hidden = false;
    printButton.disabled = false;
}

function invalidatePreview() {
    preview.hidden = true;
    printButton.disabled = true;
}

async function initializeInventory() {
    try {
        const data = await loadEquipmentData();
        equipmentRows = data.equipment;
        employees = data.employees;
        companies = data.companies;
        populateCompanies();
        populateEquipment();
    } catch (error) {
        console.error("No se pudieron cargar equipos para la carta desde Supabase.", error);
        recordSelect.disabled = true;
        await showAlert(
            error instanceof TypeError
                ? "No se pudo conectar con Supabase. Revisa la conexión y las políticas RLS."
                : error.message,
            { title: "No se pudieron cargar los datos" }
        );
    }
}

await initializeInventory();

const now = new Date();
document.getElementById("reportDate").value = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
].join("-");

recordSelect.addEventListener("change", () => {
    invoiceReadId += 1;
    updateEquipmentFields();
    invalidatePreview();
});
invoiceFileInput.addEventListener("change", async () => {
    const [file] = invoiceFileInput.files;
    if (!file) return;

    const readId = ++invoiceReadId;
    invoiceFolioInput.value = "";
    invoiceIssueDateInput.value = "";
    invoiceStatus.textContent = "Leyendo la factura en este navegador…";
    invalidatePreview();
    isReadingInvoice = true;
    invoiceFileInput.disabled = true;

    try {
        const invoiceData = await extractInvoiceData(file);
        if (readId !== invoiceReadId) return;
        if (invoiceData.invoiceFolio) {
            invoiceFolioInput.value = invoiceData.invoiceFolio;
        }
        if (invoiceData.issueDate) {
            invoiceIssueDateInput.value = invoiceData.issueDate;
        }

        const extracted = [
            invoiceData.invoiceFolio && "folio de factura",
            invoiceData.issueDate && "fecha de emisión"
        ].filter(Boolean);

        if (!extracted.length) {
            invoiceStatus.textContent = "No se detectaron los datos; puedes capturarlos manualmente.";
            await showAlert(
                "No se detectaron el folio de factura ni la fecha de emisión. Captúralos manualmente y revisa que el archivo sea legible.",
                { title: "No se encontraron datos" }
            );
            return;
        }

        const missing = [
            !invoiceData.invoiceFolio && "el folio de factura",
            !invoiceData.issueDate && "la fecha de emisión"
        ].filter(Boolean);
        invoiceStatus.textContent =
            `Se extrajo ${extracted.join(" y ")}. Revisa los datos.${missing.length ? ` Falta ${missing.join(" y ")}.` : ""}`;
    } catch (error) {
        console.error("No se pudieron extraer los datos de la factura.", error);
        invoiceStatus.textContent = "No se pudo leer el archivo; captura los datos manualmente.";
        await showAlert(
            error.message || "No se pudo leer la factura. Comprueba el archivo e inténtalo nuevamente.",
            { title: "No se pudo leer la factura" }
        );
    } finally {
        isReadingInvoice = false;
        invoiceFileInput.disabled = false;
    }
});
form.addEventListener("input", invalidatePreview);
form.addEventListener("change", invalidatePreview);
form.addEventListener("submit", async event => {
    event.preventDefault();
    if (isReadingInvoice) {
        await showAlert("Espera a que termine la lectura de la factura.", {
            title: "Lectura en curso"
        });
        return;
    }
    if (!recordSelect.value) {
        await showAlert("Selecciona un equipo del inventario de Supabase.", {
            title: "Falta seleccionar un equipo"
        });
        return;
    }
    renderPreview();
});
printButton.addEventListener("click", () => window.print());
