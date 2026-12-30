import { getAccessToken } from '../database/auth.js';
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from '../database/supabase-config.js';

const groups = document.getElementById('grupos');
const searchInput = document.getElementById('buscar');

const TYPES = {
    internet: 'Internet',
    hosting: 'Hosting',
    kaspersky: 'Kaspersky',
    office365: 'Office 365',
    dominio: 'Dominios',
    membresia: 'Membresías'
};

let items = [];

const alerts = document.getElementById('avisos');
const message = document.getElementById('mensaje');

// Consulta la vista de la fecha más próxima a la más lejana.
async function fetchExpirations() {
    const accessToken = await getAccessToken();

    if (!accessToken) {
        throw new Error('La sesión expiró. Inicia sesión nuevamente.');
    }

    const response = await fetch(
        `${SUPABASE_REST_URL}vencimientos?select=*&order=fecha_vencimiento.asc`,
        {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    if (!response.ok) {
        throw new Error(
            `No se pudo consultar (HTTP ${response.status}): ${await response.text()}`
        );
    }

    return response.json();
}

// Días que faltan (negativo = ya venció).
function daysLeft(date) {
    if (!date) return null;

    const now = new Date();
    const today = Date.UTC(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
    );

    return Math.round((Date.parse(date) - today) / 86400000);
}

// Color y texto según los días restantes.
function getStatus(days) {
    if (days === null) {
        return { color: 'secondary', text: 'Sin vencimiento' };
    }

    if (days < 0) {
        return {
            color: 'danger',
            text: `Venció hace ${-days} día(s)`
        };
    }

    if (days === 0) {
        return { color: 'danger', text: 'Vence hoy' };
    }

    if (days <= 7) {
        return {
            color: 'warning',
            text: `Vence en ${days} día(s)`
        };
    }

    if (days <= 30) {
        return {
            color: 'info',
            text: `Vence en ${days} día(s)`
        };
    }

    return { color: 'success', text: 'Vigente' };
}

// Estado propio de las membresías.
function membershipStatus(item) {
    const value = item.estado ?? 'Sin estado';

    const colors = {
        Activa: 'success',
        Pausada: 'warning',
        Vencida: 'danger',
        Cancelada: 'secondary'
    };

    return {
        color: colors[value] || 'secondary',
        text: value
    };
}

// Años y meses desde la activación.
function activeTime(start) {
    if (!start) return '—';

    const [year, month, day] = start.split('-').map(Number);
    const now = new Date();

    let months =
        (now.getFullYear() - year) * 12 +
        (now.getMonth() + 1 - month);

    if (now.getDate() < day) {
        months -= 1;
    }

    if (months < 0) return 'Aún no inicia';
    if (months === 0) return 'Menos de 1 mes';

    const years = Math.floor(months / 12);
    const rest = months % 12;

    const parts = [];

    if (years) {
        parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
    }

    if (rest) {
        parts.push(`${rest} ${rest === 1 ? 'mes' : 'meses'}`);
    }

    return parts.join(', ');
}

function formatDate(date) {
    if (!date) return '—';
    return date.split('-').reverse().join('/');
}

// Avisos de lo que vence en 30 días o menos.
function renderAlerts() {
    alerts.replaceChildren();

    for (const item of items) {
        const days = daysLeft(item.fecha_vencimiento);

        if (days === null || days > 30) continue;

        const status = getStatus(days);

        const alert = document.createElement('div');
        alert.className = `alert alert-${status.color} py-2`;

        alert.textContent =
            `${status.text}: ${item.nombre} (${TYPES[item.tipo]}), ` +
            `${formatDate(item.fecha_vencimiento)}`;

        alerts.append(alert);
    }
}

// Tablas propias de cada cuenta: su llave y columna de vencimiento.
const SOURCES = {
    kaspersky: {
        table: 'kaspersky',
        key: 'id_kas',
        date: 'vencimiento_kas'
    },

    office365: {
        table: 'office365',
        key: 'id_cuenta',
        date: 'vencimiento'
    },

    dominio: {
        table: 'dominios',
        key: 'id_dominio',
        date: 'vencimiento_dominio'
    },

    membresia: {
        table: 'membresias',
        key: 'id',
        date: 'fecha_vencimiento_membresia'
    }
};

function createActionButton(icon, style, label, onClick) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = `btn btn-sm ${style}`;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<i class="bi ${icon}"></i>`;

    button.addEventListener('click', onClick);

    return button;
}

// Una tabla por cada tipo.
function renderGroups() {
    const text = searchInput.value.trim().toLowerCase();

    const found = items.filter(item =>
        `${item.nombre} ${TYPES[item.tipo]}`
            .toLowerCase()
            .includes(text)
    );

    groups.replaceChildren();

    for (const [type, title] of Object.entries(TYPES)) {
        const group = found.filter(item => item.tipo === type);

        if (group.length === 0) continue;

        const section = document.createElement('section');
        section.className = 'mb-4';

        section.innerHTML = `
            <h5 class="fw-semibold">${title}</h5>

            <div class="table-responsive border rounded-3 bg-white">
                <table
                    class="table table-sm table-hover align-middle mb-0"
                    style="table-layout: fixed; min-width: 600px;"
                >
                    <colgroup>
                        <col style="width: 34%">
                        <col style="width: 16%">
                        <col style="width: 21%">
                        <col style="width: 16%">
                        <col style="width: 13%">
                    </colgroup>

                    <thead>
                        <tr>
                            <th>Nombre</th>
                            <th>Vence</th>
                            <th>Estado</th>
                            <th>Tiempo activo</th>
                            <th class="text-end">Acciones</th>
                        </tr>
                    </thead>

                    <tbody></tbody>
                </table>
            </div>
        `;

        const body = section.querySelector('tbody');

        for (const item of group) {
            const row = body.insertRow();

            const name = row.insertCell();
            name.className = 'text-break';
            name.textContent = item.nombre ?? '—';

            row.insertCell().textContent =
                formatDate(item.fecha_vencimiento);

            // Las membresías muestran su estado guardado en la BD.
            // Los demás servicios conservan el estado calculado.
            const status = item.tipo === 'membresia'
                ? membershipStatus(item)
                : getStatus(daysLeft(item.fecha_vencimiento));

            const badge = document.createElement('span');
            badge.className = `badge text-bg-${status.color}`;
            badge.textContent = status.text;

            row.insertCell().append(badge);

            row.insertCell().textContent =
                activeTime(item.fecha_activacion);

            const actions = row.insertCell();
            actions.className = 'text-end text-nowrap';

            actions.append(
                createActionButton(
                    'bi-pencil',
                    'btn-outline-primary me-1',
                    `Editar ${item.nombre}`,
                    () => openDialog(item)
                ),

                createActionButton(
                    'bi-trash',
                    'btn-outline-danger',
                    `Eliminar ${item.nombre}`,
                    () => removeItem(item)
                )
            );
        }

        groups.append(section);
    }

    if (found.length === 0) {
        groups.textContent = 'No hay vencimientos para mostrar.';
    }
}

async function loadExpirations() {
    try {
        message.hidden = true;

        items = await fetchExpirations();

        const activeDomainIds = await loadActiveDomainIds();

        items = items.filter(item =>
            item.tipo !== 'dominio' ||
            activeDomainIds.has(String(item.id))
        );

        renderAlerts();
        renderGroups();

    } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
    }

    
}

// Crear (POST), editar (PATCH) o borrar (DELETE).
async function sendRequest(path, method, data) {
    const accessToken = await getAccessToken();

    if (!accessToken) {
        throw new Error('La sesión expiró. Inicia sesión nuevamente.');
    }

    const response = await fetch(`${SUPABASE_REST_URL}${path}`, {
        method,

        headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
        },

        body: data ? JSON.stringify(data) : undefined
    });

    if (!response.ok) {
        throw new Error(
            `No se pudo completar (HTTP ${response.status}): ${await response.text()}`
        );
    }

    const rows = await response.json();

    if (rows.length === 0) {
        throw new Error(
            'No se hizo el cambio. Revisa las políticas de Supabase.'
        );
    }
}

async function loadActiveDomainIds() {
    const accessToken = await getAccessToken();

    if (!accessToken) {
        throw new Error('La sesión expiró. Inicia sesión nuevamente.');
    }

    const response = await fetch(
        `${SUPABASE_REST_URL}dominios?select=id_dominio&activo=eq.true`,
        {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    if (!response.ok) {
        throw new Error(
            `No se pudieron consultar los dominios: ${await response.text()}`
        );
    }

    const domains = await response.json();

    return new Set(domains.map(domain => String(domain.id_dominio)));
}

// Dirección del registro según de qué tabla viene.
function recordPath(item) {
    const source = SOURCES[item.tipo];

    return source
        ? `${source.table}?${source.key}=eq.${item.id}&select=${source.key}`
        : `servicios?id=eq.${item.id}`;
}

// Quitar de vencimientos sin eliminar la cuenta, dominio o membresía.
const deleteDialog = document.getElementById('deleteDialog');
const deleteMessage = document.getElementById('deleteMessage');
const btnCancelarDelete = document.getElementById('btnCancelarDelete');
const btnConfirmarDelete = document.getElementById('btnConfirmarDelete');

let pendingDeleteItem = null;

function removeItem(item) {
    const source = SOURCES[item.tipo];

    deleteMessage.textContent = source
        ? `¿Quitar "${item.nombre}" de Vencimientos? Se borrará su fecha de vencimiento, no la cuenta o dominio.`
        : `¿Eliminar el servicio "${item.nombre}"?`;

    pendingDeleteItem = item;
    deleteDialog.showModal();
}

btnCancelarDelete.addEventListener('click', () => {
    pendingDeleteItem = null;
    deleteDialog.close();
});

btnConfirmarDelete.addEventListener('click', async () => {
    if (!pendingDeleteItem) return;

    const item = pendingDeleteItem;
    const source = SOURCES[item.tipo];

    btnConfirmarDelete.disabled = true;
    message.hidden = true;

    try {
        if (item.tipo === 'dominio') {
            // Desactivar el dominio sin eliminarlo de Supabase.
            await sendRequest(recordPath(item), 'PATCH', {
                activo: false
            });

        } else if (source) {
            // Para Kaspersky, Office 365 y membresías,
            // solamente quitar la fecha de vencimiento.
            await sendRequest(recordPath(item), 'PATCH', {
                [source.date]: null
            });

        } else {
            // Los demás servicios se eliminan normalmente.
            await sendRequest(recordPath(item), 'DELETE');
        }

        deleteDialog.close();
        pendingDeleteItem = null;

        await loadExpirations();

    } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
    } finally {
        btnConfirmarDelete.disabled = false;
    }
});

const dialog = document.getElementById('dialogo');
const form = document.getElementById('formServicio');
const formError = document.getElementById('errorServicio');
const saveButton = document.getElementById('btnGuardar');

let editingItem = null;

// Abre el diálogo para agregar o editar.
function openDialog(item = null) {
    editingItem = item;

    form.reset();
    formError.hidden = true;

    form.querySelector('h5').textContent =
        item ? `Editar ${item.nombre}` : 'Añadir servicio';

    // En cuentas, dominios y membresías solamente se modifica el vencimiento.
    const onlyDate = Boolean(item && SOURCES[item.tipo]);

    for (const name of [
        'tipo',
        'nombre',
        'periodicidad',
        'fecha_activacion'
    ]) {
        const field = form.elements[name];

        field.disabled = onlyDate;
        field.hidden = onlyDate;
        field.labels[0].hidden = onlyDate;
    }

    form.elements.fecha_activacion.required = !item;

    if (item) {
        for (const name of [
            'tipo',
            'nombre',
            'periodicidad',
            'fecha_activacion',
            'fecha_vencimiento'
        ]) {
            if (item[name]) {
                form.elements[name].value = item[name];
            }
        }
    }

    dialog.showModal();
}

document.getElementById('btnAgregar').addEventListener('click', () => {
    openDialog();
});

document.getElementById('btnCancelar').addEventListener('click', () => {
    dialog.close();
});

form.addEventListener('submit', async event => {
    event.preventDefault();

    formError.hidden = true;

    // Los campos deshabilitados no se incluyen.
    const data = Object.fromEntries(new FormData(form));

    const source = editingItem && SOURCES[editingItem.tipo];

    if (!source) {
        data.nombre = data.nombre.trim();
        data.fecha_activacion = data.fecha_activacion || null;

        if (
            !data.nombre ||
            (
                data.fecha_activacion &&
                data.fecha_vencimiento < data.fecha_activacion
            )
        ) {
            formError.textContent =
                'Escribe el nombre y revisa que el vencimiento no sea antes de la activación.';

            formError.hidden = false;
            return;
        }
    }

    saveButton.disabled = true;

    try {
        if (!editingItem) {
            await sendRequest('servicios', 'POST', data);
        } else {
            const changes = source
                ? { [source.date]: data.fecha_vencimiento }
                : data;

            await sendRequest(
                recordPath(editingItem),
                'PATCH',
                changes
            );
        }

        dialog.close();
        await loadExpirations();

    } catch (error) {
        formError.textContent = error.message;
        formError.hidden = false;

    } finally {
        saveButton.disabled = false;
    }
});

searchInput.addEventListener('input', renderGroups);

loadExpirations();