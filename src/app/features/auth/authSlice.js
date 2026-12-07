import { createSlice } from "@reduxjs/toolkit";

const getStoredAuth = () => {
  try {
    const stored =
      localStorage.getItem("pharmacy_auth") ||
      sessionStorage.getItem("pharmacy_auth");

    if (!stored) return null;

    const parsed = JSON.parse(stored);

    if (
      !parsed.token ||
      !parsed.exp ||
      parsed.exp * 1000 <= Date.now()
    ) {
      localStorage.removeItem("pharmacy_auth");
      sessionStorage.removeItem("pharmacy_auth");
      return null;
    }

    return parsed;
  } catch {
    localStorage.removeItem("pharmacy_auth");
    sessionStorage.removeItem("pharmacy_auth");
    return null;
  }
};

const authSlice = createSlice({
  name: "auth",
  initialState: getStoredAuth(),

  reducers: {
    setCredentials: (state, action) => action.payload,

    setOfflineCredentials: (state, action) => ({
      offline: true,
      user: action.payload.user,
      pharmacy: action.payload.pharmacy,
      branch: action.payload.branch || null,
      lastOnlineLoginAt: action.payload.lastOnlineLoginAt,
      offlineExpiresAt: action.payload.offlineExpiresAt,
    }),

    logout: () => null,
  },
});

export const {
  setCredentials,
  setOfflineCredentials,
  logout,
} = authSlice.actions;

export const selectCurrentUser = (state) =>
  state.auth?.user || null;

export const selectToken = (state) =>
  state.auth?.offline ? null : state.auth?.token || null;

export const selectIsOffline = (state) =>
  Boolean(state.auth?.offline);

export const selectIsAuthenticated = (state) => {
  const auth = state.auth;

  if (auth?.offline) {
    return Boolean(auth.user && auth.pharmacy);
  }

  return Boolean(
    auth?.token &&
    auth?.exp &&
    auth.exp * 1000 > Date.now()
  );
};

export default authSlice.reducer;
