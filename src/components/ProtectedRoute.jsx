import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getFirstPermittedPath, hasRolePermission } from '../config/permissions';

/**
 * Guards authenticated routes and optionally restricts a route to admins.
 */
const ProtectedRoute = ({ children, adminOnly = false, superAdminOnly = false, permission = null, anyPermission = [] }) => {
    const { isAuthenticated, isAdmin, user, booting } = useAuth();
    const location = useLocation();
    const isSuperAdmin = String(user?.role || '').toLowerCase() === 'super_admin';

    if (booting) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                gap: '12px',
                color: 'var(--color-text-light)',
                backgroundColor: '#f8f5f2',
            }}>
                <Loader2 size={28} className="spin" />
                <span style={{ fontSize: '14px' }}>Loading...</span>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }

    const hasAnyPermission = anyPermission.length === 0 || anyPermission.some((item) => hasRolePermission(isAdmin, item, user));
    if ((adminOnly && !isAdmin) || (superAdminOnly && !isSuperAdmin) || (permission && !hasRolePermission(isAdmin, permission, user)) || !hasAnyPermission) {
        const destination = getFirstPermittedPath(isAdmin, user);
        if (destination === location.pathname + location.search) return <Navigate to="/access-denied" replace />;
        return <Navigate to={destination} replace />;
    }

    return children;
};

export default ProtectedRoute;
