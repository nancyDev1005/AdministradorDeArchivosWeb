import {
    deleteAccount,
    loadAccountsData,
    saveAccount
} from "../database/accounts-api.js";
import { showSaveError } from "./email-validation.js";
import { claveCell } from "./claves.js";
import { request } from "./tabla-crud.js";

const accountsTableHead = document.getElementById("accountsTableHead");
const accountsTableBody = document.getElementById("accountsTableBody");
const accountStatus = document.getElementById("accountStatus");
const accountError = document.getElementById("accountError");
const accountSearch = document.getElementById("accountSearch");
const accountDialog = document.getElementById("accountDialog");
const accountForm = document.getElementById("accountForm");
const accountFormFields = document.getElementById("accountFormFields");
const accountFormError = document.getElementById("accountFormError");
const saveAccountButton = document.getElementById("saveAccountButton");
const accountListTitle = document.getElementById("accountListTitle");
const accountCount = document.getElementById("accountCount");
const accountsEmpty = document.getElementById("accountsEmpty");
const tabs = [...document.querySelectorAll("[data-account-kind]")];

const kindSettings = {
    kaspersky: {
        title: "Cuentas de Kaspersky",
        singular: "cuenta de Kaspersky",
        id: "id_kas",
        columns: ["Cuenta", "Licencia", "Contraseña", "Vencimiento", "Asignada a", "Acciones"]
    },
    office: {
        title: "Cuentas de Office 365",
        singular: "cuenta de Office 365",
        id: "id_cuenta",
        columns: ["Cuenta Office", "Contraseña", "Vencimiento", "Asignada a", "Acciones"]
    },
    email: {
        title: "Correos electrónicos",
        singular: "correo electrónico",
        id: "id_correo",
        columns: ["Correo electrónico", "Empleado", "Empresa", "Acciones"]
    }
};

let activeKind = "kaspersky";
let editingAccount = null;
let accountsData = {
    kaspersky: [],
    office: [],
    emails: [],
    employees: [],
    companies: []
};

function text(value, fallback = "—") {
    return value === null || value === undefined || String(value).trim() === ""
        ? fallback
        : String(value);
}

function renderTabs() {
    tabs.forEach(tab => {
        const selected = tab.dataset.accountKind === activeKind;
        tab.classList.toggle("is-active", selected);
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
    });
    document.getElementById("accountsPanel").setAttribute(
        "aria-labelledby",
        tabs.find(tab => tab.dataset.accountKind === activeKind).id
    );
}

function getEmployeesForAccount(kind, account) {
    const accountId = String(account[kindSettings[kind].id]);
    return accountsData.employees.filter(employee => {
        const assignedId = kind === "office"
            ? employee.cuentaoffice_empleado
            : employee.kaspersky_empleado;
        return assignedId !== null && String(assignedId) === accountId;
    });
}

function getCompanyName(id) {
    return accountsData.companies.find(company =>
        String(company.id_empresa) === String(id)
    )?.nombre_empresa || "Empresa sin nombre";
}

function renderCell(value, className = "") {
    const cell = document.createElement("td");
    if (className) cell.className = className;
    cell.textContent = text(value);
    return cell;
}

function renderClaveCell(tabla, id) {
    const cell = document.createElement("td");
    cell.appendChild(claveCell(tabla, id));
    return cell;
}

function addActionButton(row, label, icon, className, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `account-action ${className}`;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = `<i class="bi ${icon}" aria-hidden="true"></i>`;
    button.addEventListener("click", action);
    row.appendChild(button);
}

function renderAccountRow(kind, account) {
    const row = document.createElement("tr");
    const assignedEmployees = kind === "office" || kind === "kaspersky"
        ? getEmployeesForAccount(kind, account)
        : [];
    const assignedNames = assignedEmployees.map(employee =>
        text(employee.nombre_empleado)
    ).join(", ");

    if (kind === "kaspersky") {
        row.append(
            renderCell(account.cuenta_kas),
            renderCell(account.licencia_kas),
            renderClaveCell("kaspersky", account.id_kas),
            renderCell(account.vencimiento_kas),
            renderCell(assignedNames || "Sin asignar")
        );
    } else if (kind === "office") {
        row.append(
            renderCell(account.cuenta),
            renderClaveCell("office365", account.id_cuenta),
            renderCell(account.vencimiento),
            renderCell(assignedNames || "Sin asignar")
        );
    } else {
        const employee = accountsData.employees.find(item =>
            String(item.id_empleado) === String(account.empleado)
        );
        row.append(
            renderCell(account.correo_electronico),
            renderCell(employee?.nombre_empleado),
            renderCell(getCompanyName(account.empresa))
        );
    }

    const actions = document.createElement("td");
    actions.className = "account-actions-cell";
    addActionButton(
        actions,
        `Editar ${kindSettings[kind].singular}`,
        "bi-pencil",
        "account-edit-action",
        () => openAccountDialog(kind, account)
    );
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "account-action account-delete-action";
    deleteButton.setAttribute("aria-label", `Eliminar ${kindSettings[kind].singular}`);
    deleteButton.title = assignedNames
        ? "No se puede eliminar mientras esté asignada"
        : `Eliminar ${kindSettings[kind].singular}`;
    deleteButton.disabled = assignedEmployees.length > 0;
    deleteButton.innerHTML = '<i class="bi bi-trash3" aria-hidden="true"></i>';
    deleteButton.addEventListener("click", () => removeAccount(kind, account));
    actions.appendChild(deleteButton);
    row.appendChild(actions);
    return row;
}

