import React, { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  Users,
  Search,
  Check,
  X,
  Lock,
  Save,
  CheckSquare,
  Square,
  KeyRound,
  UserRound,
  LayoutDashboard,
  Pill,
  ShoppingCart,
  Package,
  FileBarChart,
  Settings,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  useGetRolesQuery,
  useUpdateRolePermissionsMutation,
} from "../../app/services/roleApi";

import "./roles.css";

// Permission keys must match the backend ROLE_CATALOG.
const permissionGroups = [
  {
    title: "General",
    description: "Access to the pharmacy overview.",
    permissions: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Medicine Management",
    description: "Manage medicines and their categories.",
    permissions: [
      { key: "medicines", label: "Medicines", icon: Pill },
      { key: "categories", label: "Categories", icon: Package },
    ],
  },
  {
    title: "Sales & Customers",
    description: "Control sales workspace, history and cart adjustments.",
    permissions: [
      { key: "sales", label: "Create and process sales", icon: ShoppingCart },
      { key: "sales.history", label: "View sales history", icon: FileBarChart },
      {
        key: "sales.adjust_item",
        label: "Edit cart quantity and apply discounts (max 15%)",
        icon: Settings,
      },
      { key: "customers", label: "Customers", icon: Users },
      { key: "prescriptions", label: "Prescriptions", icon: FileBarChart },
    ],
  },
  {
    title: "Stock & Suppliers",
    description: "Manage stock, purchases and suppliers.",
    permissions: [
      { key: "inventory", label: "Inventory", icon: Package },
      { key: "purchases", label: "Purchases", icon: ShoppingCart },
      { key: "suppliers", label: "Suppliers", icon: Users },
    ],
  },
  {
    title: "Administration",
    description: "Access reports and system administration.",
    permissions: [
      { key: "reports", label: "Reports", icon: FileBarChart },
      { key: "users", label: "Staff & Users", icon: UserRound },
      { key: "roles", label: "Roles & Permissions", icon: ShieldCheck },
      { key: "settings", label: "Settings", icon: Settings },
      { key: "configurations", label: "Configurations", icon: Settings },
    ],
  },
];

const ALL_PERMISSIONS = permissionGroups.flatMap((group) =>
  group.permissions.map((permission) => permission.key)
);

const SUPPORTED_ROLE_KEYS = new Set(["admin", "pharmacist", "sales_representative"]);

const isAdministrator = (role) => role?.key === "admin";

