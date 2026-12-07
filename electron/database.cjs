const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

function createDatabase(userDataPath) {
  const directory = path.join(userDataPath, "data");
  fs.mkdirSync(directory, { recursive: true });

  const db = new Database(path.join(directory, "pharmacy.sqlite"));

  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  db.exec(`
    CREATE TABLE IF NOT EXISTS cached_records (
      resource TEXT NOT NULL,
      record_id TEXT NOT NULL,
      pharmacy_id TEXT NOT NULL,
      branch_id TEXT NOT NULL DEFAULT '',
      record_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (resource, record_id, pharmacy_id, branch_id)
    );

    CREATE INDEX IF NOT EXISTS idx_cached_records_scope
      ON cached_records (pharmacy_id, branch_id, resource);

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mutation_id TEXT NOT NULL,
      pharmacy_id TEXT NOT NULL,
      branch_id TEXT,
      user_id TEXT NOT NULL,
      resource TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'syncing', 'failed', 'synced')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (pharmacy_id, mutation_id)
    );

    CREATE INDEX IF NOT EXISTS idx_sync_outbox_pending
      ON sync_outbox (pharmacy_id, status, created_at);

    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

  `);

  const version = db.pragma("user_version", { simple: true });

  if (version < 2) {
    db.transaction(() => {
      db.exec(`
        ALTER TABLE cached_records RENAME TO cached_records_v1;

        CREATE TABLE cached_records (
          resource TEXT NOT NULL,
          record_id TEXT NOT NULL,
          pharmacy_id TEXT NOT NULL,
          branch_id TEXT NOT NULL DEFAULT '',
          record_json TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (resource, record_id, pharmacy_id, branch_id)
        );

        INSERT OR REPLACE INTO cached_records
          (resource, record_id, pharmacy_id, branch_id, record_json, updated_at)
        SELECT resource, record_id, pharmacy_id,
               COALESCE(branch_id, ''), record_json, updated_at
        FROM cached_records_v1;

        DROP TABLE cached_records_v1;

        CREATE INDEX IF NOT EXISTS idx_cached_records_scope
          ON cached_records (pharmacy_id, branch_id, resource);

        PRAGMA user_version = 2;
      `);
    })();
  }


  const currentVersion = db.pragma("user_version", { simple: true });

  if (currentVersion < 3) {
    db.transaction(() => {
      db.exec(`
        ALTER TABLE sync_outbox RENAME TO sync_outbox_v2;

        CREATE TABLE sync_outbox (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          mutation_id TEXT NOT NULL,
          pharmacy_id TEXT NOT NULL,
          branch_id TEXT,
          user_id TEXT NOT NULL,
          resource TEXT NOT NULL,
          operation TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'syncing', 'failed', 'synced')),
          attempts INTEGER NOT NULL DEFAULT 0,
          last_error TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (pharmacy_id, mutation_id)
        );

        INSERT OR IGNORE INTO sync_outbox
          (id, mutation_id, pharmacy_id, branch_id, user_id, resource,
           operation, payload_json, status, attempts, last_error,
           created_at, updated_at)
        SELECT id, mutation_id, pharmacy_id, branch_id, user_id, resource,
               operation, payload_json, status, attempts, last_error,
               created_at, updated_at
        FROM sync_outbox_v2;

        DROP TABLE sync_outbox_v2;

        CREATE INDEX IF NOT EXISTS idx_sync_outbox_pending
          ON sync_outbox (pharmacy_id, status, created_at);

        PRAGMA user_version = 3;
      `);
    })();
  }

  // Recover sales interrupted by an application shutdown or crash.
  db.prepare(`
    UPDATE sync_outbox
    SET status = 'pending',
        last_error = 'Recovered after an interrupted synchronization',
        updated_at = CURRENT_TIMESTAMP
    WHERE status = 'syncing'
  `).run();

  return db;
}

module.exports = { createDatabase };
