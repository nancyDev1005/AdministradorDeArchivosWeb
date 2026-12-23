import { showAlert } from "./dialogs.js";

const DUPLICATE_TITLE = "Correo repetido";

export function showSaveError(error) {
    const text = String(error?.message ?? error);
    // Respaldo: el índice único de la base de datos rechazó el correo
    const duplicated = error?.name === "DuplicateEmailError" ||
        (/duplicate key|23505/i.test(text) && /correo/i.test(text));

    return showAlert(
        duplicated && error.name !== "DuplicateEmailError"
            ? "Ese correo electrónico ya está registrado. Escribe uno diferente."
            : text,
        {
            title: duplicated ? DUPLICATE_TITLE : "No se pudo guardar",
            icon: "bi-exclamation-triangle-fill",
            tone: "danger"
        }
    );
}
