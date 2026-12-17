
import {
    getFile,
    saveFile,
    createDefaultSheet
} from "./api.js";

import {
    getCellAddress,
    attachGridEvents,
    applyCellStyle,
    updateFormulaBar
} from "./cells.js";

import { renderSheetTabs } from "./sheets.js";
import { showAlert } from "./dialogs.js";

// Obtener archivo seleccionado
const params = new URLSearchParams(window.location.search);
const fileId = params.get("id");

let file;
try {
    file = await getFile(fileId);
} catch (error) {
    console.error("No se pudo cargar el archivo desde Supabase.", error);
    await showAlert(error.message, { title: "No se pudo cargar el archivo" });
    throw error;
}

if (!file) {
    showAlert("No se encontró el archivo solicitado.", {
        title: "Archivo no encontrado"
    }).then(() => {
        window.location.href = "index.html";
    });
    throw new Error("Archivo inexistente");
}

let activeSheetId = file.sheets[0].id;
let selectedAddress = "A1";
let selectedCell = null;
let resizeState = null;
let saveTimeout;
let saveQueue = Promise.resolve();
let saveVersion = 0;

const MIN_COLUMN_WIDTH = 40;
const MAX_COLUMN_WIDTH = 800;
const DEFAULT_COLUMN_WIDTH = 100;
const MIN_ROW_HEIGHT = 20;
const MAX_ROW_HEIGHT = 400;
const DEFAULT_ROW_HEIGHT = 26;
const ROW_HEADER_WIDTH = 45;
const RESIZE_HANDLE_SIZE = 6;

const grid = document.getElementById("spreadsheetGrid");
const sheetTabs = document.getElementById("sheetTabs");
const printArea = document.getElementById("printArea");
const formulaInput = document.getElementById("formulaInput");
const fileNameInput = document.getElementById("fileName");
const saveStatus = document.getElementById("saveStatus");

fileNameInput.value = file.name;

function getActiveSheet() {
    return file.sheets.find(sheet => sheet.id === activeSheetId);
}

function getActiveCell() {
    return getActiveSheet().cells[selectedAddress];
}

function saveChanges() {
    const version = ++saveVersion;
    saveStatus.innerHTML =
        '<i class="bi bi-cloud-arrow-up"></i> Guardando...';
    saveStatus.removeAttribute("title");
    clearTimeout(saveTimeout);

    saveTimeout = setTimeout(() => {
        const snapshot = JSON.parse(JSON.stringify(file));
        saveQueue = saveQueue.then(async () => {
            try {
                await saveFile(snapshot);
                if (version === saveVersion) {
                    saveStatus.innerHTML =
                        '<i class="bi bi-cloud-check"></i> Guardado';
                }
            } catch (error) {
                console.error("No se pudieron guardar los cambios.", error);
                if (version === saveVersion) {
                    saveStatus.innerHTML =
                        '<i class="bi bi-exclamation-triangle"></i> Error al guardar';
                    saveStatus.title = error.message;
                }
            }
        });
    }, 500);
}

function columnName(index) {
    let name = "";
    let number = index + 1;

    while (number > 0) {
        const remainder = (number - 1) % 26;
        name = String.fromCharCode(65 + remainder) + name;
        number = Math.floor((number - 1) / 26);
    }

    return name;
}

