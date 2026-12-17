import { getFiles } from "./api.js";
import { getCellAddress } from "./cells.js";
import { showAlert } from "./dialogs.js";

const fileSelect = document.getElementById("inventoryFile");
const sheetSelect = document.getElementById("inventorySheet");
const recordSelect = document.getElementById("inventoryRecord");
const form = document.getElementById("reportForm");
const preview = document.getElementById("reportPreview");
const printButton = document.getElementById("printReport");
let files;
try {
    files = await getFiles();
} catch (error) {
    console.error("No se pudieron cargar los archivos para el reporte.", error);
    await showAlert(error.message, { title: "No se pudieron cargar los archivos" });
    throw error;
}
const EXCLUDED_INVENTORY_COLUMN_INDEX = 19; // Zero-based index of Excel column T.
const KASPERSKY_ACCOUNT = "kaspersky@hotmail.com";
const employeeNameInput = document.getElementById("employeeName");
const employeeAreaInput = document.getElementById("employeeArea");
const monitorCountInput = document.getElementById("monitorCount");
const monitorBrandsInput = document.getElementById("monitorBrands");
const noBreakPresentInput = document.getElementById("noBreakPresent");
const noBreakModelInput = document.getElementById("noBreakModel");

const equipmentFields = {
    number: document.getElementById("inventoryNumber"),
    label: document.getElementById("equipmentLabel"),
    computerName: document.getElementById("computerName"),
    motherboard: document.getElementById("motherboard"),
    type: document.getElementById("equipmentType"),
    model: document.getElementById("equipmentModel"),
    serial: document.getElementById("equipmentSerial"),
    ram: document.getElementById("equipmentRam"),
    windows: document.getElementById("windowsVersion"),
    officeAccount: document.getElementById("officeAccount"),
    specs: document.getElementById("equipmentSpecs"),
    accessories: document.getElementById("equipmentAccessories")
};

function addOption(select, value, label) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
}

function getSelectedFile() {
    return files.find(file => file.id === fileSelect.value);
}

function getSelectedSheet() {
    return getSelectedFile()?.sheets.find(sheet => sheet.id === sheetSelect.value);
}

function readCell(sheet, row, column) {
    if (column === EXCLUDED_INVENTORY_COLUMN_INDEX) return "";
    return String(sheet.cells[getCellAddress(row, column)]?.value ?? "").trim();
}

function getHeaders(sheet) {
    return Array.from({ length: sheet.cols }, (_, column) => readCell(sheet, 0, column));
}

function normalizeHeader(value) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function findColumn(headers, aliases) {
    const normalizedHeaders = headers.map(normalizeHeader);

    for (const alias of aliases) {
        const index = normalizedHeaders.findIndex(
            header => header === normalizeHeader(alias)
        );
        if (index !== -1) return index;
    }

    for (const alias of aliases) {
        const normalizedAlias = normalizeHeader(alias);
        const index = normalizedHeaders.findIndex(
            header => header && header.includes(normalizedAlias)
        );
        if (index !== -1) return index;
    }

    return -1;
}

function isSensitiveHeader(header) {
    return /(^| )(contrasena|password|passwd|pass|pwd|clave|credential|credentials)( |$)/
        .test(normalizeHeader(header));
}

function findSafeColumn(headers, aliases) {
    return findColumn(
        headers.map(header => isSensitiveHeader(header) ? "" : header),
        aliases
    );
}

function findLabelColumn(headers) {
    const labelColumn = findSafeColumn(headers, [
        "etiqueta",
        "etiqueta de inventario",
        "numero de etiqueta",
        "no etiqueta",
        "tag"
    ]);
    if (labelColumn !== -1) return labelColumn;

    const explicitEColumn = headers.findIndex(
        header => !isSensitiveHeader(header) && normalizeHeader(header) === "e"
    );
    if (explicitEColumn !== -1) return explicitEColumn;

    return headers[4] ? -1 : 4;
}

