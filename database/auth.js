import {
    SUPABASE_LOGIN_DOMAIN,
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_REST_URL
} from "./supabase-config.js";

const SESSION_KEY = "supabase-auth-session";
const PROJECT_URL = SUPABASE_REST_URL.replace(/\/rest\/v1\/?$/, "");
let refreshPromise = null;

function readSession() {
    const storedSession = localStorage.getItem(SESSION_KEY);
    if (!storedSession) return null;

    try {
        return JSON.parse(storedSession);
    } catch (error) {
        console.error("La sesión de Supabase guardada no es válida.", error);
        localStorage.removeItem(SESSION_KEY);
        return null;
    }
}

function saveSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
        ...session,
        expires_at: session.expires_at || Math.floor(Date.now() / 1000) + session.expires_in
    }));
}

async function getResponseError(response) {
    const text = await response.text();
    if (!text) return `Supabase respondió con HTTP ${response.status}.`;

    try {
        const data = JSON.parse(text);
        return data.msg || data.message || data.error_description ||
            data.error || `Supabase respondió con HTTP ${response.status}.`;
    } catch {
        return `Supabase respondió con HTTP ${response.status}.`;
    }
}

export async function signIn(username, password) {
    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername) {
        throw new Error("Escribe tu usuario para continuar.");
    }

    const email = normalizedUsername.includes("@")
        ? normalizedUsername
        : `${normalizedUsername}@${SUPABASE_LOGIN_DOMAIN}`;
    const response = await fetch(
        `${PROJECT_URL}/auth/v1/token?grant_type=password`,
        {
            method: "POST",
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        }
    );

    if (!response.ok) {
        throw new Error(await getResponseError(response));
    }

    const session = await response.json();
    if (!session.access_token || !session.refresh_token) {
        throw new Error("Supabase no devolvió una sesión válida.");
    }

    saveSession(session);
    return session;
}

export async function getAccessToken() {
    const session = readSession();
    if (!session?.access_token || !session?.refresh_token) return null;

    if (session.expires_at > Math.floor(Date.now() / 1000) + 60) {
        return session.access_token;
    }

    if (!refreshPromise) {
        refreshPromise = (async () => {
            const response = await fetch(
                `${PROJECT_URL}/auth/v1/token?grant_type=refresh_token`,
                {
                    method: "POST",
                    headers: {
                        apikey: SUPABASE_PUBLISHABLE_KEY,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ refresh_token: session.refresh_token })
                }
            );

            if (!response.ok) {
                const error = new Error(await getResponseError(response));
                error.status = response.status;
                localStorage.removeItem(SESSION_KEY);
                throw error;
            }

            const refreshedSession = await response.json();
            if (!refreshedSession.access_token || !refreshedSession.refresh_token) {
                localStorage.removeItem(SESSION_KEY);
                throw new Error("Supabase no pudo renovar la sesión.");
            }

            saveSession(refreshedSession);
            return refreshedSession.access_token;
        })().finally(() => {
            refreshPromise = null;
        });
    }

    return refreshPromise;
}

export function getCurrentUser() {
    return readSession()?.user || null;
}

export async function signOut() {
    const session = readSession();

    try {
        if (session?.access_token) {
            const response = await fetch(`${PROJECT_URL}/auth/v1/logout`, {
                method: "POST",
                headers: {
                    apikey: SUPABASE_PUBLISHABLE_KEY,
                    Authorization: `Bearer ${session.access_token}`
                }
            });

            if (!response.ok) {
                throw new Error(await getResponseError(response));
            }
        }
    } finally {
        localStorage.removeItem(SESSION_KEY);
    }
}
