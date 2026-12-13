
import {
    getFiles,
    createFile,
    deleteFile,
    renameFile
} from "./api.js";
import { showConfirm, showPrompt } from "./dialogs.js";

const container = document.getElementById("filesContainer");
const emptyMessage = document.getElementById("emptyMessage");
const fileCount = document.getElementById("fileCount");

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

export function renderFiles(search = "") {
    const files = getFiles();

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
                renameFile(file.id, newName.trim());
                renderFiles(search);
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
                deleteFile(file.id);
                renderFiles(search);
            }
        });

        container.appendChild(card);
    });
}

export function initFiles() {
    document.getElementById("createFile").addEventListener("click", async () => {
        const name = await showPrompt(
            "Escribe el nombre de tu nuevo archivo.",
            "",
            { title: "Crear archivo", submitText: "Crear" }
        );

        if (name && name.trim()) {
            const file = createFile(name.trim());

            window.location.href =
                `editor.html?id=${encodeURIComponent(file.id)}`;
        }
    });

    document.getElementById("searchFiles").addEventListener("input", event => {
        renderFiles(event.target.value);
    });

    renderFiles();
}
