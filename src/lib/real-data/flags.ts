/**
 * Real-data mode is the DEFAULT, including for the deployed Lovable build (no environment setting needed).
 * To run mock demo data locally: `bun run dev:mock`, or set VITE_REAL_DATA_ENABLED=false.
 */
import { readEnvFlag } from "../env-flag";

export const REAL_DATA_ENABLED: boolean = readEnvFlag("VITE_REAL_DATA_ENABLED") !== "false";

/**
 * Local apartment photos (public/apartments/real/, not in Git) are shown only when explicitly enabled
 * with VITE_LOCAL_PHOTOS=true. The deployed build never references them.
 */
export const LOCAL_PHOTOS_ENABLED: boolean = readEnvFlag("VITE_LOCAL_PHOTOS") === "true";
