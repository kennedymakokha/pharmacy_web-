const { app, BrowserWindow, ipcMain, safeStorage } = require("electron");
const path = require("path");
const { pathToFileURL, fileURLToPath } = require("url");
const { createDatabase } = require("./database.cjs");

const isDev = !app.isPackaged;
const DEV_URL = "http://localhost:5173";
const APP_FILE = path.resolve(__dirname, "../dist/index.html");

let db;
const OFFLINE_SESSION_KEY = "offline_session_encrypted";
const OFFLINE_SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function isPlatformAdminRole(role) {
  const value =
    typeof role === "string"
      ? role
      : role?.name || role?.slug || "";

  return String(value).trim().toLowerCase() === "platform_admin";
}

function isTrustedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);

    if (isDev) {
      return (
        url.protocol === "http:" &&
        url.hostname === "localhost" &&
        url.port === "5173"
      );
    }

    if (url.protocol !== "file:") {
      return false;
    }

    return path.resolve(fileURLToPath(url)) === APP_FILE;
  } catch {
    return false;
  }
}

function assertTrustedSender(event) {
  const frame = event.senderFrame;

  if (
    !frame ||
    frame !== event.sender.mainFrame ||
    !isTrustedUrl(frame.url)
  ) {
    throw new Error("Unauthorized database access");
  }
}

function registerOfflineSessionHandlers() {
  ipcMain.handle("offline-session:save", async (event, session) => {
    assertTrustedSender(event);

    if (!db || !session || typeof session !== "object" || Array.isArray(session)) {
      throw new Error("Invalid offline session");
    }

    if (typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
        !(await safeStorage.isAsyncEncryptionAvailable())) {
      throw new Error("Secure offline session storage is unavailable on this device");
    }

    const {
      user,
      pharmacy,
      branch,
      lastOnlineLoginAt,
      offlineExpiresAt,
    } = session;

    if (
      !user ||
      typeof user !== "object" ||
      !user._id ||
      !user.role ||
      isPlatformAdminRole(user.role) ||
      !pharmacy ||
      !lastOnlineLoginAt ||
      !offlineExpiresAt
    ) {
      throw new Error("Offline session is missing required account information");
    }

    const loginTime = Date.parse(lastOnlineLoginAt);
    const expiryTime = Date.parse(offlineExpiresAt);

    if (
      !Number.isFinite(loginTime) ||
      !Number.isFinite(expiryTime) ||
      expiryTime <= Date.now() ||
      expiryTime - loginTime > OFFLINE_SESSION_MAX_AGE + 60000 ||
      expiryTime <= loginTime
    ) {
      throw new Error("Invalid offline session validity period");
    }

    const safeSession = {
      user,
      pharmacy,
      branch: branch || null,
      lastOnlineLoginAt,
      offlineExpiresAt,
    };

    const serialized = JSON.stringify(safeSession);

    if (Buffer.byteLength(serialized, "utf8") > 65536) {
      throw new Error("Offline session data is too large");
    }

    const encrypted = await safeStorage.encryptStringAsync(serialized);

    db.prepare(`
      INSERT INTO app_metadata (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = CURRENT_TIMESTAMP
    `).run(OFFLINE_SESSION_KEY, encrypted.toString("base64"));

    return { success: true };
  });

  ipcMain.handle("offline-session:get", async (event) => {
    assertTrustedSender(event);

    if (!db) throw new Error("Local database is unavailable");

    const row = db
      .prepare("SELECT value FROM app_metadata WHERE key = ?")
      .get(OFFLINE_SESSION_KEY);

    if (!row) return null;

    try {
      if (
        typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
        !(await safeStorage.isAsyncEncryptionAvailable())
      ) {
        throw new Error("Secure offline session storage is unavailable");
      }

      const encrypted = Buffer.from(row.value, "base64");
      const decrypted = await safeStorage.decryptStringAsync(encrypted);
      const decryptedText = typeof decrypted === "string" ? decrypted : decrypted?.result;
      if (typeof decryptedText !== "string") throw new Error("Secure session decryption returned an invalid result");
      const session = JSON.parse(decryptedText);
      const expiryTime = Date.parse(session.offlineExpiresAt);
      const loginTime = Date.parse(session.lastOnlineLoginAt);

      if (
        !session.user ||
        !session.user._id ||
        !session.user.role ||
        isPlatformAdminRole(session.user.role) ||
        !session.pharmacy ||
        !Number.isFinite(expiryTime) ||
        !Number.isFinite(loginTime) ||
        expiryTime <= Date.now() ||
        expiryTime <= loginTime ||
        expiryTime - loginTime > OFFLINE_SESSION_MAX_AGE + 60000
      ) {
        throw new Error("Offline session is invalid or expired");
      }

      return session;
    } catch {
      db.prepare("DELETE FROM app_metadata WHERE key = ?")
        .run(OFFLINE_SESSION_KEY);
      return null;
    }
  });

  ipcMain.handle("offline-session:clear", (event) => {
    assertTrustedSender(event);

    if (!db) throw new Error("Local database is unavailable");

    db.prepare("DELETE FROM app_metadata WHERE key = ?")
      .run(OFFLINE_SESSION_KEY);

    return { success: true };
  });
}


