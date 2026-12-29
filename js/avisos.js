import { getAccessToken } from '../database/auth.js';
import {
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from '../database/supabase-config.js';

const container = document.getElementById('avisosInicio');
const TYPES = {
    internet: 'Internet',
    hosting: 'Hosting',
    membresia: 'Membresía',
    kaspersky: 'Kaspersky',
    office365: 'Office 365',
    dominio: 'Dominio'
};

// Días que faltan (negativo = ya venció)
function daysLeft(date) {
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((Date.parse(date) - today) / 86400000);
}

async function showAlerts() {
    const accessToken = await getAccessToken();
    if (!accessToken) return;

    const response = await fetch(
        `${SUPABASE_REST_URL}vencimientos?select=tipo,nombre,fecha_vencimiento&order=fecha_vencimiento.asc`,
        {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${accessToken}`
            }
        }
    );
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    for (const item of await response.json()) {
        const days = daysLeft(item.fecha_vencimiento);
        if (days > 7) continue; // solo 1 semana o menos

        let text = `Vence en ${days} día(s)`;
        if (days === 0) text = 'Vence hoy';
        if (days < 0) text = `Venció hace ${-days} día(s)`;

        const date = item.fecha_vencimiento.split('-').reverse().join('/');
        const link = document.createElement('a');
        link.href = 'vencimientos.html';
        link.className = 'list-group-item list-group-item-action ' +
            (days <= 0 ? 'list-group-item-danger' : 'list-group-item-warning');

        const title = document.createElement('strong');
        title.textContent = `${text}: ${item.nombre}`;

        const detail = document.createElement('div');
        detail.className = 'small';
        detail.textContent = `${TYPES[item.tipo]} · ${date}`;

        link.append(title, detail);
        container.append(link);
    }
}

showAlerts().catch(error => {
    console.error('No se pudieron cargar los avisos:', error);
    container.textContent = 'No se pudieron cargar los avisos de vencimiento.';
});