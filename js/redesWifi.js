import { iconButton, renderTable, request, setupPage } from './tabla-crud.js';

const $ = id => document.getElementById(id);
let networks = [];
let companies = [];

const companyName = id => companies.find(c => c.id_empresa === id)?.nombre_empresa ?? '—';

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
    const company = $('companyFilter').value;
    const rows = networks.filter(n =>
        (!company || String(n.empresa) === company) &&
        String(n.nombre).toLowerCase().includes(search)
    );
    renderTable($('lista'), [
        ['Red', n => n.nombre],
        ['Tipo de red', n =>
            n.tipo_red === 'interna' ? 'Interna' :
            n.tipo_red === 'externa' ? 'Externa' : '—'
        ],
        ['Contraseña', passwordCell],
        ['Empresa', n => companyName(n.empresa)]
    ], rows, 'activa', page.open, page.toggle);
}

async function load() {
    [networks, companies] = await Promise.all([
        request('redesWifi?select=*&order=nombre.asc'),
        request('empresas?select=id_empresa,nombre_empresa&order=nombre_empresa.asc')
    ]);
    for (const [id, first] of [['companyFilter', 'Todas las empresas'], ['empresa', 'Selecciona una empresa']]) {
        const selected = $(id).value;
        $(id).replaceChildren(new Option(first, ''),
            ...companies.map(c => new Option(c.nombre_empresa, c.id_empresa)));
        $(id).value = selected;
    }
}

// Un registro nuevo usa el mismo formato de estado que los que ya existen
function newState() {
    const value = networks[0]?.activa;
    if (typeof value !== 'string') return true;
    const pairs = { no: 'yes', inactiva: 'activa', inactivo: 'activo' };
    const word = pairs[value.toLowerCase()] ?? value.toLowerCase();
    return value[0] === value[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
}

const page = setupPage({
    table: 'redesWifi',
    stateField: 'activa',
    newState,
    load,
    render,
    toForm: data => ({...data, nombre: data.nombre.trim(), tipo_red: data.tipo_red, empresa: Number(data.empresa)
})
});
$('employeeSearch').addEventListener('input', render);
$('companyFilter').addEventListener('change', render);
