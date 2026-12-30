
import { getAccessToken } from "../database/auth.js";
import { showPrompt } from "./dialogs.js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_REST_URL } from "../database/supabase-config.js";
import { cargarHistorial } from "./historial-autorizaciones.js";

async function api(path, body) {
    const response = await fetch(SUPABASE_REST_URL + path, {
        method: body ? "POST" : "GET",
        headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${await getAccessToken()}`,
            "Content-Type": "application/json"
        },
        body: body ? JSON.stringify(body) : undefined
    });

    const text = await response.text();

    if (!response.ok) throw new Error(text || `HTTP ${response.status}`);

    return text ? JSON.parse(text) : null;
}

function mostrarError(error) {
    const mensaje = document.getElementById("mensaje");
    mensaje.textContent = error.message;
    mensaje.hidden = false;
}

function fila(valores) {
    const tr = document.createElement("tr");

    valores.forEach(valor => {
        const td = document.createElement("td");
        td.textContent = valor ?? "—";
        tr.appendChild(td);
    });

    return tr;
}

function celdaPassword(password) {
    const td = document.createElement("td");

    const texto = document.createElement("span");
    texto.textContent = "••••••••";
    texto.className = "me-2";

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn btn-sm btn-outline-primary";
    boton.innerHTML = '<i class="bi bi-eye"></i>';
    boton.title = "Mostrar u ocultar contraseña";

    let visible = false;

    boton.addEventListener("click", () => {
        visible = !visible;

        texto.textContent = visible
            ? (password ?? "")
            : "••••••••";

        boton.innerHTML = visible
            ? '<i class="bi bi-eye-slash"></i>'
            : '<i class="bi bi-eye"></i>';
    });

    td.append(texto, boton);

    return td;
}

function filaCredenciales(valores, password) {
    const tr = document.createElement("tr");

    valores.forEach(valor => {
        const td = document.createElement("td");
        td.textContent = valor ?? "—";
        tr.appendChild(td);
    });

    tr.appendChild(celdaPassword(password));

    return tr;
}

function mostrarMembresias(membresias) {
    const tbody = document.getElementById("listaMembresias");

    const filas = membresias.map(m =>
        filaCredenciales(
            [m.proovedor, m.usuario],
            m.psw
        )
    );

    if (!filas.length) {
        filas.push(fila(["No hay membresías registradas", "", ""]));
    }

    tbody.replaceChildren(...filas);
}

function mostrarRedesWifi(redes, empresas) {
    const tbody = document.getElementById("listaRedesWifi");

    const nombresEmpresas = new Map(
        empresas.map(e => [
            String(e.id_empresa),
            e.nombre_empresa
        ])
    );

    const tipoRed = tipo => {
        if (tipo === "interna") return "Interna";
        if (tipo === "externa") return "Externa";
        return "—";
    };

    const filas = redes.map(r =>
        filaCredenciales(
            [
                r.nombre,
                tipoRed(r.tipo_red),
                nombresEmpresas.get(String(r.empresa)) ?? "—"
            ],
            r.psw
        )
    );

    if (!filas.length) {
        filas.push(fila(["No hay redes WiFi registradas", "", "", ""]));
    }

    tbody.replaceChildren(...filas);
}

// Acepta mayúsculas, espacios de más y "autorizacion" sin acento
function esPendiente(status) {
    const texto = String(status ?? "").toLowerCase();

    return texto.includes("espera") && texto.includes("autoriz");
}

document.querySelectorAll("[data-vista]").forEach(boton => {
    boton.addEventListener("click", () => {
        document.querySelectorAll("[data-vista]").forEach(b =>
            b.classList.toggle("active", b === boton)
        );

        document.querySelectorAll(".vista").forEach(v => {
            v.hidden = v.id !== boton.dataset.vista &&
                v.id !== "historialAutorizacionesVista";
        });

        // El historial solamente aparece en Por autorizar
        document.getElementById("historialAutorizacionesVista").hidden =
            boton.dataset.vista !== "vistaPendientes";
    });
});

document.getElementById("actualizar").addEventListener("click", () =>
    cargar().catch(mostrarError)
);

const filtroEstado = document.getElementById("filtroEstado");
const filtroEstadoActividad = document.getElementById("filtroEstadoActividad");
const filtroDia = document.getElementById("filtroDia");
const filtroFecha = document.getElementById("filtroFecha");

let listaTickets = [];
let listaActividades = [];

// Fecha local en formato AAAA-MM-DD
function claveDia(fecha) {
    return new Date(fecha).toLocaleDateString("en-CA");
}

function fechaHora(valor) {
    return valor
        ? new Date(valor).toLocaleString("es-MX", {
            dateStyle: "short",
            timeStyle: "short"
        })
        : null;
}

function mostrarTickets() {
    let dia = "";

    if (filtroDia.value === "custom") {
        dia = filtroFecha.value;
    } else if (filtroDia.value !== "") {
        const fecha = new Date();
        fecha.setDate(fecha.getDate() - Number(filtroDia.value));
        dia = claveDia(fecha);
    }

    const visibles = listaTickets.filter(t =>
        (!filtroEstado.value || t.estado === filtroEstado.value) &&
        (!dia || claveDia(t.creado_en) === dia)
    );

    const filas = visibles.map(t => {
        const estado = t.estado === "cerrado" && t.cerrado_por_nombre
            ? `${t.estado} - ${t.cerrado_por_nombre}`
            : t.estado;

        return fila([
            t.nombreEmpleado,
            t.nombreEmpresa,
            t.tema_ayuda,
            t.detalle,
            estado,
            fechaHora(t.creado_en),
            fechaHora(t.cerrado_en)
        ]);
    });

    if (!filas.length) {
        filas.push(fila([
            "No hay tickets con esos filtros",
            "", "", "", "", "", ""
        ]));
    }

    document.getElementById("tickets").replaceChildren(...filas);
}

function mostrarActividades() {
    const normalizar = valor => String(valor ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ");

    const estado = normalizar(filtroEstadoActividad.value);

    const visibles = listaActividades.filter(a =>
        !estado || normalizar(a.status) === estado
    );

    const filas = visibles.map(a => {
        const fecha = a.autorizado_en
            ? ` · ${new Date(a.autorizado_en).toLocaleString("es-MX", {
                dateStyle: "short",
                timeStyle: "short"
            })}`
            : "";

        return fila([
            a.nombreEmpresa,
            a.actividad,
            a.nombreEmpleado,
            a.nota_actividad,
            `${a.status}${fecha}`
        ]);
    });

    if (!filas.length) {
        filas.push(fila([
            "No hay actividades con ese estado",
            "", "", "", ""
        ]));
    }

    document.getElementById("actividades").replaceChildren(...filas);
}

filtroEstado.addEventListener("change", mostrarTickets);
filtroFecha.addEventListener("change", mostrarTickets);

filtroDia.addEventListener("change", () => {
    filtroFecha.hidden = filtroDia.value !== "custom";
    mostrarTickets();
});

filtroEstadoActividad.addEventListener("change", mostrarActividades);

async function resolver(id, aprobar) {
    const comentario = await showPrompt(
        aprobar
            ? "Puedes agregar un comentario (opcional)."
            : "Escribe el motivo del rechazo.",
        "",
        {
            title: aprobar ? "Autorizar actividad" : "Rechazar actividad",
            submitText: aprobar ? "Autorizar" : "Rechazar",
            placeholder: "Comentario",
            icon: aprobar ? "bi-check-circle-fill" : "bi-x-circle-fill",
            tone: aprobar ? "info" : "danger"
        }
    );

    if (comentario === null) return;

    try {
        await api("rpc/resolver_actividad", {
            p_id: id,
            p_aprobar: aprobar,
            p_comentario: comentario
        });

        await cargar();
    } catch (error) {
        mostrarError(error);
    }
}

async function cargar() {
    const [
        actividades,
        empresas,
        empleados,
        empresasCorreo,
        tickets,
        membresias,
        redesWifi
    ] = await Promise.all([
        api("actividades?select=id_actividad,empresa,actividad,responsable,nota_actividad,status,autorizado_en&order=id_actividad.desc"),

        api("empresas?select=id_empresa,nombre_empresa"),

        api("empleados?select=id_empleado,nombre_empleado"),

        api("rpc/empresas_de_correos", {}),

        api("tickets?select=nombre_empleadoT,correo_empleadoT,tema_ayuda,detalle,estado,creado_en,cerrado_en,cerrado_por_nombre&order=creado_en.desc"),

        api("membresias?select=proovedor,usuario,psw&order=proovedor.asc"),

        // Se agrega tipo_red a la consulta
        api("redesWifi?select=nombre,empresa,tipo_red,psw&order=nombre.asc")
    ]);

    const nombreEmpresa = new Map(
        empresas.map(e => [
            String(e.id_empresa),
            e.nombre_empresa
        ])
    );

    const nombreEmpleado = new Map(
        empleados.map(e => [
            String(e.id_empleado),
            e.nombre_empleado
        ])
    );

    const pendientes = document.getElementById("pendientes");
    const todas = document.getElementById("actividades");

    pendientes.replaceChildren();
    todas.replaceChildren();

    listaActividades = actividades.map(a => ({
        ...a,
        nombreEmpresa: nombreEmpresa.get(String(a.empresa)),
        nombreEmpleado: nombreEmpleado.get(String(a.responsable))
    }));

    mostrarActividades();

    listaActividades.forEach(a => {
        const datos = [
            a.nombreEmpresa,
            a.actividad,
            a.nombreEmpleado,
            a.nota_actividad
        ];

        if (!esPendiente(a.status)) return;

        const tr = fila(datos);
        const td = document.createElement("td");

        [["Autorizar", "success", true], ["Rechazar", "outline-danger", false]]
            .forEach(([texto, color, aprobar]) => {

                const boton = document.createElement("button");
                boton.className = `btn btn-sm btn-${color} me-1`;
                boton.textContent = texto;

                boton.addEventListener("click", () =>
                    resolver(a.id_actividad, aprobar)
                );

                td.appendChild(boton);
            });

        tr.appendChild(td);
        pendientes.appendChild(tr);
    });

    document.getElementById("totalPendientes").textContent =
        pendientes.children.length;

    if (!actividades.length) {
        todas.appendChild(fila([
            "No se recibieron actividades", "", "", "", ""
        ]));
    }

    if (!pendientes.children.length) {
        pendientes.appendChild(fila([
            "No hay pendientes", "", "", "", ""
        ]));
    }

    // El correo que generó el ticket indica a qué empresa pertenece
    const empresaDeCorreo = new Map(
        empresasCorreo.map(c => [
            String(c.id_correo),
            c.nombre_empresa
        ])
    );

    listaTickets = tickets.map(t => ({
        ...t,
        nombreEmpleado: nombreEmpleado.get(String(t.nombre_empleadoT)),
        nombreEmpresa: empresaDeCorreo.get(String(t.correo_empleadoT))
    }));

    mostrarTickets();
    mostrarMembresias(membresias);
    mostrarRedesWifi(redesWifi, empresas);

    await cargarHistorial();
}

cargar().catch(mostrarError);
