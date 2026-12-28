document.documentElement.classList.add("auth-pending");

function showSessionError(error) {
    const displayError = () => {
        document.documentElement.classList.remove("auth-pending");
        const message = document.createElement("div");
        message.className = "alert alert-danger m-3";
        message.setAttribute("role", "alert");
        message.textContent = `No se pudo validar la sesión de Supabase: ${error.message}`;
        document.body.prepend(message);
    };

    if (document.body) {
        displayError();
    } else {
        document.addEventListener("DOMContentLoaded", displayError, { once: true });
    }
}

import("../database/auth.js")
    .then(async ({ getAccessToken, getCurrentUser, signOut }) => {
        const accessToken = await getAccessToken();
        if (!accessToken) {
            const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            window.location.replace(`login.html?returnTo=${encodeURIComponent(returnTo)}`);
            return;
        }

        // El jefe solo puede usar la página de autorizaciones
        const config = await import("../database/supabase-config.js");
        const respuesta = await fetch(
            `${config.SUPABASE_REST_URL}perfiles?select=rol`,
            { headers: { apikey: config.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${accessToken}` } }
        );
        const perfiles = respuesta.ok ? await respuesta.json() : [];
        if (perfiles[0]?.rol === "jefe" && !window.location.pathname.includes("autorizaciones")) {
            window.location.replace("autorizaciones.html");
            return;
        }

        const email = getCurrentUser()?.email || "Usuario";
        const username = email.split("@")[0];
        const usernameDisplay = document.getElementById("currentUsername");
        const usernameAvatar = document.getElementById("usernameAvatar");

        if (usernameDisplay) usernameDisplay.textContent = username;
        if (usernameAvatar) {
            usernameAvatar.textContent = Array.from(username)[0].toLocaleUpperCase();
            usernameAvatar.setAttribute("aria-label", `Usuario: ${username}`);
        }

        const navbar = document.querySelector(".navbar .container-fluid");
        if (navbar) {
            const logoutButton = document.createElement("button");
            logoutButton.type = "button";
            logoutButton.className = "btn btn-outline-secondary btn-sm";
            logoutButton.textContent = "Cerrar sesión";
            logoutButton.addEventListener("click", async () => {
                logoutButton.disabled = true;
                try {
                    await signOut();
                } catch (error) {
                    console.error("No se pudo cerrar la sesión en Supabase.", error);
                }
                window.location.replace("login.html");
            });
            navbar.appendChild(logoutButton);
        }

        document.documentElement.classList.remove("auth-pending");
    })
    .catch(error => {
        if (error.status === 400 || error.status === 401 || error.status === 403) {
            const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            window.location.replace(`login.html?returnTo=${encodeURIComponent(returnTo)}`);
            return;
        }

        showSessionError(error);
    });