function renderGrid() {
    const sheet = getActiveSheet();
    let gridWidth = ROW_HEADER_WIDTH;

    let html = `
        <colgroup>
            <col class="row-number-column" style="width:${ROW_HEADER_WIDTH}px">
    `;

    for (let col = 0; col < sheet.cols; col++) {
        const width = getColumnWidth(sheet, col);
        gridWidth += width;
        html += `
            <col
                data-column-index="${col}"
                style="width:${width}px"
            >
        `;
    }

    html += `
        </colgroup>
        <thead>
            <tr>
                <th class="corner-cell"></th>
    `;

    for (let col = 0; col < sheet.cols; col++) {
        html += `
            <th class="column-header" data-column-index="${col}">
                ${columnName(col)}
            </th>
        `;
    }

    html += `</tr></thead><tbody>`;

    for (let row = 0; row < sheet.rows; row++) {
        html += `
            <tr data-row-index="${row}" style="height:${getRowHeight(sheet, row)}px">
                <th class="row-header" data-row-index="${row}">${row + 1}</th>
        `;

        for (let col = 0; col < sheet.cols; col++) {
            const address = getCellAddress(row, col);
            const cell = sheet.cells[address] || {};
            const style = cell.style || {};

            html += `
                <td
                    contenteditable="true"
                    spellcheck="false"
                    data-address="${address}"
                    style="
                        font-weight:${style.bold ? "bold" : "normal"};
                        font-style:${style.italic ? "italic" : "normal"};
                        text-decoration:${style.underline ? "underline" : "none"};
                        color:${style.color || "#000000"};
                        background-color:${style.background || "#ffffff"};
                        text-align:${style.align || "left"};
                    "
                >${escapeHTML(cell.value || "")}</td>
            `;
        }

        html += `</tr>`;
    }

    html += "</tbody>";

    grid.innerHTML = html;
    grid.style.width = `${gridWidth}px`;

    attachGridEvents(grid, {
        activeAddress: selectedAddress,
        onChange: (address, value) => {
            sheet.cells[address] = {
                ...sheet.cells[address],
                value
            };

            saveChanges();
        },

        onPaste: (startRow, startColumn, values, selected) => {
            const columnCount = Math.max(...values.map(row => row.length));
            sheet.rows = Math.max(sheet.rows, startRow + values.length);
            sheet.cols = Math.max(sheet.cols, startColumn + columnCount);

            values.forEach((row, rowOffset) => {
                row.forEach((value, columnOffset) => {
                    if (selected && !selected[rowOffset][columnOffset]) return;

                    const address = getCellAddress(
                        startRow + rowOffset,
                        startColumn + columnOffset
                    );
                    sheet.cells[address] = {
                        ...sheet.cells[address],
                        value
                    };
                });
            });

            selectedAddress = getCellAddress(startRow, startColumn);
            renderGrid();
            saveChanges();
        },

        onSelect: (address, value, cell) => {
            selectedAddress = address;
            selectedCell = cell;

            updateFormulaBar(address, value);
        }
    });

    selectedCell = grid.querySelector(
        `[data-address="${selectedAddress}"]`
    );

    if (selectedCell) {
        selectedCell.classList.add("selected-cell");

        updateFormulaBar(
            selectedAddress,
            selectedCell.innerText
        );
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function getPrintableBounds(sheet) {
    let lastRow = 0;
    let lastColumn = 0;

    Object.keys(sheet.cells).forEach(address => {
        const match = /^([A-Z]+)([1-9]\d*)$/.exec(address);
        if (!match) return;

        let column = 0;
        for (const letter of match[1]) {
            column = column * 26 + letter.charCodeAt(0) - 64;
        }

        lastRow = Math.max(lastRow, Number(match[2]) - 1);
        lastColumn = Math.max(lastColumn, column - 1);
    });

    return { lastRow, lastColumn };
}

function createPrintableSheet(sheet) {
    const { lastRow, lastColumn } = getPrintableBounds(sheet);
    const section = document.createElement("section");
    section.className = "print-sheet";

    const heading = document.createElement("h2");
    heading.textContent = sheet.name;
    section.appendChild(heading);

    const table = document.createElement("table");
    table.className = "print-grid";
    const columnWidths = [];

    for (let column = 0; column <= lastColumn; column++) {
        columnWidths.push(getColumnWidth(sheet, column));
    }

    const totalWidth = columnWidths.reduce((total, width) => total + width, 0);
    const colgroup = document.createElement("colgroup");
    columnWidths.forEach(width => {
        const column = document.createElement("col");
        column.style.width = `${(width / totalWidth) * 100}%`;
        colgroup.appendChild(column);
    });
    table.appendChild(colgroup);

    const body = document.createElement("tbody");
    for (let row = 0; row <= lastRow; row++) {
        const tableRow = document.createElement("tr");
        tableRow.style.height = `${getRowHeight(sheet, row)}px`;

        for (let column = 0; column <= lastColumn; column++) {
            const address = getCellAddress(row, column);
            const cell = sheet.cells[address] || {};
            const style = cell.style || {};
            const tableCell = document.createElement("td");

            tableCell.textContent = cell.value || "";
            tableCell.style.fontWeight = style.bold ? "bold" : "normal";
            tableCell.style.fontStyle = style.italic ? "italic" : "normal";
            tableCell.style.textDecoration = style.underline ? "underline" : "none";
            tableCell.style.color = style.color || "#000000";
            tableCell.style.backgroundColor = style.background || "#ffffff";
            tableCell.style.textAlign = style.align || "left";
            tableRow.appendChild(tableCell);
        }

        body.appendChild(tableRow);
    }

    table.appendChild(body);
    section.appendChild(table);
    return section;
}

document.getElementById("printFile").addEventListener("click", () => {
    printArea.replaceChildren();

    const title = document.createElement("h1");
    title.className = "print-title";
    title.textContent = file.name;
    printArea.appendChild(title);

    file.sheets.forEach(sheet => {
        printArea.appendChild(createPrintableSheet(sheet));
    });

    window.addEventListener("afterprint", () => {
        printArea.replaceChildren();
    }, { once: true });

    window.print();
});

function renderTabs() {
    renderSheetTabs(
        sheetTabs,
        file.sheets,
        activeSheetId,
        {
            onSelect: id => {
                activeSheetId = id;
                selectedAddress = "A1";
                renderGrid();
                renderTabs();
            },

            onRename: (id, name) => {
                const sheet = file.sheets.find(s => s.id === id);
                sheet.name = name;
                saveChanges();
                renderTabs();
            },

            onDelete: id => {
                file.sheets = file.sheets.filter(s => s.id !== id);

                if (activeSheetId === id) {
                    activeSheetId = file.sheets[0].id;
                    selectedAddress = "A1";
                    renderGrid();
                }

                saveChanges();
                renderTabs();
            }
        }
    );
}

// Agregar hoja
document.getElementById("addSheet").addEventListener("click", () => {
    const newSheet = createDefaultSheet(
        `Hoja ${file.sheets.length + 1}`
    );

    file.sheets.push(newSheet);
    activeSheetId = newSheet.id;
    selectedAddress = "A1";

    renderGrid();
    renderTabs();
    saveChanges();
});

// Cambiar nombre del archivo
fileNameInput.addEventListener("change", () => {
    if (fileNameInput.value.trim()) {
        file.name = fileNameInput.value.trim();
        saveChanges();
    } else {
        fileNameInput.value = file.name;
    }
});

// Guardar contenido de la barra de fórmulas
formulaInput.addEventListener("input", () => {
    const sheet = getActiveSheet();

    sheet.cells[selectedAddress] = {
        ...sheet.cells[selectedAddress],
        value: formulaInput.value
    };

    if (selectedCell) {
        selectedCell.innerText = formulaInput.value;
    }

    saveChanges();
});

formulaInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();

        if (selectedCell) {
            selectedCell.focus();
        }
    }
});

