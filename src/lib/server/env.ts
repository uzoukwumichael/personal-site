import fs from 'node:fs';
import path from 'node:path';

let loaded = false;

/**
 * Load .env / .env.local into process.env once. Real environment variables
 * always win because process.loadEnvFile never overrides existing values.
 */
export function loadEnv(): void {
  if (loaded) return;
  loaded = true;
  const cwd = process.cwd();
  for (const name of ['.env.local', '.env']) {
    const file = path.join(cwd, name);
    if (!fs.existsSync(file)) continue;
    try {
      process.loadEnvFile(file);
    } catch {
      // A malformed env file should not crash the whole site.
    }
  }
}

export function env(key: string, fallback = ''): string {
  loadEnv();
  const value = process.env[key];
  return value === undefined || value === null ? fallback : String(value);
}

export function dataDir(): string {
  loadEnv();
  const configured = (process.env.DATA_DIR || './data').trim();
  return path.resolve(process.cwd(), configured);
}

export function uploadsDir(): string {
  return path.join(dataDir(), 'uploads');
}

export function hasEnv(key: string): boolean {
  return env(key).trim().length > 0;
}
