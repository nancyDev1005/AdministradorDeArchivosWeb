
import { getAccessToken } from "../database/auth.js";
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "../database/supabase-config.js";

const TABLE = "dominios";

const grid = document.getElementById("domainsGrid");
const loading = document.getElementById("domainsLoading");
const errorContainer = document.getElementById("domainsError");
const empty = document.getElementById("domainsEmpty");

// Diálogos
const addDialog = document.getElementById("addDomainDialog");
const editDialog = document.getElementById("editDomainDialog");
const deleteDialog = document.getElementById("deleteDomainDialog");

// Formularios
const addForm = document.getElementById("addDomainForm");
const editForm = document.getElementById("editDomainForm");

// Botones
const addButton = document.getElementById("addAccountButton");
const reloadButton = document.getElementById("reloadAccounts");
const confirmDeleteButton = document.getElementById("confirmDeleteDomain");

// Imágenes locales
const domainImages = {
    "alvarezfletesnacionales.com": "alvarezfletesnacionales.webp",
    "alvezfreight.com": "alvezfreight.webp",
    "grupoabjdelpacifico.com": "grupoabjdelpacifico.webp",
    "grupoalvez.com.mx": "grupoalvez-mx.webp"
};

// -------------------------------------
// API SUPABASE
// -------------------------------------

async function api(path, options = {}) {
    const accessToken = await getAccessToken();

    if (!accessToken) {
        throw new Error("No se encontró una sesión activa.");
    }

    const {
        method = "GET",
        body = null
    } = options;

    const response = await fetch(
        `${SUPABASE_REST_URL}${path}`,
        {
            method,
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
                Prefer: "return=representation"
            },
            ...(body !== null ? {
                body: JSON.stringify(body)
            } : {})
        }
    );

    const responseText = await response.text();

    if (!response.ok) {
        let message = responseText;

        try {
            const detail = JSON.parse(responseText);
            message = detail.message || responseText;
        } catch {
            // Se conserva el mensaje original.
        }

        throw new Error(message || "Ocurrió un error al procesar la solicitud.");
    }

    return responseText ? JSON.parse(responseText) : null;
}

// -------------------------------------
// UTILIDADES
// -------------------------------------

function formatDate(date) {
    if (!date) return "Sin fecha";

    const [year, month, day] = date.split("-");

    return `${day}/${month}/${year}`;
}

function normalizeDomain(domain) {
    return domain
        .trim()
        .replace(/^https?:\/\//i, "")
        .replace(/\/+$/, "")
        .toLowerCase();
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function validateDomain(name, registration, expiration) {
    const cleanName = normalizeDomain(name);

    if (!cleanName) {
        throw new Error("Ingresa el nombre del dominio.");
    }

    if (cleanName.includes("/") || cleanName.includes(" ")) {
        throw new Error("Ingresa un nombre de dominio válido.");
    }

    try {
        const parsed = new URL(`https://${cleanName}`);

        if (!parsed.hostname.includes(".")) {
            throw new Error();
        }
    } catch {
        throw new Error("El nombre del dominio no es válido.");
    }

    if (!registration || !expiration) {
        throw new Error("Completa las fechas del dominio.");
    }

    if (expiration < registration) {
        throw new Error("La fecha de vencimiento no puede ser anterior a la fecha de registro.");
    }

    return cleanName;
}

function showError(message) {
    errorContainer.textContent = message;
    errorContainer.classList.remove("d-none");
}

function closeDialog(dialog) {
    if (dialog?.open) {
        dialog.close();
    }
}

function openDialog(dialog) {
    if (dialog && !dialog.open) {
        dialog.showModal();
    }
}

// -------------------------------------
// CREAR TARJETAS
// -------------------------------------

function createDomainCard(domain) {
    const cleanDomain = normalizeDomain(domain.nombre_dominio);
    const url = `https://${cleanDomain}`;
    const image = domainImages[cleanDomain] || "default.jpg";

    const card = document.createElement("article");
    card.className = "domain-card";

    card.innerHTML = `
        <div class="domain-preview">
            <a
                href="${escapeHTML(url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="domain-preview-link"
                aria-label="Visitar ${escapeHTML(cleanDomain)}"
            >
                <img
                    src="assets/img/dominios/${escapeHTML(image)}"
                    alt="Vista previa de ${escapeHTML(cleanDomain)}"
                    loading="lazy"
                >

                <div class="preview-overlay">
                    <span>
                        <i class="bi bi-box-arrow-up-right"></i>
                        Abrir sitio web
                    </span>
                </div>
            </a>

            <div class="preview-fallback" hidden>
                <i class="bi bi-globe2"></i>
                <span>Vista previa no disponible</span>
            </div>
        </div>

        <div class="domain-content">
            <div class="domain-information">
                <h5 class="domain-name">${escapeHTML(cleanDomain)}</h5>

                <span class="text-muted small">
                    <i class="bi bi-globe2 me-1"></i>
                    Dominio registrado
                </span>
            </div>

            <div class="domain-dates">
                <div>
                    <span>Registro</span>
                    <strong>${formatDate(domain.registro_dominio)}</strong>
                </div>

                <div>
                    <span>Vencimiento</span>
                    <strong>${formatDate(domain.vencimiento_dominio)}</strong>
                </div>
            </div>

            <a
                href="${escapeHTML(url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn-outline-primary w-100 mt-3"
            >
                <i class="bi bi-box-arrow-up-right me-2"></i>
                Visitar dominio
            </a>

            <div class="domain-actions d-flex gap-2 mt-2">
                <button
                    type="button"
                    class="btn btn-outline-secondary flex-fill edit-domain"
                    data-id="${domain.id_dominio}"
                >
                    <i class="bi bi-pencil me-1"></i>
                    Editar
                </button>

                <button
                    type="button"
                    class="btn btn-outline-danger flex-fill delete-domain"
                    data-id="${domain.id_dominio}"
                    data-name="${escapeHTML(cleanDomain)}"
                >
                    <i class="bi bi-trash me-1"></i>
                    Eliminar
                </button>
            </div>
        </div>
    `;

    const previewImage = card.querySelector(".domain-preview img");

    previewImage.addEventListener("error", () => {
        previewImage.hidden = true;

        card.querySelector(".preview-fallback").hidden = false;
    });

    // Abrir edición
    card.querySelector(".edit-domain").addEventListener("click", () => {
        openEditDialog(domain);
    });

    // Abrir confirmación de eliminación
    card.querySelector(".delete-domain").addEventListener("click", () => {
        openDeleteDialog(domain);
    });

    return card;
}

// -------------------------------------
// CARGAR DOMINIOS
// -------------------------------------

async function loadDomains() {
    loading.classList.remove("d-none");
    errorContainer.classList.add("d-none");
    empty.classList.add("d-none");
    grid.innerHTML = "";

    try {
        const domains = await api(
            `/${TABLE}?select=id_dominio,nombre_dominio,registro_dominio,vencimiento_dominio&activo=eq.true&order=nombre_dominio.asc`
        );

        if (!domains || domains.length === 0) {
            empty.classList.remove("d-none");
            return;
        }

        domains.forEach(domain => {
            grid.appendChild(createDomainCard(domain));
        });

    } catch (error) {
        console.error("Error cargando dominios:", error);
        showError(error.message);

    } finally {
        loading.classList.add("d-none");
    }
}

// -------------------------------------
// AÑADIR DOMINIO
// -------------------------------------

addButton.addEventListener("click", () => {
    addForm.reset();
    openDialog(addDialog);
});

addForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = addForm.querySelector('[type="submit"]');
    button.disabled = true;

    try {
        const nombre = validateDomain(
            document.getElementById("newDomainName").value,
            document.getElementById("newDomainRegistration").value,
            document.getElementById("newDomainExpiration").value
        );

        const registro = document.getElementById("newDomainRegistration").value;
        const vencimiento = document.getElementById("newDomainExpiration").value;

        await api(`/${TABLE}`, {
            method: "POST",
            body: {
                nombre_dominio: nombre,
                registro_dominio: registro,
                vencimiento_dominio: vencimiento,
                activo: true
            }
        });
        closeDialog(addDialog);
        addForm.reset();

        await loadDomains();

    } catch (error) {
        console.error("Error añadiendo dominio:", error);
        alert(error.message);

    } finally {
        button.disabled = false;
    }
});