function accountSearchText(kind, account) {
    if (kind === "kaspersky") {
        return [
            account.cuenta_kas,
            account.licencia_kas,
            account.vencimiento_kas,
            ...getEmployeesForAccount(kind, account).map(item => item.nombre_empleado)
        ].join(" ");
    }
    if (kind === "office") {
        return [
            account.cuenta,
            account.vencimiento,
            ...getEmployeesForAccount(kind, account).map(item => item.nombre_empleado)
        ].join(" ");
    }

    const employee = accountsData.employees.find(item =>
        String(item.id_empleado) === String(account.empleado)
    );
    return [
        account.correo_electronico,
        employee?.nombre_empleado,
        getCompanyName(account.empresa)
    ].join(" ");
}

function renderAccounts() {
    const settings = kindSettings[activeKind];
    const list = activeKind === "email"
        ? accountsData.emails
        : accountsData[activeKind];
    const query = accountSearch.value.trim().toLocaleLowerCase();
    const filtered = list.filter(account =>
        accountSearchText(activeKind, account).toLocaleLowerCase().includes(query)
    );

    accountListTitle.textContent = settings.title;
    accountCount.textContent = `${filtered.length} ${filtered.length === 1 ? "registro" : "registros"}`;
    accountsTableHead.replaceChildren();
    const headerRow = document.createElement("tr");
    settings.columns.forEach(label => {
        const cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = label;
        headerRow.appendChild(cell);
    });
    accountsTableHead.appendChild(headerRow);
    accountsTableBody.replaceChildren();
    filtered.forEach(account => accountsTableBody.appendChild(
        renderAccountRow(activeKind, account)
    ));
    accountsEmpty.classList.toggle("d-none", filtered.length > 0);
    accountsEmpty.querySelector("h5").textContent = query
        ? "No hay coincidencias"
        : "No hay cuentas registradas";
    accountsEmpty.querySelector("p").textContent = query
        ? "Prueba con otro término de búsqueda."
        : "Agrega una cuenta para registrarla en Supabase.";

    document.getElementById("kasperskyCount").textContent = accountsData.kaspersky.length;
    document.getElementById("officeCount").textContent = accountsData.office.length;
    document.getElementById("emailCount").textContent = accountsData.emails.length;
}

function appendInput(labelText, name, value = "", type = "text", required = false) {
    const label = document.createElement("label");
    label.className = "account-form-field";
    const caption = document.createElement("span");
    caption.textContent = labelText;
    const input = document.createElement("input");
    input.className = "form-control";
    input.name = name;
    input.type = type;
    input.value = value ?? "";
    input.required = required;
    label.append(caption, input);
    accountFormFields.appendChild(label);
}

function appendPassword() {
    appendInput("Contraseña", "psw", "", "password");
    const input = accountFormFields.querySelector('[name="psw"]');
    input.autocomplete = "new-password";
    input.placeholder = "Al editar, vacío = no cambiar";
}

function appendSelect(labelText, name, rows, idField, nameField, selectedId) {
    const label = document.createElement("label");
    label.className = "account-form-field";
    const caption = document.createElement("span");
    caption.textContent = labelText;
    const select = document.createElement("select");
    select.className = "form-select";
    select.name = name;
    select.required = true;
    select.add(new Option(`Selecciona ${labelText.toLocaleLowerCase()}`, ""));
    rows.forEach(row => {
        select.add(new Option(
            text(row[nameField]),
            String(row[idField]),
            false,
            String(row[idField]) === String(selectedId)
        ));
    });
    label.append(caption, select);
    accountFormFields.appendChild(label);
}

