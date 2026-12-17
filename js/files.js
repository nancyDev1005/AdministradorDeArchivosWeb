
import {
    getFiles,
    createFile,
    createDefaultSheet,
    deleteFile,
    renameFile
} from "./api.js";
import { showAlert, showConfirm, showPrompt } from "./dialogs.js";

const container = document.getElementById("filesContainer");
const emptyMessage = document.getElementById("emptyMessage");
const fileCount = document.getElementById("fileCount");
const MAX_IMPORT_ROWS = 500;
const MAX_IMPORT_COLUMNS = 50;
let files = [];

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatDate(date) {
    return new Date(date).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function convertWorkbookToSheets(workbook, xlsx) {
    if (!workbook.SheetNames.length) {
        throw new Error("El archivo no contiene hojas para importar.");
    }

    return workbook.SheetNames.map(name => {
        const worksheet = workbook.Sheets[name];
        const sheet = createDefaultSheet(name);
        let lastRow = -1;
        let lastColumn = -1;

        for (const address of Object.keys(worksheet)) {
            if (!/^[A-Z]+[1-9]\d*$/.test(address)) continue;

            const cell = worksheet[address];
            if (!cell || (cell.v === undefined && !cell.f)) continue;

            const { r: row, c: column } = xlsx.utils.decode_cell(address);
            if (row >= MAX_IMPORT_ROWS || column >= MAX_IMPORT_COLUMNS) {
                throw new Error(
                    `La hoja "${name}" supera el límite de ${MAX_IMPORT_ROWS} filas o ${MAX_IMPORT_COLUMNS} columnas.`
                );
            }

            const value = cell.w ?? (cell.v ?? `=${cell.f}`);
            if (value === "") continue;

            sheet.cells[address] = { value: String(value) };
            lastRow = Math.max(lastRow, row);
            lastColumn = Math.max(lastColumn, column);
        }

        sheet.rows = Math.max(sheet.rows, lastRow + 1);
        sheet.cols = Math.max(sheet.cols, lastColumn + 1);
        return sheet;
    });
}

export function renderFiles(search = "") {
    const filteredFiles = files.filter(file =>
        file.name.toLowerCase().includes(search.toLowerCase())
    );

    container.innerHTML = "";

    fileCount.textContent =
        `${filteredFiles.length} archivos`;

    emptyMessage.classList.toggle(
        "d-none",
        filteredFiles.length > 0
    );

    filteredFiles.forEach(file => {
        const card = document.createElement("div");
        card.className = "col-12 col-sm-6 col-lg-4";

        card.innerHTML = `
            <div class="file-card">
                <div class="d-flex justify-content-between align-items-center">

                    <div class="file-icon">
                        <i class="bi bi-file-earmark-spreadsheet"></i>
                    </div>

                    <div class="file-actions">
                        <button class="rename-file" title="Renombrar">
                            <i class="bi bi-pencil"></i>
                        </button>

                        <button class="delete-file" title="Eliminar">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>

                <h6 class="file-name">${escapeHTML(file.name)}</h6>

                <div class="file-date">
                    ${file.sheets.length} hojas · Modificado:
                    ${formatDate(file.updatedAt)}
                </div>
            </div>
        `;

        card.querySelector(".file-card").addEventListener("click", () => {
            window.location.href = `editor.html?id=${encodeURIComponent(file.id)}`;
        });

        card.querySelector(".rename-file").addEventListener("click", async event => {
            event.stopPropagation();

            const newName = await showPrompt(
                "Elige un nombre para este archivo.",
                file.name,
                { title: "Renombrar archivo" }
            );

            if (newName && newName.trim()) {
                try {
                    await renameFile(file.id, newName.trim());
                    await refreshFiles(search);
                } catch (error) {
                    console.error("No se pudo renombrar el archivo.", error);
                    await showAlert(error.message, { title: "No se pudo renombrar" });
                }
            }
        });

        card.querySelector(".delete-file").addEventListener("click", async event => {
            event.stopPropagation();

            if (await showConfirm(
                `¿Quieres eliminar "${file.name}"? Esta acción no se puede deshacer.`,
                {
                    title: "Eliminar archivo",
                    submitText: "Eliminar",
                    tone: "danger",
                    icon: "bi-trash3-fill"
                }
            )) {
                try {
                    await deleteFile(file.id);
                    await refreshFiles(search);
                } catch (error) {
                    console.error("No se pudo eliminar el archivo.", error);
                    await showAlert(error.message, { title: "No se pudo eliminar" });
                }
            }
        });

        container.appendChild(card);
    });
}

async function refreshFiles(search = "") {
    files = await getFiles();
    renderFiles(search);
}

export async function initFiles() {
    const importButton = document.getElementById("importExcel");
    const importInput = document.getElementById("importExcelFile");

    importButton.addEventListener("click", () => importInput.click());

    importInput.addEventListener("change", async () => {
        const [selectedFile] = importInput.files;
        if (!selectedFile) return;

        try {
            if (!/\.(xlsx|xls)$/i.test(selectedFile.name)) {
                await showAlert("Selecciona un archivo de Excel .xlsx o .xls.", {
                    title: "Formato no compatible"
                });
                return;
            }

            if (!window.XLSX) {
                await showAlert(
                    "No se pudo cargar el lector de Excel. Comprueba tu conexión e inténtalo nuevamente.",
                    { title: "No se pudo importar" }
                );
                return;
            }

            let workbook;
            try {
                workbook = window.XLSX.read(await selectedFile.arrayBuffer(), {
                    type: "array"
                });
            } catch (error) {
                console.error("No se pudo leer el archivo de Excel.", error);
                await showAlert("El archivo no se pudo leer o está dañado.", {
                    title: "No se pudo importar"
                });
                return;
            }

            let sheets;
            try {
                sheets = convertWorkbookToSheets(workbook, window.XLSX);
            } catch (error) {
                await showAlert(error.message, { title: "No se pudo importar" });
                return;
            }

            try {
                const fileName = selectedFile.name.replace(/\.(xlsx|xls)$/i, "");
                const importedFile = await createFile(
                    fileName || "Archivo importado",
                    sheets
                );
                window.location.href =
                    `editor.html?id=${encodeURIComponent(importedFile.id)}`;
            } catch (error) {
                console.error("No se pudo guardar el archivo importado.", error);
                await showAlert(
                    error.message || "No se pudo guardar el archivo en Supabase.",
                    { title: "No se pudo importar" }
                );
            }
        } finally {
            importInput.value = "";
        }
    });

    document.getElementById("createFile").addEventListener("click", async () => {
        const name = await showPrompt(
            "Escribe el nombre de tu nuevo archivo.",
            "",
            { title: "Crear archivo", submitText: "Crear" }
        );

        if (name && name.trim()) {
            try {
                const file = await createFile(name.trim());
                window.location.href =
                    `editor.html?id=${encodeURIComponent(file.id)}`;
            } catch (error) {
                console.error("No se pudo crear el archivo.", error);
                await showAlert(error.message, { title: "No se pudo crear" });
            }
        }
    });

    document.getElementById("searchFiles").addEventListener("input", event => {
        renderFiles(event.target.value);
    });

    try {
        await refreshFiles();
    } catch (error) {
        console.error("No se pudieron cargar los archivos.", error);
        await showAlert(error.message, { title: "No se pudieron cargar los archivos" });
    }
}
