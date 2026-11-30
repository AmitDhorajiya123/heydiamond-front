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

export const getRolePermissions = (isAdmin) => (
    isAdmin ? ROLE_PERMISSIONS.admin : ROLE_PERMISSIONS.customer
);

export const hasRolePermission = (isAdmin, permission) => (
    Boolean(getRolePermissions(isAdmin)[permission])
);
