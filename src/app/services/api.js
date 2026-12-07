import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: (headers, { getState }) => {
    const auth = getState()?.auth;
    const token = auth?.offline ? null : auth?.token;

    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

const CACHE_RESOURCES = {
  getMedicines: "medicines",
  getCustomers: "customers",
  getCategories: "categories",
  getSales: "sales",
  getPurchases: "purchases",
  getSuppliers: "suppliers",
  getPrescriptions: "prescriptions",
};

const getCacheId = (endpoint, args) => {
  const request = typeof args === "string" ? { url: args } : args || {};
  const params = new URLSearchParams(request.params || {}).toString();
  return `${endpoint}:${request.url || ""}:${params}`;
};

const baseQuery = async (args, api, extraOptions) => {
  const resource = CACHE_RESOURCES[api.endpoint];
  const isGet = typeof args === "string" || (args?.method || "GET").toUpperCase() === "GET";
  const desktop = window.desktop;
  const offline = Boolean(api.getState()?.auth?.offline);

  let cacheId;

  if (resource && isGet && desktop?.isElectron) {
    cacheId = getCacheId(api.endpoint, args);

    if (offline) {
      try {
        const records = await desktop.localData.getRecords(resource);
        const cached = records.find((record) => record._id === cacheId);

        if (cached) return { data: cached.response };
      } catch (error) {
        return {
          error: {
            status: "CUSTOM_ERROR",
            error: error?.message || "Unable to read the offline medicine cache.",
          },
        };
      }

      return {
        error: {
          status: "CUSTOM_ERROR",
          error: "No cached medicines are available. Connect to the internet and refresh the medicine list.",
        },
      };
    }
  }

  const result = await rawBaseQuery(args, api, extraOptions);

  if (resource && isGet && desktop?.isElectron && cacheId) {
    if (result.data !== undefined) {
      try {
        await desktop.localData.saveRecords(resource, [
          { _id: cacheId, response: result.data },
        ]);
      } catch (error) {
        console.warn("Could not update the local medicine cache:", error);
      }
    } else if (
      result.error?.status === "FETCH_ERROR" ||
      result.error?.status === "TIMEOUT_ERROR"
    ) {
      try {
        const records = await desktop.localData.getRecords(resource);
        const cached = records.find((record) => record._id === cacheId);

        if (cached) return { data: cached.response };
      } catch (error) {
        console.warn("Could not read the local medicine cache:", error);
      }
    }
  }

  return result;
};

export const api = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: [
    "Category",
    "Medicine",
    "Sale",
    "Purchase",
    "Inventory",
    "Customer",
    "Supplier",
    "Prescription",
    "Pharmacy",
    "User",
    "Role",
  ],
  endpoints: () => ({}),
});