// Aplicar formato
document.querySelectorAll("[data-style]").forEach(button => {
    button.addEventListener("click", () => {
        if (!selectedCell) return;

        const style = button.dataset.style;
        const sheet = getActiveSheet();
        const currentStyle = sheet.cells[selectedAddress]?.style?.[style] || false;
        const nextValue = !currentStyle;

        getSelectedCells().forEach(cell => {
            const cellData = getCellData(sheet, cell);
            cellData.style[style] = nextValue;
            applyCellStyle(cell, style, nextValue);
        });

        button.classList.toggle("active", nextValue);

        saveChanges();
    });
});

// Color de texto
document.getElementById("textColor").addEventListener("input", event => {
    applyStyle("color", event.target.value);
});

// Color de fondo
document.getElementById("backgroundColor").addEventListener("input", event => {
    applyStyle("background", event.target.value);
});

// Alineación
document.querySelectorAll("[data-align]").forEach(button => {
    button.addEventListener("click", () => {
        applyStyle("align", button.dataset.align);
    });
});

function applyStyle(property, value) {
    if (!selectedCell) return;

    const sheet = getActiveSheet();

    getSelectedCells().forEach(cell => {
        const cellData = getCellData(sheet, cell);
        cellData.style[property] = value;
        applyCellStyle(cell, property, value);
    });

    saveChanges();
}

