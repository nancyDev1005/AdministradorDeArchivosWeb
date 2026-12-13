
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

        button.addEventListener("dblclick", event => {
            event.stopPropagation();

            const newName = prompt(
                "Nombre de la hoja:",
                sheet.name
            );

            if (newName && newName.trim()) {
                callbacks.onRename(sheet.id, newName.trim());
            }
        });

        button.addEventListener("contextmenu", event => {
            event.preventDefault();

            if (sheets.length === 1) {
                alert("El archivo debe tener al menos una hoja.");
                return;
            }

            if (confirm(`¿Eliminar la hoja "${sheet.name}"?`)) {
                callbacks.onDelete(sheet.id);
            }
        });

        container.appendChild(button);
    });
}
