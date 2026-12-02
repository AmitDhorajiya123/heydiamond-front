export const ROLE_PERMISSIONS = {
    admin: {
        dashboard: true,
        markup: true,
        inventoryMarkupColumns: true,
        inventoryMarkupBadge: true,
        inventoryCustomerSelector: true,
        inventorySync: true,
        inventoryDelete: true,
        inventoryReserve: true,
    },
    customer: {
        dashboard: false,
        markup: false,
        inventoryMarkupColumns: false,
        inventoryMarkupBadge: false,
        inventoryCustomerSelector: false,
        inventorySync: false,
        inventoryDelete: false,
        inventoryReserve: true,
    },
};

export const getRolePermissions = (isAdmin, user = null) => {
    if (String(user?.role || '').toLowerCase() === 'super_admin') {
        return { dashboard: false, inventory: false, transactions: false, api_client: false, imports: false, markup: false, users: true };
    }
    const permissions = String(user?.role || '').toLowerCase() === 'admin'
        ? { ...ROLE_PERMISSIONS.admin }
        : { ...ROLE_PERMISSIONS.customer };
    const tabs = ['dashboard', 'inventory', 'transactions', 'api_client', 'imports', 'markup', 'users'];
    tabs.forEach((tab) => { permissions[tab] = false; });
    (user?.permissions || []).forEach((permission) => {
        const tab = String(permission).replace(/\.view$/, '');
        if (tabs.includes(tab)) permissions[tab] = true;
    });
    return permissions;
};

export const getFirstPermittedPath = (isAdmin, user) => {
    const permissions = getRolePermissions(isAdmin, user);
    return [
        ['dashboard', '/dashboard'],
        ['inventory', '/inventory/filter'],
        ['transactions', '/transactions'],
        ['api_client', '/api-client'],
        ['imports', '/api-client?tab=import'],
        ['markup', '/markup'],
        ['users', '/super-admin'],
    ].find(([permission]) => permissions[permission])?.[1] || '/access-denied';
};

export const hasRolePermission = (isAdmin, permission, user = null) => (
    Boolean(getRolePermissions(isAdmin, user)[permission])
);