function getSelectedCells() {
    const cells = grid.querySelectorAll(
        "td.selected-cell, td.range-selected, td.multi-selected"
    );

    return cells.length ? Array.from(cells) : selectedCell ? [selectedCell] : [];
}

function getCellData(sheet, cell) {
    const address = cell.dataset.address;
    sheet.cells[address] ??= { value: cell.innerText };
    sheet.cells[address].style ??= {};
    return sheet.cells[address];
}

function getColumnWidth(sheet, index) {
    const width = Number(sheet.columnWidths?.[index]);
    return Number.isFinite(width)
        ? Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, width))
        : DEFAULT_COLUMN_WIDTH;
}

function getRowHeight(sheet, index) {
    const height = Number(sheet.rowHeights?.[index]);
    return Number.isFinite(height)
        ? Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, height))
        : DEFAULT_ROW_HEIGHT;
}

function startGridResize(event) {
    if (event.button !== 0) return;

    const columnHeader = event.target.closest("th[data-column-index]");
    const rowHeader = event.target.closest("th[data-row-index]");
    const columnRect = columnHeader?.getBoundingClientRect();
    const rowRect = rowHeader?.getBoundingClientRect();
    let type;
    let index;
    let coordinate;
    let size;

    if (
        columnHeader &&
        columnRect.right - event.clientX <= RESIZE_HANDLE_SIZE
    ) {
        type = "column";
        index = Number(columnHeader.dataset.columnIndex);
        coordinate = event.clientX;
        size = getColumnWidth(getActiveSheet(), index);
    } else if (
        rowHeader &&
        rowRect.bottom - event.clientY <= RESIZE_HANDLE_SIZE
    ) {
        type = "row";
        index = Number(rowHeader.dataset.rowIndex);
        coordinate = event.clientY;
        size = getRowHeight(getActiveSheet(), index);
    } else {
        return;
    }

    event.preventDefault();
    resizeState = {
        type,
        index,
        coordinate,
        size,
        changed: false
    };
    document.body.classList.add("resizing-grid", `resizing-${type}s`);
}

function resizeGrid(event) {
    if (!resizeState) return;

    const sheet = getActiveSheet();
    const isColumn = resizeState.type === "column";
    const dimensionName = isColumn ? "columnWidths" : "rowHeights";
    const minimum = isColumn ? MIN_COLUMN_WIDTH : MIN_ROW_HEIGHT;
    const maximum = isColumn ? MAX_COLUMN_WIDTH : MAX_ROW_HEIGHT;
    const currentCoordinate = isColumn ? event.clientX : event.clientY;
    const dimension = Math.round(
        Math.min(
            maximum,
            Math.max(
                minimum,
                resizeState.size + currentCoordinate - resizeState.coordinate
            )
        )
    );

    sheet[dimensionName] ??= {};
    sheet[dimensionName][resizeState.index] = dimension;
    resizeState.changed = true;

    if (isColumn) {
        const column = grid.querySelector(
            `col[data-column-index="${resizeState.index}"]`
        );
        column.style.width = `${dimension}px`;
        updateGridWidth(sheet);
    } else {
        const row = grid.tBodies[0].rows[resizeState.index];
        row.style.height = `${dimension}px`;
    }
}

