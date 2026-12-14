const SESSION_KEY = "inventario-username";

let username = "";
try {
    username = localStorage.getItem(SESSION_KEY)?.trim() ?? "";
} catch (error) {
    console.error("No se pudo leer la sesión del navegador.", error);
}

if (!username) {
    window.location.replace("login.html");
} else {
    document.addEventListener("DOMContentLoaded", () => {
        const usernameDisplay = document.getElementById("currentUsername");
        const usernameAvatar = document.getElementById("usernameAvatar");

        if (usernameDisplay) {
            usernameDisplay.textContent = username;
        }

        if (usernameAvatar) {
            usernameAvatar.textContent = Array.from(username)[0].toLocaleUpperCase();
            usernameAvatar.setAttribute("aria-label", `Usuario: ${username}`);
        }
    });
}
