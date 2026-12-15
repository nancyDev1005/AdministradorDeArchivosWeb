const SESSION_KEY = "inventario-username";

const form = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const message = document.getElementById("loginMessage");

form.addEventListener("submit", event => {
    event.preventDefault();

    const username = usernameInput.value.trim();
    if (!username) {
        message.textContent = "Escribe un nombre de usuario para continuar.";
        message.hidden = false;
        usernameInput.focus();
        return;
    }

    try {
        localStorage.setItem(SESSION_KEY, username);
    } catch (error) {
        message.textContent = "No se pudo guardar la sesión en este navegador.";
        message.hidden = false;
        console.error("No se pudo guardar el nombre de usuario.", error);
        return;
    }

    const returnTo = new URLSearchParams(window.location.search).get("returnTo");
    if (returnTo) {
        const destination = new URL(returnTo, window.location.origin);
        if (destination.origin === window.location.origin) {
            window.location.replace(destination.href);
            return;
        }
    }

    window.location.href = "index.html";
});
