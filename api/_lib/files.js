// scripts/dev.js y los tests definen LOCAL_FILES_DIR; en Vercel siempre se usa Blob
export const files = process.env.LOCAL_FILES_DIR ? await import("./file-store.js") : await import("./blob-store.js");

export const ENVIRONMENT = process.env.VERCEL_ENV ?? "development";
