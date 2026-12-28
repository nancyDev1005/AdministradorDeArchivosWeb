import { getAccessToken } from "../database/auth.js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_REST_URL } from "../database/supabase-config.js";

const lista = document.getElementById("listaAutorizadas");
const total = document.getElementById("totalAutorizadas");

async function cargarResueltas() {
    try {
        const consulta = "actividades?select=actividad,status,autorizado_en,comentario_autorizacion,oculta_historial" +
            "&status=in.(Autorizado,Rechazado)&order=autorizado_en.desc.nullslast";
        const response = await fetch(SUPABASE_REST_URL + consulta, {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${await getAccessToken()}`
            }
        });
        if (!response.ok) throw new Error(await response.text());
        const resueltas = (await response.json()).filter(a => a.oculta_historial !== true);

        total.textContent = `${resueltas.length} resuelta(s)`;
        lista.replaceChildren(...resueltas.map(a => {
            const autorizada = a.status === "Autorizado";
            const item = document.createElement("a");
            item.href = "actividades.html";
            item.className = "list-group-item list-group-item-action " +
                (autorizada ? "list-group-item-success" : "list-group-item-danger");

            const titulo = document.createElement("strong");
            titulo.textContent = `Actividad ${autorizada ? "autorizada" : "rechazada"}: ${a.actividad}`;

            const detalle = document.createElement("div");
            detalle.className = "small";
            const fecha = a.autorizado_en
                ? new Date(a.autorizado_en).toLocaleString("es-MX", { dateStyle: "full", timeStyle: "short" })
                : "Sin fecha registrada";
            detalle.textContent = a.comentario_autorizacion
                ? `${fecha} · ${a.comentario_autorizacion}`
                : fecha;

            item.append(titulo, detalle);
            return item;
        }));
        if (!resueltas.length) lista.textContent = "No hay actividades autorizadas ni rechazadas.";
    } catch (error) {
        lista.textContent = `No se pudieron cargar: ${error.message}`;
    }
}

cargarResueltas();