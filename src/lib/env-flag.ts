/**
 * Reads a build-time flag. Vite exposes VITE_* values on import.meta.env; test runners expose them on
 * process.env. Returns undefined when neither is set (for example, in a browser build with no value).
 */
export function readEnvFlag(name: string): string | undefined {
  const fromVite = (import.meta.env as Record<string, string | undefined> | undefined)?.[name];
  if (fromVite !== undefined) return fromVite;
  return typeof process !== "undefined" ? process.env?.[name] : undefined;
}
