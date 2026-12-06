import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import authApi from '../apis/auth';
import {
    ACTIVITY_SYNC_INTERVAL_MS,
    getLastActivity,
    getToken,
    getStoredUser,
    setAuth,
    clearAuth,
    isSessionIdleExpired,
    recordSessionActivity,
    SESSION_IDLE_GRACE_MS,
    SESSION_IDLE_TIMEOUT_MS,
    LAST_ACTIVITY_KEY,
    isAdmin as checkIsAdmin,
} from '../utils/authStorage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => getStoredUser());
    const [token, setToken] = useState(() => getToken());
    const [booting, setBooting] = useState(true);

    // Validate any persisted session against the backend on app start.
    useEffect(() => {
        let active = true;
        const boot = async () => {
            const storedToken = getToken();
            if (!storedToken) {
                if (active) setBooting(false);
                return;
            }

            if (isSessionIdleExpired()) {
                clearAuth();
                void authApi.logout(storedToken).catch(() => {});
                if (active) {
                    setUser(null);
                    setToken(null);
                    setBooting(false);
                }
                return;
            }

            if (!getLastActivity()) {
                recordSessionActivity();
            }

            try {
                const res = await authApi.profile();
                if (active) {
                    if (res?.success && res?.data) {
                        setUser(res.data);
                        setAuth(storedToken, res.data);
                    } else {
                        clearAuth();
                        setUser(null);
                        setToken(null);
                    }
                }
            } catch {
                // 401 interceptor already cleared storage; just sync state.
                if (active) {
                    setUser(getStoredUser());
                    setToken(getToken());
                }
            } finally {
                if (active) setBooting(false);
            }
        };
        boot();
        return () => { active = false; };
    }, []);

    const login = useCallback(async (email, password, accountType = 'customer') => {
        const res = await authApi.login({ email, password, account_type: accountType });
        if (res?.success && res?.data?.access_token) {
            setAuth(res.data.access_token, res.data.user || null);
            recordSessionActivity();
            setToken(res.data.access_token);
            setUser(res.data.user || null);
        }
        return res;
    }, []);

    const logout = useCallback(async () => {
        const currentToken = getToken();
        clearAuth();
        setUser(null);
        setToken(null);

        try {
            await authApi.logout(currentToken);
        } catch {
            // Token may already be invalid - still clear local session.
        }
    }, []);

    // Enforce a one-hour idle timeout, including after refresh and across tabs.
    useEffect(() => {
        if (booting || !token || !user) return undefined;

        let lastActivityAt = getLastActivity() || Date.now();
        let lastStorageSyncAt = lastActivityAt;
        let timeoutId;

        const scheduleExpiry = () => {
            window.clearTimeout(timeoutId);
            const sharedActivity = getLastActivity() || 0;
            lastActivityAt = Math.max(lastActivityAt, sharedActivity);
            const remaining = SESSION_IDLE_TIMEOUT_MS + SESSION_IDLE_GRACE_MS - (Date.now() - lastActivityAt);

            if (remaining <= 0) {
                void logout();
                return;
            }

            timeoutId = window.setTimeout(scheduleExpiry, remaining);
        };

        const recordActivity = () => {
            const now = Date.now();
            lastActivityAt = now;

            if (now - lastStorageSyncAt >= ACTIVITY_SYNC_INTERVAL_MS) {
                recordSessionActivity(now);
                lastStorageSyncAt = now;
                scheduleExpiry();
            }
        };

        const onStorage = (event) => {
            if (event.key === LAST_ACTIVITY_KEY && event.newValue) {
                const timestamp = Number(event.newValue);
                if (Number.isFinite(timestamp)) {
                    lastActivityAt = Math.max(lastActivityAt, timestamp);
                    scheduleExpiry();
                }
            }

            if (event.key === 'hd_token' && !event.newValue) {
                setUser(null);
                setToken(null);
            }
        };

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                scheduleExpiry();
            }
        };

        window.addEventListener('pointerdown', recordActivity, { passive: true });
        window.addEventListener('pointermove', recordActivity, { passive: true });
        window.addEventListener('keydown', recordActivity);
        window.addEventListener('scroll', recordActivity, { passive: true, capture: true });
        window.addEventListener('touchstart', recordActivity, { passive: true });
        window.addEventListener('storage', onStorage);
        document.addEventListener('visibilitychange', onVisibilityChange);
        scheduleExpiry();

        return () => {
            window.clearTimeout(timeoutId);
            window.removeEventListener('pointerdown', recordActivity);
            window.removeEventListener('pointermove', recordActivity);
            window.removeEventListener('keydown', recordActivity);
            window.removeEventListener('scroll', recordActivity, true);
            window.removeEventListener('touchstart', recordActivity);
            window.removeEventListener('storage', onStorage);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [booting, token, user, logout]);

    const value = {
        user,
        token,
        booting,
        isAuthenticated: !!token && !!user,
        isAdmin: checkIsAdmin(user),
        permissions: user?.permissions || [],
        login,
        logout,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used inside <AuthProvider>');
    }
    return ctx;
};

export default AuthContext;