function findNumberColumn(headers) {
    const simpleHeaders = new Set([
        "n",
        "no",
        "numero",
        "n inventario",
        "no inventario"
    ]);
    const exactColumn = headers.findIndex(header =>
        !isSensitiveHeader(header) && simpleHeaders.has(normalizeHeader(header))
    );
    if (exactColumn !== -1) return exactColumn;

    return findSafeColumn(headers, [
        "numero de inventario",
        "numero de activo",
        "n de inventario",
        "no de inventario"
    ]);
}

function findRamColumn(headers) {
    const column = findSafeColumn(headers, ["memoria ram", "ram instalada", "ram gb"]);
    if (column !== -1) return column;

    return headers.findIndex(header =>
        !isSensitiveHeader(header) && /^ram(?: |$)/.test(normalizeHeader(header))
    );
}

function getMonitorData(headers, values) {
    let explicitCount = null;
    const monitorSlots = new Set();
    let unnumberedMonitorCount = 0;
    const monitorBrands = [];
    const countColumn = findSafeColumn(headers, [
        "cantidad de monitores",
        "cantidad monitores",
        "numero de monitores",
        "num monitores"
    ]);

    if (countColumn !== -1) {
        const parsedCount = Number(values[countColumn]);
        if (Number.isInteger(parsedCount) && parsedCount >= 0) {
            explicitCount = parsedCount;
        }
    }

    headers.forEach((header, column) => {
        const normalizedHeader = normalizeHeader(header);
        const value = values[column];
        if (
            !normalizedHeader.includes("monitor") ||
            !value ||
            isSensitiveHeader(header) ||
            column === countColumn ||
            /(^| )(cantidad|numero|num)( |$)/.test(normalizedHeader)
        ) {
            return;
        }

        if (
            /^(monitor|monitores)$/.test(normalizedHeader) &&
            /^\d+$/.test(value)
        ) {
            explicitCount ??= Number(value);
            return;
        }

        const valuesForMonitor = value.split(/\s*[;,]\s*/).filter(Boolean);
        const slot = /(?:monitor|monitores)\s*([0-9]+|[a-z])\b/.exec(normalizedHeader);
        if (slot) {
            monitorSlots.add(slot[1]);
        } else if (
            !/(^| )(marca|modelo)( |$)/.test(normalizedHeader) ||
            valuesForMonitor.length > 1
        ) {
            unnumberedMonitorCount = Math.max(
                unnumberedMonitorCount,
                valuesForMonitor.length
            );
        } else {
            unnumberedMonitorCount = Math.max(unnumberedMonitorCount, 1);
        }

        if (/(^| )modelo( |$)/.test(normalizedHeader)) return;

        valuesForMonitor.forEach(brand => {
            if (brand && !monitorBrands.some(
                existing => existing.toLowerCase() === brand.toLowerCase()
            )) {
                monitorBrands.push(brand);
            }
        });
    });

    return {
        count: Math.max(
            explicitCount ?? 0,
            monitorSlots.size + unnumberedMonitorCount
        ),
        brands: monitorBrands.join(", ")
    };
}

function getNoBreakData(headers, values) {
    const modelColumn = findSafeColumn(headers, [
        "modelo no break",
        "modelo del no break",
        "modelo de no break",
        "no break modelo",
        "modelo nobreak",
        "modelo ups",
        "modelo de ups",
        "ups model"
    ]);
    const statusColumn = headers.findIndex((header, column) => {
        const normalizedHeader = normalizeHeader(header);
        return column !== modelColumn &&
            !isSensitiveHeader(header) &&
            /(^| )(no break|nobreak|ups)( |$)/.test(normalizedHeader) &&
            !/(^| )modelo( |$)/.test(normalizedHeader);
    });

    let model = modelColumn < 0 ? "" : values[modelColumn];
    const status = statusColumn < 0 ? "" : values[statusColumn];
    const normalizedStatus = normalizeHeader(status);
    const explicitlyNo = /^(no|sin|false|0|ninguno|ninguna)( |$)/.test(normalizedStatus);
    const explicitlyYes = /^(si|yes|true|1|con)( |$)/.test(normalizedStatus);

    if (status && !explicitlyNo && !explicitlyYes && !model) {
        model = status;
    }

    return {
        present: !explicitlyNo && (explicitlyYes || Boolean(status || model)),
        model
    };
}