function finishGridResize() {
    if (!resizeState) return;

    const changed = resizeState.changed;
    resizeState = null;
    document.body.classList.remove(
        "resizing-grid",
        "resizing-columns",
        "resizing-rows"
    );

    if (changed) {
        saveChanges();
    }
}

function autoFitColumn(index) {
    const sheet = getActiveSheet();
    const header = grid.querySelector(
        `th[data-column-index="${index}"]`
    );
    let width = header.scrollWidth;

    Array.from(grid.tBodies[0].rows).forEach(row => {
        width = Math.max(width, row.cells[index + 1].scrollWidth);
    });

    width = Math.min(
        MAX_COLUMN_WIDTH,
        Math.max(MIN_COLUMN_WIDTH, Math.ceil(width + 2))
    );
    sheet.columnWidths ??= {};
    sheet.columnWidths[index] = width;
    grid.querySelector(`col[data-column-index="${index}"]`).style.width =
        `${width}px`;
    updateGridWidth(sheet);
    saveChanges();
}

function autoFitRow(index) {
    const sheet = getActiveSheet();
    const row = grid.tBodies[0].rows[index];
    let contentHeight = DEFAULT_ROW_HEIGHT;

    Array.from(row.cells).forEach(cell => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const textHeight = range.getBoundingClientRect().height;
        const style = window.getComputedStyle(cell);
        const verticalSpacing =
            parseFloat(style.paddingTop) +
            parseFloat(style.paddingBottom) +
            parseFloat(style.borderTopWidth) +
            parseFloat(style.borderBottomWidth);
        contentHeight = Math.max(contentHeight, textHeight + verticalSpacing);
    });

    const height = Math.min(
        MAX_ROW_HEIGHT,
        Math.max(MIN_ROW_HEIGHT, Math.ceil(contentHeight))
    );

    sheet.rowHeights ??= {};
    sheet.rowHeights[index] = height;
    row.style.height = `${height}px`;
    saveChanges();
}

function updateGridWidth(sheet) {
    let width = ROW_HEADER_WIDTH;
    for (let column = 0; column < sheet.cols; column++) {
        width += getColumnWidth(sheet, column);
    }
    grid.style.width = `${width}px`;
}

function autoFitGridDimension(event) {
    const columnHeader = event.target.closest("th[data-column-index]");
    const rowHeader = event.target.closest("th[data-row-index]");

    if (
        columnHeader &&
        columnHeader.getBoundingClientRect().right - event.clientX <= RESIZE_HANDLE_SIZE
    ) {
        autoFitColumn(Number(columnHeader.dataset.columnIndex));
    } else if (
        rowHeader &&
        rowHeader.getBoundingClientRect().bottom - event.clientY <= RESIZE_HANDLE_SIZE
    ) {
        autoFitRow(Number(rowHeader.dataset.rowIndex));
    }
}

// Agregar fila
document.getElementById("addRow").addEventListener("click", () => {
    getActiveSheet().rows++;
    renderGrid();
    saveChanges();
});

// Agregar columna
document.getElementById("addColumn").addEventListener("click", () => {
    getActiveSheet().cols++;
    renderGrid();
    saveChanges();
});

// Inicializar editor
grid.addEventListener("pointerdown", startGridResize);
grid.addEventListener("dblclick", autoFitGridDimension);
window.addEventListener("pointermove", resizeGrid);
window.addEventListener("pointerup", finishGridResize);
window.addEventListener("pointercancel", finishGridResize);

renderGrid();
renderTabs();