function getSessionScope() {
  if (!db) throw new Error("Local database is unavailable");

  const row = db.prepare(
    "SELECT value FROM app_metadata WHERE key = ?"
  ).get(OFFLINE_SESSION_KEY);

  if (!row) throw new Error("A valid offline session is required");

  if (
    typeof safeStorage.isAsyncEncryptionAvailable !== "function"
  ) {
    throw new Error("Secure offline session storage is unavailable");
  }

  return safeStorage.isAsyncEncryptionAvailable().then(async (available) => {
    if (!available) throw new Error("Secure offline session storage is unavailable");

    const decrypted = await safeStorage.decryptStringAsync(
      Buffer.from(row.value, "base64")
    );
    const decryptedText = typeof decrypted === "string" ? decrypted : decrypted?.result;
    if (typeof decryptedText !== "string") throw new Error("Secure session decryption returned an invalid result");
    const session = JSON.parse(decryptedText);
    const expiry = Date.parse(session.offlineExpiresAt);
    const login = Date.parse(session.lastOnlineLoginAt);

    if (
      !session.user?._id ||
      !session.user?.role ||
      isPlatformAdminRole(session.user.role) ||
      !session.pharmacy ||
      !Number.isFinite(expiry) ||
      !Number.isFinite(login) ||
      expiry <= Date.now() ||
      expiry <= login ||
      expiry - login > OFFLINE_SESSION_MAX_AGE + 60000
    ) {
      throw new Error("Offline session is invalid or expired");
    }

    const getId = (value) =>
      typeof value === "string" ? value : value?._id || value?.id || null;

    const pharmacyId = getId(session.pharmacy);
    const branchId = getId(session.branch);

    if (!pharmacyId) throw new Error("Offline session has no valid pharmacy");

    return {
      pharmacyId: String(pharmacyId),
      branchId: branchId ? String(branchId) : null,
      userId: String(session.user._id),
    };
  });
}

function registerLocalDataHandlers() {
  const allowedResources = new Set([
    "medicines",
    "customers",
    "suppliers",
    "categories",
    "inventory",
    "sales",
    "purchases",
    "prescriptions",
  ]);

  ipcMain.handle("local-data:save-records", async (event, resource, records) => {
    assertTrustedSender(event);
    const scope = await getSessionScope();

    if (
      !allowedResources.has(resource) ||
      !Array.isArray(records) ||
      records.length > 1000
    ) {
      throw new Error("Invalid local records request");
    }

    const statement = db.prepare(`
      INSERT INTO cached_records
        (resource, record_id, pharmacy_id, branch_id, record_json, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(resource, record_id, pharmacy_id, branch_id) DO UPDATE SET
        record_json = excluded.record_json,
        updated_at = CURRENT_TIMESTAMP
    `);

    const saveMany = db.transaction((items) => {
      let saved = 0;

      for (const record of items) {
        if (!record || typeof record !== "object" || Array.isArray(record)) {
          continue;
        }

        const recordId = record._id || record.id;
        if (!recordId || typeof recordId !== "string") continue;

        const serialized = JSON.stringify(record);
        if (Buffer.byteLength(serialized, "utf8") > 256000) continue;

        statement.run(
          resource,
          recordId,
          scope.pharmacyId,
          scope.branchId || "",
          serialized
        );
        saved += 1;
      }

      return saved;
    });

    return { success: true, saved: saveMany(records) };
  });

  ipcMain.handle("local-data:get-records", async (event, resource) => {
    assertTrustedSender(event);
    const scope = await getSessionScope();

    if (!allowedResources.has(resource)) {
      throw new Error("Invalid local resource");
    }

    const rows = scope.branchId
      ? db.prepare(`
          SELECT record_json FROM cached_records
          WHERE resource = ? AND pharmacy_id = ?
            AND (branch_id = ? OR branch_id = '')
          ORDER BY updated_at DESC
        `).all(resource, scope.pharmacyId, scope.branchId)
      : db.prepare(`
          SELECT record_json FROM cached_records
          WHERE resource = ? AND pharmacy_id = ? AND branch_id = ''
          ORDER BY updated_at DESC
        `).all(resource, scope.pharmacyId);

    return rows.map((row) => JSON.parse(row.record_json));
  });
}