function populateFiles() {
    fileSelect.replaceChildren();

    if (!files.length) {
        addOption(fileSelect, "", "No hay archivos guardados");
        fileSelect.disabled = true;
        return;
    }

    files.forEach(file => addOption(fileSelect, file.id, file.name));
    const inventoryFile = files.find(file =>
        normalizeHeader(file.name).includes("inventario")
    );
    if (inventoryFile) fileSelect.value = inventoryFile.id;
}

function populateSheets() {
    sheetSelect.replaceChildren();
    const file = getSelectedFile();

    if (!file?.sheets.length) {
        addOption(sheetSelect, "", "El archivo no tiene hojas");
        sheetSelect.disabled = true;
        populateRecords();
        return;
    }

    sheetSelect.disabled = false;
    file.sheets.forEach(sheet => addOption(sheetSelect, sheet.id, sheet.name));
    populateRecords();
}

function populateRecords() {
    recordSelect.replaceChildren();
    const sheet = getSelectedSheet();

    if (!sheet) {
        addOption(recordSelect, "", "Selecciona una hoja");
        recordSelect.disabled = true;
        clearEquipmentFields();
        return;
    }

    clearEquipmentFields();
    const headers = getHeaders(sheet);
    let recordCount = 0;
    recordSelect.disabled = false;
    addOption(recordSelect, "", "Selecciona un registro");

    for (let row = 1; row < sheet.rows; row++) {
        const values = headers.map((_, column) => readCell(sheet, row, column));
        if (!values.some(Boolean)) continue;

        const record = getRecordData(sheet, row);
        addOption(
            recordSelect,
            String(row),
            `N°: ${record.number || "—"} · E: ${record.label || "—"} · Responsable: ${record.responsible || "—"}`
        );
        recordCount++;
    }

    if (!recordCount) {
        recordSelect.options[0].textContent = "No hay registros; captura los datos manualmente";
        recordSelect.disabled = true;
        clearEquipmentFields();
    }
}

function clearEquipmentFields() {
    Object.values(equipmentFields).forEach(field => field.value = "");
    employeeNameInput.value = "";
    employeeAreaInput.value = "";
    monitorCountInput.value = "0";
    monitorBrandsInput.value = "";
    noBreakPresentInput.value = "no";
    noBreakModelInput.value = "";
}

function getRecordData(sheet, row) {
    const headers = getHeaders(sheet);
    const values = headers.map((_, column) => readCell(sheet, row, column));
    const getValue = aliases => {
        const column = findSafeColumn(headers, aliases);
        return column < 0 ? "" : values[column];
    };
    const labelColumn = findLabelColumn(headers);

    const numberColumn = findNumberColumn(headers);
    const number = numberColumn < 0 ? "" : values[numberColumn];
    const label = labelColumn < values.length ? values[labelColumn] : "";
    const computerNameColumn = findSafeColumn(headers, [
        "nombre del equipo",
        "nombre equipo",
        "hostname",
        "host name",
        "computer name"
    ]);
    const motherboardColumn = findSafeColumn(headers, [
        "tarjeta madre",
        "motherboard",
        "placa base"
    ]);
    const ramColumn = findRamColumn(headers);
    const windowsColumn = findSafeColumn(headers, [
        "version de windows",
        "windows",
        "sistema operativo",
        "version"
    ]);
    const officeAccountColumn = findSafeColumn(headers, [
        "cuenta de office",
        "usuario de office",
        "office account",
        "office"
    ]);
    const areaColumn = findSafeColumn(headers, ["area", "departamento"]);
    const noBreak = getNoBreakData(headers, values);
    const combinedBrandModel = getValue([
        "marca y modelo",
        "marca modelo",
        "marca/modelo",
        "modelo y marca"
    ]);
    const brand = getValue(["marca", "fabricante"]);
    const model = getValue(["modelo"]);
    const type = getValue(["tipo de equipo", "tipo", "equipo"]);
    const serial = getValue([
        "numero de serie",
        "no de serie",
        "n serie",
        "serie",
        "serial",
        "s/n"
    ]);
    const accessories = getValue(["accesorios", "accesorio", "perifericos"]);
    const responsible = getValue([
        "responsable",
        "nombre del responsable",
        "asignado a"
    ]);
    const monitors = getMonitorData(headers, values);

    return {
        number,
        label,
        computerName: computerNameColumn < 0 ? "" : values[computerNameColumn],
        motherboard: motherboardColumn < 0 ? "" : values[motherboardColumn],
        ram: ramColumn < 0 ? "" : values[ramColumn],
        windows: windowsColumn < 0 ? "" : values[windowsColumn],
        officeAccount: officeAccountColumn < 0 ? "" : values[officeAccountColumn],
        area: areaColumn < 0 ? "" : values[areaColumn],
        noBreak,
        responsible,
        monitors,
        type,
        model: combinedBrandModel || [brand, model].filter(Boolean).join(" "),
        serial,
        accessories
    };
}

