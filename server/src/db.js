import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const dataDir = path.resolve(__dirname, '../data');

let clientInstance = null;
let schemaPromise = null;

export function isTursoConfigured() {
  return Boolean(process.env.TURSO_DATABASE_URL?.trim());
}

function getClient() {
  if (clientInstance) return clientInstance;

  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    clientInstance = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
    return clientInstance;
  }

  if (process.env.VERCEL) {
    const err = new Error(
      'Database not configured for Vercel. Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables.'
    );
    err.status = 500;
    throw err;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'drivevault.db');
  clientInstance = createClient({
    url: pathToFileURL(dbPath).href,
  });
  return clientInstance;
}

export async function ensureDb() {
  const client = getClient();
  if (!schemaPromise) {
    schemaPromise = (async () => {
      if (!isTursoConfigured()) {
        await client.execute('PRAGMA journal_mode = WAL');
      }
      await client.execute('PRAGMA foreign_keys = ON');
      await client.execute(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          name TEXT NOT NULL,
          password_hash TEXT,
          google_id TEXT UNIQUE,
          avatar_url TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `);
      await client.execute(`
        CREATE TABLE IF NOT EXISTS drive_links (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          url TEXT NOT NULL,
          drive_type TEXT NOT NULL DEFAULT 'folder',
          drive_id TEXT,
          event_date TEXT,
          category TEXT NOT NULL DEFAULT 'Event',
          notes TEXT NOT NULL DEFAULT '',
          is_pinned INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);
      await client.execute(
        'CREATE INDEX IF NOT EXISTS idx_drive_links_user_id ON drive_links(user_id)'
      );
      await client.execute(
        'CREATE INDEX IF NOT EXISTS idx_drive_links_user_url ON drive_links(user_id, url)'
      );
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
  return client;
}

export async function queryOne(sql, args = []) {
  const client = await ensureDb();
  const result = await client.execute({ sql, args });
  return result.rows[0] || null;
}

export async function queryAll(sql, args = []) {
  const client = await ensureDb();
  const result = await client.execute({ sql, args });
  return result.rows;
}

export async function runQuery(sql, args = []) {
  const client = await ensureDb();
  const result = await client.execute({ sql, args });
  return {
    lastInsertRowid:
      result.lastInsertRowid != null ? Number(result.lastInsertRowid) : null,
    rowsAffected: result.rowsAffected ?? 0,
  };
}
