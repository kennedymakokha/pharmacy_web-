const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  isElectron: true,
  platform: process.platform,

  database: {
    getStatus: () => ipcRenderer.invoke("database:get-status"),
    getMetadata: (key) => ipcRenderer.invoke("database:get-metadata", key),
    setMetadata: (key, value) =>
      ipcRenderer.invoke("database:set-metadata", key, value),
  },

  offlineSession: {
    save: (session) => ipcRenderer.invoke("offline-session:save", session),
    get: () => ipcRenderer.invoke("offline-session:get"),
    clear: () => ipcRenderer.invoke("offline-session:clear"),
  },

  localData: {
    saveRecords: (resource, records) =>
      ipcRenderer.invoke("local-data:save-records", resource, records),
    getRecords: (resource) =>
      ipcRenderer.invoke("local-data:get-records", resource),
  },

  salesOutbox: {
    enqueue: (mutationId, payload) =>
      ipcRenderer.invoke("sales-outbox:enqueue", mutationId, payload),
    listPending: () =>
      ipcRenderer.invoke("sales-outbox:list-pending"),
    updateStatus: (mutationId, status, error) =>
      ipcRenderer.invoke("sales-outbox:update-status", mutationId, status, error),
  },
});
