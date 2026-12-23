const overlay = document.createElement("div");
overlay.className = "app-modal-overlay";
overlay.hidden = true;
overlay.innerHTML = `
    <section
        class="app-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="appModalTitle"
        aria-describedby="appModalMessage"
    >
        <div class="app-modal-icon" aria-hidden="true">
            <i class="bi"></i>
        </div>
        <h2 class="app-modal-title" id="appModalTitle"></h2>
        <p class="app-modal-message" id="appModalMessage"></p>
        <form class="app-modal-form">
            <input
                class="app-modal-input"
                type="text"
                aria-label="Nombre del archivo o de la hoja"
                hidden
            >
            <div class="app-modal-actions">
                <button class="app-modal-cancel" type="button">Cancelar</button>
                <button class="app-modal-submit" type="submit">Aceptar</button>
            </div>
        </form>
    </section>
`;
document.body.appendChild(overlay);

const modal = overlay.querySelector(".app-modal");
const icon = overlay.querySelector(".app-modal-icon i");
const title = overlay.querySelector(".app-modal-title");
const message = overlay.querySelector(".app-modal-message");
const form = overlay.querySelector(".app-modal-form");
const input = overlay.querySelector(".app-modal-input");
const cancelButton = overlay.querySelector(".app-modal-cancel");
const submitButton = overlay.querySelector(".app-modal-submit");

let dialogQueue = Promise.resolve();

function presentDialog(options) {
    return new Promise(resolve => {
        const previousFocus = document.activeElement;
        const mode = options.mode;
        const cancelValue = mode === "prompt"
            ? null
            : mode === "confirm" ? false : undefined;
        let isOpen = true;

        title.textContent = options.title;
        message.textContent = options.message;
        submitButton.textContent = options.submitText;
        cancelButton.textContent = options.cancelText;
        cancelButton.hidden = mode === "alert";
        input.hidden = mode !== "prompt";
        input.value = options.defaultValue || "";
        input.placeholder = options.placeholder || "";
        icon.className = `bi ${options.icon}`;
        modal.dataset.tone = options.tone;

        const close = value => {
            if (!isOpen) return;
            isOpen = false;
            overlay.hidden = true;
            document.removeEventListener("keydown", handleKeydown);

            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
                previousFocus.focus();
            }

            resolve(value);
        };

        const handleKeydown = event => {
            if (event.key === "Escape") {
                event.preventDefault();
                close(cancelValue);
                return;
            }

            if (event.key !== "Tab") return;

            const focusable = [input, cancelButton, submitButton].filter(
                element => !element.hidden
            );
            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        form.onsubmit = event => {
            event.preventDefault();
            close(mode === "prompt" ? input.value : mode === "confirm");
        };
        cancelButton.onclick = () => close(cancelValue);
        overlay.onclick = event => {
            if (event.target === overlay) close(cancelValue);
        };

        document.addEventListener("keydown", handleKeydown);
        // Un <dialog> abierto tapa todo el body: el aviso debe ir dentro de él
        (document.querySelector("dialog[open]") || document.body).appendChild(overlay);
        overlay.hidden = false;
        if (mode === "prompt") {
            input.focus();
            input.select();
        } else {
            submitButton.focus();
        }
    });
}

function showDialog(options) {
    const result = dialogQueue.then(() => presentDialog(options));
    dialogQueue = result.then(() => undefined, () => undefined);
    return result;
}

export function showAlert(message, options = {}) {
    return showDialog({
        mode: "alert",
        title: options.title || "Aviso",
        message,
        submitText: options.submitText || "Entendido",
        cancelText: "",
        defaultValue: "",
        placeholder: "",
        icon: options.icon || "bi-info-circle-fill",
        tone: options.tone || "info"
    });
}

export function showConfirm(message, options = {}) {
    return showDialog({
        mode: "confirm",
        title: options.title || "Confirmar acción",
        message,
        submitText: options.submitText || "Continuar",
        cancelText: options.cancelText || "Cancelar",
        defaultValue: "",
        placeholder: "",
        icon: options.icon || "bi-exclamation-triangle-fill",
        tone: options.tone || "warning"
    });
}

export function showPrompt(message, defaultValue = "", options = {}) {
    return showDialog({
        mode: "prompt",
        title: options.title || "Escribe un nombre",
        message,
        submitText: options.submitText || "Guardar",
        cancelText: options.cancelText || "Cancelar",
        defaultValue,
        placeholder: options.placeholder || "",
        icon: options.icon || "bi-pencil-square",
        tone: options.tone || "info"
    });
}
