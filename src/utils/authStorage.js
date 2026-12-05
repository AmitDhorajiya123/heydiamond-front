// Simple localStorage-backed auth persistence.
// Kept separate from axiosClient/auth api modules to avoid import cycles.

const TOKEN_KEY = 'hd_token';
const USER_KEY = 'hd_user';
export const LAST_ACTIVITY_KEY = 'hd_last_activity';
export const SESSION_IDLE_TIMEOUT_MS = 60 * 60 * 1000;
export const ACTIVITY_SYNC_INTERVAL_MS = 1000;
export const SESSION_IDLE_GRACE_MS = ACTIVITY_SYNC_INTERVAL_MS * 2;

export const getToken = () => {
    try {
        return localStorage.getItem(TOKEN_KEY);
    } catch {
        return null;
    }
};

export const getStoredUser = () => {
    try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

export const getLastActivity = () => {
    try {
        const timestamp = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
        return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null;
    } catch {
        return null;
    }
};

export const recordSessionActivity = (timestamp = Date.now()) => {
    try {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
    } catch {
        // The in-memory idle timer still works if storage is unavailable.
    }
    return timestamp;
};

export const isSessionIdleExpired = (now = Date.now()) => {
    const lastActivity = getLastActivity();
    if (!lastActivity || now <= lastActivity) return false;

    // Activity writes are throttled across tabs; allow two sync intervals so a
    // recent event in another tab cannot expire this tab's session early.
    return now - lastActivity >= SESSION_IDLE_TIMEOUT_MS + SESSION_IDLE_GRACE_MS;
};

export const setAuth = (token, user) => {
    try {
        if (token) {
            localStorage.setItem(TOKEN_KEY, token);
        }
        if (user) {
            localStorage.setItem(USER_KEY, JSON.stringify(user));
        }
    } catch {
        // storage unavailable (private mode) - session still works in memory
    }
};

export const clearAuth = () => {
    try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(LAST_ACTIVITY_KEY);
    } catch {
        // ignore
    }
};

export const isAdmin = (user) => {
    return !!user && ['admin', 'super_admin'].includes(String(user.role || '').toLowerCase());
};
