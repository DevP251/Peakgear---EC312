import * as SQLite from "expo-sqlite"

let opening: Promise<SQLite.SQLiteDatabase> | null = null

function openDatabase() {
  if (!opening) {
    opening = SQLite.openDatabaseAsync("peakgear.db").then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS product_cache (
          id TEXT PRIMARY KEY NOT NULL,
          payload TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS gear_checklist (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          payload TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `)
      return db
    })
  }

  return opening
}

export async function prepareDatabase() {
  await openDatabase()
}

export async function readJson<T>(id: string): Promise<T | null> {
  const db = await openDatabase()
  const row = await db.getFirstAsync<{ payload: string }>(
    "SELECT payload FROM product_cache WHERE id = ?",
    [id]
  )
  if (!row) return null
  try {
    return JSON.parse(row.payload) as T
  } catch {
    return null
  }
}

export async function writeJson(id: string, value: unknown) {
  const db = await openDatabase()
  await db.runAsync(
    `INSERT INTO product_cache (id, payload, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
    [id, JSON.stringify(value), Date.now()]
  )
}

export async function removeJson(id: string) {
  const db = await openDatabase()
  await db.runAsync("DELETE FROM product_cache WHERE id = ?", [id])
}
