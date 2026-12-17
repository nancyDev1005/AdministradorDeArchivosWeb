import { getAccessToken, signIn } from "../database/auth.js";

const form = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const message = document.getElementById("loginMessage");
const submitButton = form.querySelector("button[type='submit']");

function getDestination() {
    const returnTo = new URLSearchParams(window.location.search).get("returnTo");
    if (returnTo) {
        const destination = new URL(returnTo, window.location.origin);
        if (destination.origin === window.location.origin) {
            return destination.href;
        }
    }

    return "index.html";
}

getAccessToken()
    .then(accessToken => {
        if (accessToken) window.location.replace(getDestination());
    })
    .catch(error => {
        console.error("No se pudo validar la sesión existente.", error);
    });

form.addEventListener("submit", async event => {
    event.preventDefault();
    message.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = "Ingresando…";

    try {
        await signIn(usernameInput.value, passwordInput.value);
        window.location.replace(getDestination());
    } catch (error) {
        console.error("No se pudo iniciar sesión con Supabase.", error);
        message.textContent = error instanceof TypeError
            ? "No se pudo conectar con Supabase. Revisa tu conexión e inténtalo nuevamente."
            : error.message;
        message.hidden = false;
        passwordInput.focus();
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Ingresar";
    }
});
