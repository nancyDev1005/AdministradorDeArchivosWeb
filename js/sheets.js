import { showAlert, showConfirm, showPrompt } from "./dialogs.js";

export function renderSheetTabs(
    container,
    sheets,
    activeId,
    callbacks
) {
    container.innerHTML = "";

    sheets.forEach(sheet => {
        const button = document.createElement("button");

        button.className = "sheet-tab";
        button.classList.toggle("active", sheet.id === activeId);
        button.textContent = sheet.name;
        button.title = "Doble clic para renombrar";

        button.addEventListener("click", () => {
            callbacks.onSelect(sheet.id);
        });

        button.addEventListener("dblclick", async event => {
            event.stopPropagation();

            const newName = await showPrompt(
                "Escribe el nuevo nombre de esta hoja.",
                sheet.name,
                { title: "Renombrar hoja" }
            );

            if (newName && newName.trim()) {
                callbacks.onRename(sheet.id, newName.trim());
            }
        });

        button.addEventListener("contextmenu", async event => {
            event.preventDefault();

            if (sheets.length === 1) {
                await showAlert(
                    "Agrega otra hoja antes de eliminar esta.",
                    { title: "No se puede eliminar" }
                );
                return;
            }

            if (await showConfirm(
                `¿Quieres eliminar la hoja "${sheet.name}"? Esta acción no se puede deshacer.`,
                {
                    title: "Eliminar hoja",
                    submitText: "Eliminar",
                    tone: "danger",
                    icon: "bi-trash3-fill"
                }
            )) {
                callbacks.onDelete(sheet.id);
            }
        });

        container.appendChild(button);
    });
}
