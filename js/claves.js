import { iconButton, request } from './tabla-crud.js';

export function claveCell(tabla, id) {
    const cell = document.createElement('span');
    const text = document.createElement('span');
    text.textContent = '••••••••';
    text.className = 'me-2';
    let timer;
    const ocultar = () => {
        clearTimeout(timer);
        text.textContent = '••••••••';
    };

    cell.append(text, iconButton('bi-eye', 'Mostrar u ocultar', async button => {
        if (text.textContent !== '••••••••') return ocultar();
        button.disabled = true;
        try {
            text.textContent = await request('rpc/ver_clave', 'POST', { p_tabla: tabla, p_id: id });
            timer = setTimeout(ocultar, 10000);
        } catch (error) {
            alert(error.message);
        } finally {
            button.disabled = false;
        }
    }));
    return cell;
}