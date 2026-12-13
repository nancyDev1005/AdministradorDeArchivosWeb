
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

let file = getFile(fileId);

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

const grid = document.getElementById("spreadsheetGrid");
const sheetTabs = document.getElementById("sheetTabs");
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
    saveStatus.innerHTML =
        '<i class="bi bi-cloud-check"></i> Guardado';

    saveFile(file);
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

    let html = `
        <thead>
            <tr>
                <th class="corner-cell"></th>
    `;

    for (let col = 0; col < sheet.cols; col++) {
        html += `<th>${columnName(col)}</th>`;
    }

    html += `</tr></thead><tbody>`;

    for (let row = 0; row < sheet.rows; row++) {
        html += `
            <tr>
                <th class="row-header">${row + 1}</th>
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

    attachGridEvents(grid, {
        onChange: (address, value) => {
            sheet.cells[address] = {
                ...sheet.cells[address],
                value
            };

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

        sheet.cells[selectedAddress] ??= {
            value: selectedCell.innerText
        };

        sheet.cells[selectedAddress].style ??= {};

        const current = sheet.cells[selectedAddress].style;

        current[style] = !current[style];

        applyCellStyle(selectedCell, style);

        button.classList.toggle("active", current[style]);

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

    sheet.cells[selectedAddress] ??= {
        value: selectedCell.innerText
    };

    sheet.cells[selectedAddress].style ??= {};

    sheet.cells[selectedAddress].style[property] = value;

    applyCellStyle(selectedCell, property, value);

    saveChanges();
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
renderGrid();
renderTabs();