function updateEquipmentFields() {
    const sheet = getSelectedSheet();
    const row = Number(recordSelect.value);

    if (!sheet || !recordSelect.value) {
        clearEquipmentFields();
        return;
    }

    const data = getRecordData(sheet, row);
    equipmentFields.number.value = data.number;
    equipmentFields.label.value = data.label;
    equipmentFields.computerName.value = data.computerName;
    equipmentFields.motherboard.value = data.motherboard;
    equipmentFields.type.value = data.type;
    equipmentFields.model.value = data.model;
    equipmentFields.serial.value = data.serial;
    equipmentFields.ram.value = data.ram;
    equipmentFields.windows.value = data.windows;
    equipmentFields.officeAccount.value = data.officeAccount;
    equipmentFields.specs.value = "";
    equipmentFields.accessories.value = data.accessories;
    employeeNameInput.value = data.responsible;
    employeeAreaInput.value = data.area;
    noBreakPresentInput.value = data.noBreak.present ? "si" : "no";
    noBreakModelInput.value = data.noBreak.model;
    const countValue = String(data.monitors.count);
    if (!Array.from(monitorCountInput.options).some(option => option.value === countValue)) {
        addOption(monitorCountInput, countValue, countValue);
    }
    monitorCountInput.value = countValue;
    monitorBrandsInput.value = data.monitors.brands;
}

function getFormValue(id, fallback = "No especificado") {
    const value = document.getElementById(id).value.trim();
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
            ["Cuenta de Office", getFormValue("officeAccount")]
        ],
        [
            ["No Break", hasNoBreak ? "Sí" : "No"],
            ["Kaspersky", KASPERSKY_ACCOUNT]
        ],
        [
            ["Modelo del No Break", hasNoBreak ? getFormValue("noBreakModel") : "No aplica"],
            ["N° de factura"],
        ],
        [
            ["Accesorios incluidos", getFormValue("equipmentAccessories")],
            ["Fecha de compra"]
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
            cell.append(strong, document.createTextNode(value));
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
    logo.className = "report-document-logo";
    logo.src = "assets/img/logoABJ.jpg";
    logo.alt = "Logotipo de ABJ";
    documentHeader.appendChild(logo);
    preview.appendChild(documentHeader);

    appendParagraph(preview, `Lugar y fecha: ${place ? `${place}, ` : ""}${date}`);
    appendParagraph(
        preview,
        `Por medio de la presente, yo, ${name}, responsable del área de ${area}, hago constar que recibo en resguardo y para uso exclusivo de las actividades asignadas el siguiente equipo de cómputo y accesorios, propiedad de Grupo ABJ del Pacífico:`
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
            label: `Recibe (Área: ${area})`,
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

populateFiles();
populateSheets();
document.getElementById("reportDate").value = [
    new Date().getFullYear(),
    String(new Date().getMonth() + 1).padStart(2, "0"),
    String(new Date().getDate()).padStart(2, "0")
].join("-");

fileSelect.addEventListener("change", () => {
    populateSheets();
    invalidatePreview();
});
sheetSelect.addEventListener("change", () => {
    populateRecords();
    invalidatePreview();
});
recordSelect.addEventListener("change", () => {
    updateEquipmentFields();
    invalidatePreview();
});
form.addEventListener("input", invalidatePreview);
form.addEventListener("change", invalidatePreview);
form.addEventListener("submit", event => {
    event.preventDefault();
    renderPreview();
});
printButton.addEventListener("click", () => window.print());