// -------------------------------------
// EDITAR DOMINIO
// -------------------------------------

function openEditDialog(domain) {
    document.getElementById("editDomainId").value = domain.id_dominio;
    document.getElementById("editDomainName").value = domain.nombre_dominio;
    document.getElementById("editDomainRegistration").value = domain.registro_dominio || "";
    document.getElementById("editDomainExpiration").value = domain.vencimiento_dominio || "";

    openDialog(editDialog);
}

editForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = editForm.querySelector('[type="submit"]');
    button.disabled = true;

    try {
        const id = document.getElementById("editDomainId").value;

        const nombre = validateDomain(
            document.getElementById("editDomainName").value,
            document.getElementById("editDomainRegistration").value,
            document.getElementById("editDomainExpiration").value
        );

        const registro = document.getElementById("editDomainRegistration").value;
        const vencimiento = document.getElementById("editDomainExpiration").value;

        await api(
            `/${TABLE}?id_dominio=eq.${encodeURIComponent(id)}`,
            {
                method: "PATCH",
                body: {
                    nombre_dominio: nombre,
                    registro_dominio: registro,
                    vencimiento_dominio: vencimiento
                }
            }
        );

        closeDialog(editDialog);

        await loadDomains();

    } catch (error) {
        console.error("Error editando dominio:", error);
        alert(error.message);

    } finally {
        button.disabled = false;
    }
});

// -------------------------------------
// ELIMINAR DOMINIO
// -------------------------------------

function openDeleteDialog(domain) {
    document.getElementById("deleteDomainId").value = domain.id_dominio;
    document.getElementById("deleteDomainName").textContent = domain.nombre_dominio;

    openDialog(deleteDialog);
}

confirmDeleteButton.addEventListener("click", async () => {
    const id = document.getElementById("deleteDomainId").value;

    if (!id) return;

    confirmDeleteButton.disabled = true;

    try {

        await api(
            `/${TABLE}?id_dominio=eq.${encodeURIComponent(id)}`,
            {
                method: "PATCH",
                body: {
                    activo: false
                }
            }
        );
              

        closeDialog(deleteDialog);

        await loadDomains();

    } catch (error) {
        console.error("Error eliminando dominio:", error);
        alert(error.message);

    } finally {
        confirmDeleteButton.disabled = false;
    }
});

// -------------------------------------
// CERRAR DIÁLOGOS
// -------------------------------------

document.querySelectorAll("[data-close-dialog]").forEach(button => {
    button.addEventListener("click", () => {
        const dialogId = button.dataset.closeDialog;
        closeDialog(document.getElementById(dialogId));
    });
});

// -------------------------------------
// ACTUALIZAR
// -------------------------------------

reloadButton.addEventListener("click", loadDomains);

// Carga inicial
loadDomains();