function openAccountDialog(kind, account = null) {
    activeKind = kind;
    editingAccount = account;
    accountForm.reset();
    accountFormFields.replaceChildren();
    accountFormError.hidden = true;
    accountFormError.textContent = "";
    document.getElementById("accountDialogTitle").textContent =
        `${account ? "Editar" : "Añadir"} ${kindSettings[kind].singular}`;

    if (kind === "kaspersky") {
        appendInput("Cuenta", "cuenta_kas", account?.cuenta_kas, "text", true);
        appendInput("Licencia", "licencia_kas", account?.licencia_kas);
        appendInput(
            "Vencimiento",
            "vencimiento_kas",
            String(account?.vencimiento_kas ?? "").slice(0, 10),
            "date"
        );
        appendPassword();
    } else if (kind === "office") {
        appendInput("Cuenta Office", "cuenta", account?.cuenta, "text", true);
        appendPassword();
        appendInput(
            "Vencimiento",
            "vencimiento",
            String(account?.vencimiento ?? "").slice(0, 10),
            "date"
        );
    } else {
        appendInput(
            "Correo electrónico",
            "correo_electronico",
            account?.correo_electronico,
            "email",
            true
        );
        appendSelect(
            "Empleado",
            "empleado",
            accountsData.employees,
            "id_empleado",
            "nombre_empleado",
            account?.empleado
        );
        appendSelect(
            "Empresa",
            "empresa",
            accountsData.companies,
            "id_empresa",
            "nombre_empresa",
            account?.empresa
        );
    }

    if (typeof accountDialog.showModal === "function") {
        accountDialog.showModal();
    } else {
        accountDialog.setAttribute("open", "");
    }
}

function closeAccountDialog() {
    if (typeof accountDialog.close === "function") {
        accountDialog.close();
    } else {
        accountDialog.removeAttribute("open");
    }
}

function getFormValues(kind) {
    const formData = new FormData(accountForm);
    if (kind === "kaspersky") {
        return {
            cuenta_kas: formData.get("cuenta_kas").trim(),
            licencia_kas: formData.get("licencia_kas").trim() || null,
            vencimiento_kas: formData.get("vencimiento_kas") || null
        };
    }
    if (kind === "office") {
        return {
            cuenta: formData.get("cuenta").trim(),
            vencimiento: formData.get("vencimiento") || null
        };
    }
    return {
        correo_electronico: formData.get("correo_electronico").trim(),
        empleado: formData.get("empleado"),
        empresa: formData.get("empresa")
    };
}

async function removeAccount(kind, account) {
    const name = kind === "kaspersky"
        ? account.cuenta_kas
        : kind === "office"
            ? account.cuenta
            : account.correo_electronico;
    if (!window.confirm(`¿Eliminar "${text(name)}"? Esta acción no se puede deshacer.`)) return;

    accountError.hidden = true;
    accountStatus.textContent = "Eliminando cuenta…";
    try {
        await deleteAccount(kind, account);
        await loadAccounts();
    } catch (error) {
        accountStatus.textContent = "";
        accountError.textContent = error.message;
        accountError.hidden = false;
    }
}

async function loadAccounts() {
    accountStatus.hidden = false;
    accountStatus.textContent = "Cargando cuentas…";
    accountError.hidden = true;
    try {
        accountsData = await loadAccountsData();
        renderTabs();
        renderAccounts();
        accountStatus.hidden = true;
    } catch (error) {
        console.error("No se pudieron cargar las cuentas desde Supabase.", error);
        accountStatus.textContent = "";
        accountError.textContent = error.message;
        accountError.hidden = false;
    }
}

tabs.forEach(tab => tab.addEventListener("click", () => {
    activeKind = tab.dataset.accountKind;
    renderTabs();
    renderAccounts();
}));

accountSearch.addEventListener("input", renderAccounts);
document.getElementById("reloadAccounts").addEventListener("click", loadAccounts);
document.getElementById("addAccountButton").addEventListener("click", () =>
    openAccountDialog(activeKind)
);
document.getElementById("closeAccountDialog").addEventListener("click", closeAccountDialog);
document.getElementById("cancelAccountForm").addEventListener("click", closeAccountDialog);
accountDialog.addEventListener("click", event => {
    if (event.target === accountDialog) closeAccountDialog();
});

accountForm.addEventListener("submit", async event => {
    event.preventDefault();
    saveAccountButton.disabled = true;
    accountFormError.hidden = true;
    try {
        const clave = new FormData(accountForm).get("psw");
        const saved = await saveAccount(
            activeKind,
            editingAccount ? editingAccount[kindSettings[activeKind].id] : null,
            getFormValues(activeKind)
        );
        // Si falla la clave, al reintentar se edita y no se duplica
        editingAccount = saved;
        if (clave) {
            await request("rpc/guardar_clave", "POST", {
                p_tabla: activeKind === "office" ? "office365" : "kaspersky",
                p_id: saved[kindSettings[activeKind].id],
                p_clave: clave
            });
        }
        closeAccountDialog();
        await loadAccounts();
    } catch (error) {
        await showSaveError(error);
    } finally {
        saveAccountButton.disabled = false;
    }
});

renderTabs();
loadAccounts();