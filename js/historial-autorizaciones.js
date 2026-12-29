import { getAccessToken } from "../database/auth.js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_REST_URL } from "../database/supabase-config.js";

export async function cargarHistorial() {
    const cuerpo = document.getElementById("historialAutorizaciones");
    const agregarFila = valores => {
        const tr = document.createElement("tr");
        valores.forEach(valor => {
            const td = document.createElement("td");
            td.textContent = valor || "—";
            tr.appendChild(td);
        });
        cuerpo.appendChild(tr);
    };

    try {
        const consulta = "historial_autorizaciones?select=actividad,aprobada,autorizado_en,comentario" +
            "&order=autorizado_en.desc";
        const response = await fetch(SUPABASE_REST_URL + consulta, {
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${await getAccessToken()}`
            }
        });
        if (!response.ok) throw new Error(await response.text());
        const historial = await response.json();
        cuerpo.replaceChildren(); // evita filas repetidas

        historial.forEach(h => agregarFila([
            h.actividad,
            h.aprobada === true ? "Autorizada" : h.aprobada === false ? "Rechazada" : "Sin dato",
            new Date(h.autorizado_en).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }),
            h.comentario
        ]));
        if (!historial.length) agregarFila(["Todavía no hay registros"]);
    } catch (error) {
        agregarFila([`No se pudo cargar: ${error.message}`]);
    }
}

cargarHistorial();