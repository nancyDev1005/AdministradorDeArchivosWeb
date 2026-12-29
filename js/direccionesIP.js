import { getAccessToken } from '../database/auth.js';
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from '../database/supabase-config.js';

// 1. Consulta la tabla en Supabase
async function fetchIPAddresses() {
    const accessToken = await getAccessToken();
    if (!accessToken) {
        throw new Error('La sesión expiró. Inicia sesión nuevamente.');
    }

    const response = await fetch(
        `${SUPABASE_REST_URL}direccionesIP?select=id,ip,dispositivo`,
        {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    if (!response.ok) {
        throw new Error(`No se pudo consultar (HTTP ${response.status}): ${await response.text()}`);
    }

    return response.json();
}

// Guarda en Supabase: sin id crea (POST), con id edita (PATCH)
async function saveIPAddress(ip, dispositivo, id) {
    const accessToken = await getAccessToken();
    if (!accessToken) {
        throw new Error('La sesión expiró. Inicia sesión nuevamente.');
    }

    const response = await fetch(`${SUPABASE_REST_URL}direccionesIP${id === null ? '' : `?id=eq.${id}`}`, {
        method: id === null ? 'POST' : 'PATCH',
        headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
        },
        body: JSON.stringify({ ip, dispositivo })
    });

    if (!response.ok) {
        throw new Error(`No se pudo guardar (HTTP ${response.status}): ${await response.text()}`);
    }

    // Si RLS bloquea el cambio, Supabase responde sin filas
    if ((await response.json()).length === 0) {
        throw new Error('No se guardó. Revisa las políticas de Supabase.');
    }
}

// Elimina un registro
async function deleteIPAddress(id) {
    const accessToken = await getAccessToken();
    if (!accessToken) {
        throw new Error('La sesión expiró. Inicia sesión nuevamente.');
    }

    const response = await fetch(`${SUPABASE_REST_URL}direccionesIP?id=eq.${id}`, {
        method: 'DELETE',
        headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${accessToken}`,
            Prefer: 'return=representation'
        }
    });

    if (!response.ok) {
        throw new Error(`No se pudo eliminar (HTTP ${response.status}): ${await response.text()}`);
    }
    if ((await response.json()).length === 0) {
        throw new Error('No se eliminó. Revisa las políticas de Supabase.');
    }
}

// Revisa que sean 4 números del 0 al 255
function isValidIP(ip) {
    const parts = ip.split('.');
    return parts.length === 4 &&
        parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

// El segmento es el tercer número: 192.168.12.5 -> 12
function getSegment(ip) {
    return String(ip).split('.')[2];
}

// 2. Deja solo los registros que tienen IP y coinciden con la búsqueda
function filterIPAddresses(addresses, search = '', segment = '') {
    const text = search.trim().toLowerCase();

    return addresses.filter(({ ip, dispositivo }) =>
        ip && (!segment || getSegment(ip) === segment) && `${ip} ${dispositivo ?? ''}`.toLowerCase().includes(text)
    );
}

// 3. Ordena por número, para que .2 quede antes que .10
function sortIPAddresses(addresses) {
    return [...addresses].sort((a, b) =>
        String(a.ip).localeCompare(String(b.ip), 'es', { numeric: true })
    );
}

// Crea un botón con icono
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

// 4. Crea una fila de la tabla
function createAddressRow(address) {
    const { ip, dispositivo } = address;
    const row = document.createElement('tr');

    for (const value of [ip, dispositivo || 'Sin asignar']) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
    }

    const actions = document.createElement('td');
    actions.className = 'text-end text-nowrap';
    actions.append(
        createActionButton('bi-pencil', 'btn-outline-primary me-2', `Editar ${ip}`, () => openDialog(address)),
        createActionButton('bi-trash', 'btn-outline-danger', `Eliminar ${ip}`, () => removeAddress(address))
    );
    row.append(actions);

    return row;
}

const ipLists = document.getElementById('listasIP');
const ROWS_PER_LIST = 20;
const segmentSelect = document.getElementById('filtroSegmento');
const searchInput = document.getElementById('buscarIP');
const message = document.getElementById('mensaje');

let ipAddresses = [];

// Llena la lista con los segmentos que existen en la tabla
function updateSegments() {
    const selected = segmentSelect.value;
    const segments = [...new Set(ipAddresses.filter(a => a.ip).map(a => getSegment(a.ip)))]
        .sort((a, b) => a - b);

    segmentSelect.replaceChildren(
        new Option('Todos los segmentos', ''),
        ...segments.map(segment => new Option(`Segmento ${segment}`, segment))
    );
    segmentSelect.value = segments.includes(selected) ? selected : '';
}

function renderIPAddresses() {
    const filteredIPs = filterIPAddresses(ipAddresses, searchInput.value, segmentSelect.value);
    const sortedIPs = sortIPAddresses(filteredIPs);

    ipLists.replaceChildren();

    if (sortedIPs.length === 0) {
        ipLists.textContent = 'No hay direcciones IP para mostrar.';
        return;
    }

    // Una lista por cada 20 direcciones
    for (let start = 0; start < sortedIPs.length; start += ROWS_PER_LIST) {
        ipLists.append(createIPList(sortedIPs.slice(start, start + ROWS_PER_LIST)));
    }
}

// Crea una tabla compacta con su encabezado
function createIPList(addresses) {
    const column = document.createElement('div');
    column.className = 'col-12 col-md-6 col-lg-4';
    column.innerHTML = `
        <div class="table-responsive border rounded-3">
            <table class="table table-sm table-hover align-middle mb-0">
                <thead>
                    <tr>
                        <th>Dirección IP</th>
                        <th>Dispositivo</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>`;
    column.querySelector('tbody').append(...addresses.map(createAddressRow));
    return column;
}

async function loadIPAddresses() {
    try {
        ipAddresses = await fetchIPAddresses();
        updateSegments();
        renderIPAddresses();
    } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
    }
}

const dialog = document.getElementById('dialogoIP');
const form = document.getElementById('formIP');
const formError = document.getElementById('errorIP');
const saveButton = document.getElementById('btnGuardar');

function showFormError(text) {
    formError.textContent = text;
    formError.hidden = false;
}

let editingId = null; // null = registro nuevo

function openDialog(address = null) {
    form.reset();
    formError.hidden = true;
    editingId = address ? address.id : null;
    document.getElementById('tituloDialogo').textContent =
        address ? 'Editar dirección IP' : 'Añadir dirección IP';

    if (address) {
        document.getElementById('ip').value = address.ip;
        document.getElementById('dispositivo').value = address.dispositivo ?? '';
    }
    dialog.showModal();
}

async function removeAddress({ id, ip }) {
    if (!confirm(`¿Eliminar la dirección ${ip}?`)) return;

    message.hidden = true;
    try {
        await deleteIPAddress(id);
        await loadIPAddresses();
    } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
    }
}

document.getElementById('btnAgregarIP').addEventListener('click', () => openDialog());

document.getElementById('btnCancelar').addEventListener('click', () => dialog.close());

form.addEventListener('submit', async event => {
    event.preventDefault();
    formError.hidden = true;

    const ip = document.getElementById('ip').value.trim();
    const dispositivo = document.getElementById('dispositivo').value.trim();

    if (!isValidIP(ip)) {
        showFormError('Escribe una IP válida, por ejemplo 192.168.1.10.');
        return;
    }
    if (!dispositivo) {
        showFormError('Escribe el nombre del dispositivo.');
        return;
    }
    if (ipAddresses.some(address => address.id !== editingId && String(address.ip).trim() === ip)) {
        showFormError('Esa dirección IP ya está registrada.');
        return;
    }

    saveButton.disabled = true;
    try {
        await saveIPAddress(ip, dispositivo, editingId);
        dialog.close();
        await loadIPAddresses();
    } catch (error) {
        showFormError(error.message);
    } finally {
        saveButton.disabled = false;
    }
});

searchInput.addEventListener('input', renderIPAddresses);
segmentSelect.addEventListener('change', renderIPAddresses);
loadIPAddresses();