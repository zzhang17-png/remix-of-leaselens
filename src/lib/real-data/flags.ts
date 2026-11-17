/**
 * Real-data mode flag. Off unless VITE_REAL_DATA_ENABLED=true at build or dev time.
 * Kept in its own module so pure state modules can read it without importing the data module.
 */
export const REAL_DATA_ENABLED: boolean = import.meta.env?.["VITE_REAL_DATA_ENABLED"] === "true";
