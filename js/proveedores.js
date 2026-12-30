import { iconButton, request, setupPage } from './tabla-crud.js';
import { claveCell } from './claves.js';

const $ = id => document.getElementById(id);
let proveedores = [];
let porEliminar = null;

// Solo se crean enlaces http o https
function enlace(url) {
    if (!url) return '—';
    const link = document.createElement('a');
    link.href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Abrir portal';
    link.title = url;
    return link;
}

const columnas = [
    ['Proveedor', p => p.nombre ?? '—'],
    ['Usuario', p => p.usuario ?? '—'],
    ['Contraseña', p => claveCell('proovedores', p.id)],
    ['ID respectivo', p => String(p.id_respectivo ?? '—')],
    ['Página', p => enlace(p.url)],
    ['Contacto', p => p.contacto ?? '—'],
    ['Detalles', p => p.detalles ?? '—']
];

function render() {
    const search = $('employeeSearch').value.trim().toLowerCase();
    const rows = proveedores.filter(p =>
        `${p.nombre} ${p.usuario} ${p.detalles} ${p.contacto}`.toLowerCase().includes(search)
    );
    if (rows.length === 0) {
        $('lista').textContent = 'No hay proveedores para mostrar.';
        return;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'table-responsive border rounded-3 bg-white';
    const table = document.createElement('table');
    table.className = 'table table-hover align-middle mb-0';

    const head = table.createTHead().insertRow();
    for (const titulo of [...columnas.map(([nombre]) => nombre), 'Acciones']) {
        const th = document.createElement('th');
        th.textContent = titulo;
        head.append(th);
    }

    const body = table.createTBody();
    for (const proveedor of rows) {
        const row = body.insertRow();
        for (const [, valor] of columnas) row.insertCell().append(valor(proveedor));
        const acciones = row.insertCell();
        acciones.className = 'text-nowrap';
        acciones.append(
            iconButton('bi-pencil', 'Editar', () => page.open(proveedor)),
            iconButton('bi-trash', 'Eliminar', () => {
                porEliminar = proveedor;
                $('deleteDialog').showModal();
            })
        );
    }
    wrapper.append(table);
    $('lista').replaceChildren(wrapper);
}

async function load() {
    // No se pide la columna psw: la contraseña solo se consulta con el ojo
    proveedores = await request('proovedores?select=id,nombre,usuario,id_respectivo,url,detalles,contacto&order=nombre.asc');
}

const page = setupPage({
    table: 'proovedores',
    claveOpcional: true,
    load,
    render,
    toForm: data => ({
        ...data,
        nombre: data.nombre.trim(),
        usuario: data.usuario.trim() || null,
        id_respectivo: data.id_respectivo.trim() || null,
        url: data.url.trim() || null,
        detalles: data.detalles.trim() || null,
        contacto: data.contacto.trim() || null
    })
});

$('btnConfirmarDelete').addEventListener('click', async () => {
    if (!porEliminar) return;
    $('btnConfirmarDelete').disabled = true;
    try {
        await request(`proovedores?id=eq.${porEliminar.id}`, 'DELETE');
        proveedores = proveedores.filter(p => p.id !== porEliminar.id);
        render();
    } catch (error) {
        $('mensaje').textContent = error.message;
        $('mensaje').hidden = false;
    } finally {
        porEliminar = null;
        $('deleteDialog').close();
        $('btnConfirmarDelete').disabled = false;
    }
});

$('employeeSearch').addEventListener('input', render);