function registerSalesOutboxHandlers() {
  ipcMain.handle("sales-outbox:enqueue", async (event, mutationId, payload) => {
    assertTrustedSender(event);
    const scope = await getSessionScope();

    if (
      typeof mutationId !== "string" ||
      mutationId.length < 1 ||
      mutationId.length > 128 ||
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload) ||
      payload.paymentMethod !== "cash" ||
      !Array.isArray(payload.items) ||
      payload.items.length < 1
    ) {
      throw new Error("Invalid offline cash sale");
    }

    const serialized = JSON.stringify(payload);
    if (Buffer.byteLength(serialized, "utf8") > 256000) {
      throw new Error("Offline sale payload is too large");
    }

    const enqueueSale = db.transaction(() => {
      const existing = db.prepare(`
        SELECT payload_json FROM sync_outbox
        WHERE mutation_id = ? AND pharmacy_id = ?
      `).get(mutationId, scope.pharmacyId);

      if (existing) {
        if (existing.payload_json !== serialized) {
          throw new Error("Mutation ID was already used for a different sale");
        }
        return { success: true, duplicate: true };
      }

      const quantities = new Map();

      for (const item of payload.items) {
        const medicineId = item?.medicine;
        const quantity = Number(item?.quantity);

        if (
          typeof medicineId !== "string" ||
          !medicineId ||
          !Number.isSafeInteger(quantity) ||
          quantity < 1
        ) {
          throw new Error("Offline sale contains an invalid medicine or quantity");
        }

        quantities.set(
          medicineId,
          (quantities.get(medicineId) || 0) + quantity
        );
      }

      const cacheRows = scope.branchId
        ? db.prepare(`
            SELECT record_id, branch_id, record_json FROM cached_records
            WHERE resource = 'medicines' AND pharmacy_id = ?
              AND (branch_id = ? OR branch_id = '')
          `).all(scope.pharmacyId, scope.branchId)
        : db.prepare(`
            SELECT record_id, branch_id, record_json FROM cached_records
            WHERE resource = 'medicines' AND pharmacy_id = ?
              AND branch_id = ''
          `).all(scope.pharmacyId);

      const canonicalId =
        "getMedicines:/medicines:page=1&limit=1000&search=&category=";

      const branchRows = scope.branchId
        ? cacheRows.filter((row) => row.branch_id === scope.branchId)
        : cacheRows;

      const hasBranchCanonical = branchRows.some(
        (row) => row.record_id === canonicalId
      );

      const scopedCacheRows = scope.branchId && !hasBranchCanonical
        ? cacheRows.filter((row) => row.branch_id === "")
        : branchRows;

      const canonicalRow = scopedCacheRows.find(
        (row) => row.record_id === canonicalId
      );

      if (!canonicalRow) {
        throw new Error(
          "The full medicine cache is unavailable. Connect and refresh medicines before making an offline sale."
        );
      }

      const canonicalRecord = JSON.parse(canonicalRow.record_json);
      const canonicalMedicines = canonicalRecord?.response?.data;

      if (!Array.isArray(canonicalMedicines)) {
        throw new Error("The cached medicine list is invalid. Reconnect and refresh it.");
      }

      const canonicalById = new Map(
        canonicalMedicines.map((medicine) => [
          String(medicine?._id || ""),
          medicine,
        ])
      );

      for (const [medicineId, quantity] of quantities) {
        const medicine = canonicalById.get(medicineId);
        const available = Number(medicine?.quantity);

        if (!medicine || !Number.isFinite(available) || available < quantity) {
          throw new Error(
            `Insufficient cached stock for ${medicine?.name || "a selected medicine"}. Refresh stock before retrying.`
          );
        }
      }

      const updates = [];

      for (const row of scopedCacheRows) {
        const record = JSON.parse(row.record_json);
        const medicines = record?.response?.data;

        if (!Array.isArray(medicines)) continue;

        let changed = false;

        for (const medicine of medicines) {
          const medicineId = String(medicine?._id || "");
          const quantity = quantities.get(medicineId);

          if (!quantity) continue;

          const current = Number(medicine.quantity);
          if (!Number.isFinite(current) || current < quantity) {
            throw new Error(
              `Cached stock is inconsistent for ${medicine.name || "a selected medicine"}. Refresh stock before retrying.`
            );
          }

          medicine.quantity = current - quantity;
          changed = true;
        }

        if (changed) {
          updates.push({
            recordId: row.record_id,
            recordJson: JSON.stringify(record),
          });
        }
      }

      const updateCache = db.prepare(`
        UPDATE cached_records
        SET record_json = ?, updated_at = CURRENT_TIMESTAMP
        WHERE resource = 'medicines' AND record_id = ?
          AND pharmacy_id = ? AND branch_id = ?
      `);

      for (const update of updates) {
        const matchingRow = scopedCacheRows.find(
          (row) => row.record_id === update.recordId
        );
        if (!matchingRow) {
          throw new Error("Could not identify the cached medicine record to update.");
        }
        const branchId = matchingRow.branch_id ?? "";

        updateCache.run(
          update.recordJson,
          update.recordId,
          scope.pharmacyId,
          branchId
        );
      }

      db.prepare(`
        INSERT INTO sync_outbox
          (mutation_id, pharmacy_id, branch_id, user_id, resource,
           operation, payload_json, status)
        VALUES (?, ?, ?, ?, 'sales', 'create', ?, 'pending')
      `).run(
        mutationId,
        scope.pharmacyId,
        scope.branchId,
        scope.userId,
        serialized
      );

      return { success: true, duplicate: false };
    });

    return enqueueSale();
  });

  ipcMain.handle("sales-outbox:list-pending", async (event) => {
    assertTrustedSender(event);
    const scope = await getSessionScope();

    const rows = db.prepare(`
      SELECT mutation_id, payload_json, status, attempts, last_error,
             created_at, updated_at
      FROM sync_outbox
      WHERE pharmacy_id = ? AND user_id = ?
        AND status IN ('pending', 'failed')
      ORDER BY id ASC
    `).all(scope.pharmacyId, scope.userId);

    return rows.map((row) => ({
      mutationId: row.mutation_id,
      payload: JSON.parse(row.payload_json),
      status: row.status,
      attempts: row.attempts,
      lastError: row.last_error,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  });

  ipcMain.handle(
    "sales-outbox:update-status",
    async (event, mutationId, status, errorMessage) => {
      assertTrustedSender(event);
      const scope = await getSessionScope();

      if (
        typeof mutationId !== "string" ||
        !["syncing", "synced", "failed"].includes(status)
      ) {
        throw new Error("Invalid outbox status update");
      }

      const result = db.prepare(`
        UPDATE sync_outbox
        SET status = ?,
            attempts = attempts + CASE WHEN ? = 'syncing' THEN 1 ELSE 0 END,
            last_error = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE mutation_id = ? AND pharmacy_id = ? AND user_id = ?
      `).run(
        status,
        status,
        typeof errorMessage === "string" ? errorMessage.slice(0, 2000) : null,
        mutationId,
        scope.pharmacyId,
        scope.userId
      );

      return { success: true, updated: result.changes === 1 };
    }
  );
}

function registerDatabaseHandlers() {
  ipcMain.handle("database:get-status", (event) => {
    assertTrustedSender(event);

    return {
      connected: Boolean(db && db.open),
      version: db ? db.pragma("user_version", { simple: true }) : 0,
    };
  });

  ipcMain.handle("database:get-metadata", (event, key) => {
    assertTrustedSender(event);

    if (!db || typeof key !== "string" || !key.trim()) {
      throw new Error("Invalid metadata key");
    }

    const row = db
      .prepare("SELECT value FROM app_metadata WHERE key = ?")
      .get(key);

    return row ? row.value : null;
  });

  ipcMain.handle("database:set-metadata", (event, key, value) => {
    assertTrustedSender(event);

    if (
      !db ||
      typeof key !== "string" ||
      !key.trim() ||
      typeof value !== "string"
    ) {
      throw new Error("Invalid metadata");
    }

    db.prepare(`
      INSERT INTO app_metadata (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = CURRENT_TIMESTAMP
    `).run(key, value);

    return { success: true };
  });
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    title: "AfyaDesk",
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: "#f8fafc",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({
    action: "deny",
  }));

  mainWindow.webContents.on("will-navigate", (event, navigationUrl) => {
    if (!isTrustedUrl(navigationUrl)) {
      event.preventDefault();
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  if (isDev) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(APP_FILE);
  }
}

app.whenReady().then(() => {
  db = createDatabase(app.getPath("userData"));
  registerDatabaseHandlers();
  registerOfflineSessionHandlers();
  registerLocalDataHandlers();
  registerSalesOutboxHandlers();

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("before-quit", () => {
  if (db && db.open) {
    db.close();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