export default function RolesPage() {
  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetRolesQuery();

  const [
    updateRolePermissions,
    { isLoading: isSaving },
  ] = useUpdateRolePermissionsMutation();

  const roles = useMemo(
    () =>
      (data?.roles || data?.permissions || []).filter((role) =>
        SUPPORTED_ROLE_KEYS.has(role.key)
      ),
    [data]
  );

  const [selectedRoleId, setSelectedRoleId] = useState("pharmacist");
  const [permissions, setPermissions] = useState([]);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [saveError, setSaveError] = useState("");

  const selectedRole = useMemo(
    () => roles.find((role) => role.key === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const filteredRoles = useMemo(
    () =>
      roles.filter((role) =>
        role.label.toLowerCase().includes(search.toLowerCase())
      ),
    [roles, search]
  );

  const adminRole = isAdministrator(selectedRole);

  useEffect(() => {
    if (!roles.length) return;

    const selectedExists = roles.some(
      (role) => role.key === selectedRoleId
    );

    if (!selectedExists) {
      const preferredRole =
        roles.find((role) => role.key === "pharmacist") || roles[0];

      setSelectedRoleId(preferredRole.key);
    }
  }, [roles, selectedRoleId]);

  useEffect(() => {
    if (!selectedRole) return;

    setPermissions(
      adminRole
        ? [...ALL_PERMISSIONS]
        : [...(selectedRole.permissions || [])]
    );

    setSaveError("");
  }, [selectedRole, adminRole]);

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  function togglePermission(permission) {
    if (adminRole || isSaving) return;

    setPermissions((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission]
    );

    setSaveError("");
  }

  function toggleGroup(group) {
    if (adminRole || isSaving) return;

    const groupPermissions = group.permissions.map(
      (permission) => permission.key
    );

    const allSelected = groupPermissions.every((permission) =>
      permissions.includes(permission)
    );

    setPermissions((current) =>
      allSelected
        ? current.filter(
            (permission) => !groupPermissions.includes(permission)
          )
        : [...new Set([...current, ...groupPermissions])]
    );

    setSaveError("");
  }

  function selectAllPermissions() {
    if (adminRole || isSaving) return;
    setPermissions([...ALL_PERMISSIONS]);
    setSaveError("");
  }

  function clearAllPermissions() {
    if (adminRole || isSaving) return;
    setPermissions([]);
    setSaveError("");
  }

  async function saveRole() {
    if (!selectedRole || adminRole || isSaving) return;

    setSaveError("");

    try {
      await updateRolePermissions({
        roleKey: selectedRole.key,
        permissions: [...new Set(permissions)],
      }).unwrap();

      notify(`${selectedRole.label} permissions saved successfully.`);
    } catch (saveRequestError) {
      const message =
        saveRequestError?.data?.message ||
        saveRequestError?.error ||
        "Unable to save role permissions.";

      setSaveError(message);
    }
  }

  function groupIsSelected(group) {
    return group.permissions.every((permission) =>
      permissions.includes(permission.key)
    );
  }

  if (isLoading) {
    return (
      <div className="roles-page">
        <div className="roles-loading">
          <RefreshCw size={20} className="roles-spin" />
          <span>Loading pharmacy roles and permissions...</span>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="roles-page">
        <div className="roles-error">
          <AlertCircle size={21} />
          <div>
            <strong>Unable to load role permissions</strong>
            <p>
              {error?.data?.message ||
                error?.error ||
                "Check your connection and try again."}
            </p>
            <button
              type="button"
              className="roles-primary-btn"
              onClick={refetch}
            >
              <RefreshCw size={16} />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedRole) {
    return (
      <div className="roles-page">
        <div className="roles-error">
          <AlertCircle size={21} />
          <div>
            <strong>No supported roles were returned</strong>
            <p>
              The backend did not return any pharmacy roles.
              Refresh the page or contact your system administrator.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="roles-page">
      <div className="roles-intro">
        <div>
          <div className="roles-eyebrow">
            <ShieldCheck size={16} />
            ACCESS CONTROL
          </div>

          <h2>Roles & Permissions</h2>

          <p>
            Configure what each supported staff role can access
            within your pharmacy.
          </p>
        </div>
      </div>

      <div className="roles-stats">
        <div className="roles-stat-card">
          <div className="roles-stat-icon blue">
            <ShieldCheck size={20} />
          </div>
          <div>
            <span>Supported roles</span>
            <strong>{roles.length}</strong>
          </div>
        </div>

        <div className="roles-stat-card">
          <div className="roles-stat-icon green">
            <KeyRound size={20} />
          </div>
          <div>
            <span>Available permissions</span>
            <strong>{ALL_PERMISSIONS.length}</strong>
          </div>
        </div>

        <div className="roles-stat-card">
          <div className="roles-stat-icon orange">
            <Users size={20} />
          </div>
          <div>
            <span>Editable roles</span>
            <strong>
              {roles.filter((role) => !isAdministrator(role)).length}
            </strong>
          </div>
        </div>
      </div>

      <div className="roles-workspace">
        <aside className="roles-list-panel">
          <div className="roles-list-heading">
            <div>
              <h3>Supported roles</h3>
              <span>{roles.length} available roles</span>
            </div>
          </div>

          <div className="roles-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search roles..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="roles-list">
            {filteredRoles.map((role) => {
              const active = selectedRoleId === role.key;
              const isAdmin = isAdministrator(role);

              return (
                <button
                  type="button"
                  key={role.key}
                  className={`role-list-item ${active ? "selected" : ""}`}
                  onClick={() => setSelectedRoleId(role.key)}
                >
                  <div className="role-avatar">
                    {isAdmin ? (
                      <ShieldCheck size={20} />
                    ) : (
                      <UserRound size={20} />
                    )}
                  </div>

                  <div className="role-list-info">
                    <strong>{role.label}</strong>
                    <span>
                      {isAdmin
                        ? "Full system access"
                        : `${(role.permissions || []).length} permissions`}
                    </span>
                  </div>

                  {active && (
                    <span className="role-selected-indicator">
                      <Check size={15} />
                    </span>
                  )}
                </button>
              );
            })}

            {filteredRoles.length === 0 && (
              <div className="roles-empty">No roles found.</div>
            )}
          </div>
        </aside>

        <section className="roles-editor">
          <div className="roles-editor-header">
            <div className="roles-editor-title">
              <div className="role-avatar large">
                {adminRole ? (
                  <ShieldCheck size={23} />
                ) : (
                  <UserRound size={23} />
                )}
              </div>

              <div>
                <div className="roles-title-line">
                  <h3>{selectedRole.label}</h3>
                  <span className="role-system-badge">
                    System role
                  </span>
                </div>

                <p>
                  {selectedRole.description ||
                    "Configure permissions for this role."}
                </p>
              </div>
            </div>
          </div>

          {adminRole && (
            <div className="roles-admin-notice">
              <Lock size={18} />
              <div>
                <strong>Administrator has full access</strong>
                <p>
                  Administrator permissions are fixed and cannot
                  be restricted. This role always retains full access.
                </p>
              </div>
            </div>
          )}

          <div className="permissions-heading">
            <div>
              <h3>Permissions</h3>
              <p>
                Select the pages and actions this role is allowed to use.
              </p>
            </div>

            <span className="permission-count">
              {adminRole ? ALL_PERMISSIONS.length : permissions.length}
              {" / "}
              {ALL_PERMISSIONS.length} selected
            </span>
          </div>

          {!adminRole && (
            <div className="permissions-toolbar">
              <button
                type="button"
                onClick={selectAllPermissions}
                disabled={isSaving}
              >
                <CheckSquare size={16} />
                Select all
              </button>

              <button
                type="button"
                onClick={clearAllPermissions}
                disabled={isSaving}
              >
                <Square size={16} />
                Clear all
              </button>
            </div>
          )}

          <div className="permission-groups">
            {permissionGroups.map((group) => {
              const allSelected =
                adminRole || groupIsSelected(group);

              return (
                <div className="permission-group" key={group.title}>
                  <div className="permission-group-heading">
                    <div>
                      <h4>{group.title}</h4>
                      <p>{group.description}</p>
                    </div>

                    {!adminRole && (
                      <button
                        type="button"
                        className={`permission-select-group ${
                          allSelected ? "active" : ""
                        }`}
                        onClick={() => toggleGroup(group)}
                        disabled={isSaving}
                      >
                        {allSelected ? "Clear group" : "Select group"}
                      </button>
                    )}
                  </div>

                  <div className="permission-options">
                    {group.permissions.map((permission) => {
                      const Icon = permission.icon;
                      const checked =
                        adminRole ||
                        permissions.includes(permission.key);

                      return (
                        <label
                          key={permission.key}
                          className={`permission-option ${
                            checked ? "checked" : ""
                          } ${adminRole ? "locked" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={adminRole || isSaving}
                            onChange={() =>
                              togglePermission(permission.key)
                            }
                          />

                          <span className="permission-checkbox">
                            {checked && <Check size={13} />}
                          </span>

                          <span className="permission-option-icon">
                            <Icon size={17} />
                          </span>

                          <span className="permission-option-label">
                            {permission.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {saveError && (
            <div className="roles-save-error">
              <AlertCircle size={17} />
              <span>{saveError}</span>
            </div>
          )}

          <div className="roles-editor-footer">
            <div className="roles-footer-info">
              <ShieldCheck size={17} />
              <span>
                {adminRole
                  ? "Administrator access is permanently enabled."
                  : "Changes are saved to this pharmacy and apply to users assigned to this role."}
                {isFetching && !isSaving ? " Refreshing..." : ""}
              </span>
            </div>

            <button
              type="button"
              className="roles-primary-btn"
              onClick={saveRole}
              disabled={adminRole || isSaving}
            >
              {isSaving ? (
                <RefreshCw size={17} className="roles-spin" />
              ) : (
                <Save size={17} />
              )}
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </section>
      </div>

      {toast && (
        <div className="roles-toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
