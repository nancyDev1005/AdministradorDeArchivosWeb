import { getAccessToken } from '../database/auth.js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_REST_URL } from '../database/supabase-config.js';

// Consulta, guarda o borra en Supabase
export async function request(path, method = 'GET', data) {
    const token = await getAccessToken();
    if (!token) throw new Error('La sesión expiró. Inicia sesión nuevamente.');

    const response = await fetch(`${SUPABASE_REST_URL}${path}`, {
        method,
        headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
        },
        body: data ? JSON.stringify(data) : undefined
    });
    if (!response.ok) {
        throw new Error(`Error HTTP ${response.status}: ${await response.text()}`);
    }
    const rows = await response.json();
    // Si las políticas bloquean el cambio, no regresa ninguna fila
    if (method !== 'GET' && rows.length === 0) {
        throw new Error('No se hizo el cambio. Revisa las políticas de Supabase.');
    }
    return rows;
}

// Sirve si el estado es boolean (true/false) o texto (yes/no, activa/inactiva)
export function isActive(value) {
    return value === true || ['yes', 'si', 'sí', 'true', 'activa', 'activo'].includes(String(value).toLowerCase());
}

function toggled(value) {
    if (typeof value === 'boolean') return !value;
    const pairs = { yes: 'no', si: 'no', 'sí': 'no', activa: 'inactiva', activo: 'inactivo' };
    const text = String(value).toLowerCase();
    const result = pairs[text] ?? Object.keys(pairs).find(key => pairs[key] === text) ?? 'yes';
    // Respeta la mayúscula inicial: Activa -> Inactiva
    return value && value[0] === value[0].toUpperCase() ? result[0].toUpperCase() + result.slice(1) : result;
}

// Crea la tabla; cada columna es [título, función que da el texto o un elemento]
// states dice cómo leer el estado cuando no es solo activo/inactivo
export function renderTable(container, columns, rows, stateField, onEdit, onToggle, states) {
    if (rows.length === 0) {
        container.textContent = 'No hay registros para mostrar.';
        return;
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'table-responsive border rounded-3 bg-white';
    const table = document.createElement('table');
    table.className = 'table table-hover align-middle mb-0';
    const head = table.createTHead().insertRow();
    for (const title of [...columns.map(([name]) => name), 'Estado', 'Acciones']) {
        const th = document.createElement('th');
        th.textContent = title;
        head.append(th);
    }
    const body = table.createTBody();
    for (const item of rows) {
        const row = body.insertRow();
        for (const [, value] of columns) row.insertCell().append(value(item));
        const active = states ? states.isActive(item[stateField]) : isActive(item[stateField]);
        const badge = document.createElement('span');
        badge.className = `badge text-bg-${active ? 'success' : 'secondary'}`;
        badge.textContent = states ? (item[stateField] ?? 'Sin estado') : (active ? 'Activa' : 'Inactiva');
        // Si la página trae su propio control de estado, se usa en lugar de la etiqueta
        row.insertCell().append(states?.control ? states.control(item) : badge);
        const actions = row.insertCell();
        actions.className = 'text-nowrap';
        actions.append(
            iconButton('bi-pencil', 'Editar', () => onEdit(item)),
            active
                ? iconButton('bi-trash', 'Eliminar (desactivar)', () => onToggle(item))
                : iconButton('bi-arrow-counterclockwise', 'Reactivar', () => onToggle(item))
        );
    }
    wrapper.append(table);
    container.replaceChildren(wrapper);
}

export function iconButton(icon, label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-sm btn-outline-primary me-1';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<i class="bi ${icon}"></i>`;
    button.addEventListener('click', () => onClick(button));
    return button;
}

// Conecta el diálogo, el botón Añadir, Actualizar, Editar y Eliminar
export function setupPage({ table, stateField, newState, states, load, toForm, render, claveOpcional }) {
    const $ = id => document.getElementById(id);
    const dialog = $('dialogo');
    const form = $('formulario');
    let editingId = null;
    const deleteDialog = $('deleteDialog');
    const btnCancelarDelete = $('btnCancelarDelete');
    const btnConfirmarDelete = $('btnConfirmarDelete');

    let pendingDeleteItem = null;

    const showError = (id, error) => {
        $(id).textContent = error.message;
        $(id).hidden = false;
    };
    const reload = async () => {
        $('mensaje').hidden = true;
        try {
            await load();
            render();
        } catch (error) {
            showError('mensaje', error);
        }
    };
    const open = item => {
        editingId = item?.id ?? null;
        form.reset();
        $('errorFormulario').hidden = true;
        for (const [name, value] of Object.entries(item ?? {})) {
            if (form.elements[name]) form.elements[name].value = value ?? '';
        }
        dialog.showModal();
    };

    // Ejecuta el cambio de estado en Supabase
    const executeToggle = async item => {
        const active = states ? states.isActive(item[stateField]) : isActive(item[stateField]);

        try {
            btnConfirmarDelete.disabled = true;

            await request(`${table}?id=eq.${item.id}`, 'PATCH', {
                [stateField]: states ? (active ? states.off : states.on) : toggled(item[stateField])
            });

            deleteDialog.close();
            await reload();

        } catch (error) {
            showError('mensaje', error);
        } finally {
            btnConfirmarDelete.disabled = false;
            pendingDeleteItem = null;
        }
    };

    // Abre el diálogo de confirmación
    const toggle = async item => {
        const active = states ? states.isActive(item[stateField]) : isActive(item[stateField]);

        // Reactivar no necesita confirmación
        if (!active) {
            await executeToggle(item);
            return;
        }

        pendingDeleteItem = item;
        deleteDialog.showModal();
    };

    // Confirmar eliminación
    btnConfirmarDelete.addEventListener('click', () => {
        if (pendingDeleteItem) {
            executeToggle(pendingDeleteItem);
        }
    });

    // Cancelar eliminación
    btnCancelarDelete.addEventListener('click', () => {
        pendingDeleteItem = null;
        deleteDialog.close();
    });

    $('addEmployeeButton').addEventListener('click', () => open());
    $('reloadEmployees').addEventListener('click', reload);
    $('btnCancelar').addEventListener('click', () => dialog.close());
    form.addEventListener('submit', async event => {
        event.preventDefault();
        $('btnGuardar').disabled = true;
        try {
            const data = toForm(Object.fromEntries(new FormData(form)));
            const clave = data.psw;
            delete data.psw; // ya no se guarda en texto plano
            if (editingId === null && form.elements.psw && !clave && !claveOpcional) {
                throw new Error('Escribe la contraseña.');
            }
            const path = editingId === null ? table : `${table}?id=eq.${editingId}`;
            if (editingId === null && newState) data[stateField] = newState();
            const rows = await request(path, editingId === null ? 'POST' : 'PATCH', data);
            editingId = rows[0].id; // si falla la clave, al reintentar no duplica
            if (clave) {
                await request('rpc/guardar_clave', 'POST', { p_tabla: table, p_id: editingId, p_clave: clave });
            }
            dialog.close();
            await reload();
        } catch (error) {
            showError('errorFormulario', error);
        } finally {
            $('btnGuardar').disabled = false;
        }
    });

    reload();
    return { open, toggle };
}