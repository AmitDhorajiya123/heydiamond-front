// Inventory display settings kept in one place so the table layout can be
// changed without touching the page component.
// Keep only the compact identity columns frozen so the scrollable data area
// remains useful on smaller screens.
export const INVENTORY_FROZEN_COLUMN_COUNT = 6;

// The listing shows either an API client name or the customer who uploaded
// the file, so "Supplier" is the user-facing label for that column.
export const INVENTORY_SOURCE_LABEL = 'Supplier';
