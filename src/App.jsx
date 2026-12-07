import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  BrowserRouter,
  HashRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { Check, LogOut } from "lucide-react";

import AppLayout from "./components/layout/AppLayout";
import PageHeader from "./components/layout/PageHeader";

import "./styles.css";
import "./layout-sidebar.css";

// Authentication
import { logout, selectIsAuthenticated, setOfflineCredentials } from "./app/features/auth/authSlice";

import { api } from "./app/services/api";
import { medicineApi } from "./app/services/medicineApi";
import { categoryApi } from "./app/services/categoryApi";
import { customerApi } from "./app/services/customerApi";
import { saleApi } from "./app/services/saleApi";
import { purchaseApi } from "./app/services/purchaseApi";
import { supplierApi } from "./app/services/supplierApi";
import { prescriptionApi } from "./app/services/prescriptionApi";

// Shared permissions
import { PAGE_PERMISSIONS, isAdmin, canAccessPage } from "./app/permissions";

// Pages
import Login from "./pages/Auth/Login";
import Forbidden from "./pages/Auth/Forbidden";

import CategoriesPage from "./pages/Categories/Categories";
import MedicinesPage from "./pages/Medicines/Medicines";
import Dashboard from "./pages/Dashboard/Dashboard";
import SalesPage from "./pages/Sales/Sales";
import PurchasesPage from "./pages/Purchases/Purchases";
import InventoryPage from "./pages/Inventory/Inventory";
import CustomersPage from "./pages/Customers/Customers";
import SuppliersPage from "./pages/Suppliers/Suppliers";
import PrescriptionsPage from "./pages/Prescriptions/Prescriptions";
import ReportsPage from "./pages/Reports/Reports";
import UsersPage from "./pages/Users/Users";
import SettingsPage from "./pages/Settings/Settings";
import ConfigurationsPage from "./pages/Configurations/Configurations";
import RolesPage from "./pages/Roles/Roles";
import PlatformAdminLayout from "./layouts/PlatformAdminLayout";
// Platform pages
import PharmaciesPage from "./pages/platform/PharmaciesPage";
import PharmacyRegisterPage from "./pages/platform/PharmacyRegisterPage";
import PharmacyDetailsPage from "./pages/platform/PharmacyDetailsPage";
// --------------------------------------------------
// PAGE ROUTES
// --------------------------------------------------

const pageRoutes = Object.entries(PAGE_PERMISSIONS).map(
  ([permission, page]) => ({
    permission,
    label: page.label,
    path: page.path,
  }),
);

// --------------------------------------------------
// PERMISSION HELPERS
// --------------------------------------------------

function isPlatformAdmin(user) {
  return user?.role === "platform_admin";
}

function getFirstAccessiblePath(user) {
  if (isPlatformAdmin(user)) {
    return "/pharmacies";
  }

  const accessiblePage = pageRoutes.find((page) =>
    canAccessPage(user, page.permission),
  );

  return accessiblePage?.path || "/forbidden";
}

// --------------------------------------------------
// APP
// --------------------------------------------------

function App() {
  const isElectron = Boolean(window.desktop?.isElectron);
  const Router = isElectron ? HashRouter : BrowserRouter;

  return (
    <Router>
      <PharmacyApp />
    </Router>
  );
}

// --------------------------------------------------
// MAIN APPLICATION
// --------------------------------------------------

function PharmacyApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  // ------------------------------------------------
  // AUTHENTICATION
  // ------------------------------------------------

  const isAuthenticated = useSelector(selectIsAuthenticated);
  const auth = useSelector((state) => state.auth);

  const currentUser = useSelector((state) => state.auth?.user || null);

  const adminUser = isAdmin(currentUser);
  const platformAdmin = isPlatformAdmin(currentUser);

  const isLoginPage = location.pathname === "/login";

  // ------------------------------------------------
  // LOCAL STATE
  // ------------------------------------------------

  const [toast, setToast] = useState("");
  const isElectron = Boolean(window.desktop?.isElectron);
  const [authRestoring, setAuthRestoring] = useState(isElectron);
  const [skipOfflineRestore, setSkipOfflineRestore] = useState(false);
  const preloadTokenRef = useRef(null);
  const salesSyncRef = useRef(false);

  useEffect(() => {
    let active = true;

    const restoreOfflineSession = async () => {
      if (!isElectron || isAuthenticated || skipOfflineRestore) {
        setAuthRestoring(false);
        return;
      }

      try {
        const session = await window.desktop.offlineSession.get();

        if (active && session) {
          dispatch(setOfflineCredentials(session));
        }
      } catch (error) {
        console.warn("Offline session restoration failed:", error);
      } finally {
        if (active) {
          setAuthRestoring(false);
        }
      }
    };

    restoreOfflineSession();

    return () => {
      active = false;
    };
  }, [dispatch, isElectron, isAuthenticated, skipOfflineRestore]);
  // AUTOMATIC OFFLINE DATA PRELOAD
  // ------------------------------------------------

  useEffect(() => {
    if (!isElectron || !isAuthenticated || auth?.offline || !auth?.token || platformAdmin) {
      return;
    }

    const tokenKey = auth.token;
    if (preloadTokenRef.current === tokenKey) return;
    preloadTokenRef.current = tokenKey;

    const preloadQueries = [
      [medicineApi.endpoints.getMedicines, { page: 1, limit: 10, search: "" }],
      [medicineApi.endpoints.getMedicines, { page: 1, limit: 1000, search: "", category: "" }],
      [categoryApi.endpoints.getCategories, undefined],
      [customerApi.endpoints.getCustomers, { page: 1, limit: 100, search: "" }],
      [saleApi.endpoints.getSales, { page: 1, limit: 10 }],
      [saleApi.endpoints.getSales, { page: 1, limit: 100 }],
      [purchaseApi.endpoints.getPurchases, { page: 1, limit: 100, search: "", status: "" }],
      [supplierApi.endpoints.getSuppliers, { page: 1, limit: 100, search: "" }],
      [prescriptionApi.endpoints.getPrescriptions, { page: 1, limit: 100, search: "", status: "" }],
    ];

    Promise.allSettled(
      preloadQueries.map(([endpoint, args]) =>
        dispatch(endpoint.initiate(args, {
          forceRefetch: true,
          subscribe: false,
        })).unwrap(),
      ),
    ).then((results) => {
      const successful = results.filter((result) => result.status === "fulfilled").length;
      const failed = results.length - successful;
      console.info(`Offline data preload completed: ${successful}/${results.length} datasets refreshed.`);
      if (failed > 0) console.warn(`${failed} offline datasets could not be refreshed.`);
    });
  }, [auth?.offline, auth?.token, dispatch, isAuthenticated, isElectron, platformAdmin]);

  // OFFLINE SALES SYNCHRONIZATION
  // ------------------------------------------------

  useEffect(() => {
    if (
      !isElectron ||
      !isAuthenticated ||
      auth?.offline ||
      !auth?.token ||
      platformAdmin ||
      !window.desktop?.salesOutbox
    ) {
      return;
    }

    let active = true;

    const syncPendingSales = async () => {
      if (
        !active ||
        salesSyncRef.current ||
        !navigator.onLine
      ) {
        return;
      }

      salesSyncRef.current = true;

      try {
        const pendingSales =
          await window.desktop.salesOutbox.listPending();

        for (const entry of pendingSales) {
          if (!active || !navigator.onLine) break;

          try {
            await window.desktop.salesOutbox.updateStatus(
              entry.mutationId,
              "syncing"
            );

            await dispatch(
              saleApi.endpoints.createSale.initiate({
                ...entry.payload,
                clientMutationId: entry.mutationId,
              })
            ).unwrap();

            await window.desktop.salesOutbox.updateStatus(
              entry.mutationId,
              "synced"
            );

            console.info(
              `Offline sale ${entry.mutationId} synchronized.`
            );
          } catch (error) {
            const message =
              error?.data?.message ||
              error?.error ||
              error?.message ||
              "Sale synchronization failed.";

            await window.desktop.salesOutbox.updateStatus(
              entry.mutationId,
              "failed",
              message
            );

            console.warn(
              `Offline sale ${entry.mutationId} could not synchronize:`,
              message
            );

            if (
              error?.status === "FETCH_ERROR" ||
              error?.status === "TIMEOUT_ERROR" ||
              !navigator.onLine
            ) {
              break;
            }
          }
        }
      } catch (error) {
        console.warn("Could not process the offline sales queue:", error);
      } finally {
        salesSyncRef.current = false;
      }
    };

    const handleOnline = () => {
      syncPendingSales();
    };

    syncPendingSales();
    window.addEventListener("online", handleOnline);

    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
    };
  }, [
    auth?.offline,
    auth?.token,
    dispatch,
    isAuthenticated,
    isElectron,
    platformAdmin,
  ]);

  // NOTIFICATIONS
  // ------------------------------------------------

  function notify(message) {
    setToast(message);

    window.setTimeout(() => {
      setToast("");
    }, 2600);
  }

  // ------------------------------------------------
  // LOGOUT
  // ------------------------------------------------

  async function handleLogout() {
    try {
      if (isElectron) {
        await window.desktop.offlineSession.clear();
      }
    } catch (error) {
      console.warn("Could not clear encrypted offline session:", error);
    }

    localStorage.removeItem("pharmacy_auth");
    sessionStorage.removeItem("pharmacy_auth");

    dispatch(logout());
    dispatch(api.util.resetApiState());

    navigate("/login", { replace: true });
  }

  // Switch users without deleting the encrypted offline session.
  function handleSwitchUser() {
    setSkipOfflineRestore(true);
    localStorage.removeItem("pharmacy_auth");
    sessionStorage.removeItem("pharmacy_auth");

    dispatch(logout());
    dispatch(api.util.resetApiState());

    navigate("/login", { replace: true });
  }

  // ------------------------------------------------
  // PAGE ACCESS
  // ------------------------------------------------

  function protectPage(permission, element) {
    if (!canAccessPage(currentUser, permission)) {
      return <Navigate to={getFirstAccessiblePath(currentUser)} replace />;
    }

    return element;
  }

  // ------------------------------------------------
  // PAGE INFORMATION
  // ------------------------------------------------

  const currentPage =
    location.pathname === "/pharmacies"
      ? "Pharmacies"
      : pageRoutes.find((page) => page.path === location.pathname)?.label ||
        (location.pathname === "/roles" ? "Roles & Permissions" : "Dashboard");

  // ------------------------------------------------
  // NAVIGATION HELPERS
  // ------------------------------------------------

  function setPage(pageName) {
    const target = pageRoutes.find((page) => page.label === pageName);

    if (!target) return;

    if (!canAccessPage(currentUser, target.permission)) {
      notify("You do not have permission to access this page");
      return;
    }

    navigate(target.path);
  }

  // ------------------------------------------------
  // DASHBOARD QUICK ACTIONS
  // ------------------------------------------------

  function openAdd(type) {
    const destinations = {
      medicine: {
        permission: "medicines",
        path: "/medicines",
      },

      order: {
        permission: "purchases",
        path: "/purchases",
      },

      purchase: {
        permission: "purchases",
        path: "/purchases",
      },

      supplier: {
        permission: "suppliers",
        path: "/suppliers",
      },

      prescription: {
        permission: "prescriptions",
        path: "/prescriptions",
      },
    };

    const destination = destinations[type];

    if (!destination) {
      notify("This action is not available");
      return;
    }

    if (!canAccessPage(currentUser, destination.permission)) {
      notify("You do not have permission to access this page");
      return;
    }

    navigate(destination.path);
  }

  // ------------------------------------------------
  // AUTHENTICATION GUARDS
  // ------------------------------------------------

  if (authRestoring) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Checking secure pharmacy session...
      </div>
    );
  }

  if (!isAuthenticated) {
    if (isLoginPage) {
      return <Login />;
    }

    return <Navigate to="/login" replace />;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (isLoginPage) {
    return <Navigate to={getFirstAccessiblePath(currentUser)} replace />;
  }

  // ------------------------------------------------
  // FORBIDDEN PAGE
  // ------------------------------------------------

  if (location.pathname === "/forbidden") {
    return <Forbidden />;
  }

  // ------------------------------------------------
  // PLATFORM ADMIN APPLICATION
  // ------------------------------------------------

  if (isPlatformAdmin(currentUser)) {
    return (
      <Routes>
        <Route
          element={
            <PlatformAdminLayout
              userName={currentUser.name}
              userEmail={currentUser.email}
              onLogout={handleLogout}
            />
          }
        >
          <Route path="/pharmacies" element={<PharmaciesPage />} />

          <Route
            path="/pharmacies/register"
            element={<PharmacyRegisterPage />}
          />
          <Route path="/pharmacies/:uuid" element={<PharmacyDetailsPage />} />

          <Route path="*" element={<Navigate to="/pharmacies" replace />} />
        </Route>
      </Routes>
    );
  }

  // ------------------------------------------------
  // TENANT USER ACCESS
  // ------------------------------------------------

  const hasAnyPageAccess = pageRoutes.some((page) =>
    canAccessPage(currentUser, page.permission),
  );

  if (!hasAnyPageAccess) {
    return <Forbidden />;
  }

  // ------------------------------------------------
  // TENANT APPLICATION LAYOUT
  // ------------------------------------------------

  return (
    <>
      <AppLayout
        currentUser={currentUser}
        onLogout={handleLogout}
        onSwitchUser={handleSwitchUser}
        onNotificationsClick={() => {
          if (canAccessPage(currentUser, "inventory")) {
            navigate("/inventory");
          } else {
            notify("You do not have permission to access inventory");
          }
        }}
        onNavigate={() => {}}
      >
        <section className="content">
          <PageHeader
            title={currentPage}
            subtitle={pageSubtitle(currentPage)}
          />

          <Routes>
            {/* DASHBOARD */}
            <Route
              path="/dashboard"
              element={protectPage(
                "dashboard",
                <Dashboard setPage={setPage} openAdd={openAdd} />,
              )}
            />

            {/* MEDICINES */}
            <Route
              path="/medicines"
              element={protectPage("medicines", <MedicinesPage />)}
            />

            {/* CATEGORIES */}
            <Route
              path="/categories"
              element={protectPage("categories", <CategoriesPage />)}
            />

            {/* SALES */}
            <Route
              path="/sales"
              element={protectPage("sales", <SalesPage />)}
            />

            {/* PURCHASES */}
            <Route
              path="/purchases"
              element={protectPage("purchases", <PurchasesPage />)}
            />

            {/* INVENTORY */}
            <Route
              path="/inventory"
              element={protectPage("inventory", <InventoryPage />)}
            />

            {/* CUSTOMERS */}
            <Route
              path="/customers"
              element={protectPage("customers", <CustomersPage />)}
            />

            {/* SUPPLIERS */}
            <Route
              path="/suppliers"
              element={protectPage("suppliers", <SuppliersPage />)}
            />

            {/* PRESCRIPTIONS */}
            <Route
              path="/prescriptions"
              element={protectPage("prescriptions", <PrescriptionsPage />)}
            />

            {/* ROLES & PERMISSIONS */}
            <Route
              path="/roles"
              element={
                adminUser ? (
                  <RolesPage />
                ) : (
                  <Navigate to={getFirstAccessiblePath(currentUser)} replace />
                )
              }
            />

            {/* REPORTS */}
            <Route
              path="/reports"
              element={protectPage("reports", <ReportsPage />)}
            />

            {/* STAFF & USERS */}
            <Route
              path="/users"
              element={protectPage("users", <UsersPage />)}
            />

            {/* SETTINGS */}
            <Route
              path="/settings"
              element={protectPage(
                "settings",
                <SettingsPage notify={notify} />,
              )}
            />

            {/* CONFIGURATIONS */}
            <Route
              path="/configurations"
              element={protectPage(
                "configurations",
                <ConfigurationsPage notify={notify} />,
              )}
            />

            {/* PLATFORM ROUTE IS NOT AVAILABLE TO TENANTS */}
            <Route
              path="/pharmacies/*"
              element={<Navigate to="/forbidden" replace />}
            />

            {/* DEFAULT ROUTES */}
            <Route
              path="/"
              element={
                <Navigate to={getFirstAccessiblePath(currentUser)} replace />
              }
            />

            <Route
              path="*"
              element={
                <Navigate to={getFirstAccessiblePath(currentUser)} replace />
              }
            />
          </Routes>
        </section>
      </AppLayout>

      {/* TOAST */}
      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </>
  );
}

// --------------------------------------------------
// PAGE SUBTITLES
// --------------------------------------------------

function pageSubtitle(page) {
  return (
    {
      Dashboard: "Welcome back. Here's what's happening at the pharmacy today.",

      Medicines: "Register, search and maintain medicine records.",

      Categories: "Organise medicines into searchable categories.",

      Sales: "Process customer purchases and generate receipts.",

      Purchases: "Create supplier orders and record received stock.",

      Inventory: "Monitor stock quantities, batches and expiry dates.",

      Customers: "Maintain customer details and purchase history.",

      Suppliers: "Manage supplier contact details and relationships.",

      Prescriptions: "Record and verify prescriptions before dispensing.",

      Reports: "Review pharmacy performance and export reports.",

      "Staff & Users": "Manage staff accounts and assign system roles.",

      "Roles & Permissions":
        "Create staff roles and control access to pharmacy system pages.",

      Settings: "Configure pharmacy information and system preferences.",
      Configurations: "Manage printer connections, setup and downloads.",

      Pharmacies: "Register and manage pharmacies across the platform.",
    }[page] || ""
  );
}

export default App;
