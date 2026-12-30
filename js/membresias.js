import { iconButton, renderTable, request, setupPage } from './tabla-crud.js';

const $ = id => document.getElementById(id);
let memberships = [];

// La contraseña se muestra oculta hasta presionar el ojo
function passwordCell({ psw }) {
    const cell = document.createElement('span');
    const text = document.createElement('span');
    text.textContent = '••••••••';
    text.className = 'me-2';
    cell.append(text, iconButton('bi-eye', 'Mostrar u ocultar', () => {
        text.textContent = text.textContent === '••••••••' ? psw : '••••••••';
    }));
    return cell;
}

function render() {
    const search = $('employeeSearch').value.trim().toLowerCase();
    const rows = memberships.filter(m => `${m.proovedor} ${m.usuario}`.toLowerCase().includes(search));
    renderTable($('lista'), [
        ['Proveedor', m => m.proovedor ?? '—'],
        ['Usuario', m => m.usuario ?? '—'],
        ['Contraseña', passwordCell]
    ], rows, 'estado_membresia', item => {
        fillStates($('estado_membresia'), item.estado_membresia);
        page.open(item);
    }, page.toggle, states);
}


const STATES = ['Activa', 'Pausada', 'Vencida', 'Cancelada'];

// La papelera pone "Cancelada" y el botón de reactivar pone "Activa"
const states = {
    isActive: value => value !== 'Cancelada',
    on: 'Activa',
    off: 'Cancelada',
    control: createStatusSelect
};

// Llena un select; conserva el valor guardado aunque no esté en la lista
function fillStates(select, current) {
    const values = current && !STATES.includes(current) ? [...STATES, current] : STATES;
    select.replaceChildren(new Option('Selecciona un estado', ''), ...values.map(v => new Option(v)));
    select.value = current ?? '';
}

// Selector de la tabla, con el mismo diseño que en Equipos
function createStatusSelect(item) {
    const control = document.createElement('div');
    control.className = 'equipment-status-control';

    const select = document.createElement('select');
    select.className = 'equipment-status-select';
    select.setAttribute('aria-label', `Cambiar estado de ${item.proovedor}`);

    fillStates(select, item.estado_membresia);
    updateStatusColor(control, item.estado_membresia);

    select.addEventListener('change', () => {
        updateStatusColor(control, select.value);
        saveStatus(item, select);
    });

    control.append(select);
    return control;
}

function updateStatusColor(control, value) {
    control.dataset.status = value || '';

    const colors = {
        Activa: '#198754',
        Pausada: '#ffc107',
        Vencida: '#dc3545',
        Cancelada: '#6c757d'
    };

    control.style.setProperty('--status-color', colors[value] || '#6c757d');
}

// Guarda en Supabase al elegir otro estado; si falla, regresa el anterior
async function saveStatus(item, select) {
    select.disabled = true;
    $('mensaje').hidden = true;
    try {
        await request(`membresias?id=eq.${item.id}`, 'PATCH', { estado_membresia: select.value || null });
        item.estado_membresia = select.value || null;
        render();
    } catch (error) {
        select.value = item.estado_membresia ?? '';
        select.disabled = false;
        $('mensaje').textContent = `No se pudo guardar el estado: ${error.message}`;
        $('mensaje').hidden = false;
    }
}

const page = setupPage({
    table: 'membresias',
    stateField: 'estado_membresia',
    states,
    load: async () => {
        memberships = await request('membresias?select=*&order=proovedor.asc');
    },
    render,
    toForm: data => ({ ...data, proovedor: data.proovedor.trim(), usuario: data.usuario.trim(), estado_membresia: data.estado_membresia })
});
$('employeeSearch').addEventListener('input', render);
fillStates($('estado_membresia'));
// Al añadir, quita cualquier estado extra que haya quedado de una edición
$('addEmployeeButton').addEventListener('click', () => fillStates($('estado_membresia')));