import React, { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  Settings,
  LayoutDashboard,
  Bell,
} from "lucide-react";
// @ts-ignore CSS is handled by the bundler and has no TypeScript declarations.
import "./PlatformAdminLayout.css";

interface PlatformAdminLayoutProps {
  userName?: string;
  userEmail?: string;
  onLogout: () => void;
}

const PlatformAdminLayout = ({
  userName = "Platform Administrator",
  userEmail = "",
  onLogout,
}: PlatformAdminLayoutProps) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();

  const pageTitle = location.pathname.startsWith("/pharmacies")
    ? "Pharmacy Management"
    : "Platform Administration";

  const initials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const closeMobileMenu = () => setMobileOpen(false);

  return (
    <div
      className={`platform-admin ${
        collapsed ? "sidebar-collapsed" : ""
      } ${mobileOpen ? "mobile-sidebar-open" : ""}`}
    >
      {mobileOpen && (
        <button
          type="button"
          className="platform-mobile-overlay"
          onClick={closeMobileMenu}
          aria-label="Close navigation"
        />
      )}

      {/* SIDEBAR */}
      <aside className="platform-sidebar">
        <div className="platform-brand">
          <div className="platform-brand-icon">
            <ShieldCheck size={23} />
          </div>

          {!collapsed && (
            <div className="platform-brand-text">
              <strong>Medicare</strong>
              <span>PLATFORM ADMIN</span>
            </div>
          )}

          <button
            type="button"
            className="platform-mobile-close"
            onClick={closeMobileMenu}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <div className="platform-sidebar-content">
          {!collapsed && <div className="platform-nav-label">WORKSPACE</div>}

          <nav className="platform-nav">
            <NavLink
              to="/pharmacies"
              end
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                `platform-nav-link ${isActive ? "active" : ""}`
              }
              title="Pharmacies"
            >
              <Building2 size={19} />
              {!collapsed && <span>Pharmacies</span>}
            </NavLink>

            {/* Add more platform-wide links here as their pages are built. */}
          </nav>

          {!collapsed && (
            <div className="platform-sidebar-info">
              <div className="platform-info-icon">
                <ShieldCheck size={18} />
              </div>
              <strong>Platform access</strong>
              <p>Manage pharmacies and platform-wide administration.</p>
            </div>
          )}
        </div>

        <div className="platform-sidebar-bottom">
          <NavLink
            to="/platform/settings"
            className={({ isActive }) =>
              `platform-nav-link ${isActive ? "active" : ""}`
            }
            title="Platform settings"
            onClick={closeMobileMenu}
          >
            <Settings size={19} />
            {!collapsed && <span>Settings</span>}
          </NavLink>

          <button
            type="button"
            className="platform-collapse-button"
            onClick={() => setCollapsed((value) => !value)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight size={17} />
            ) : (
              <>
                <ChevronLeft size={17} />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="platform-main">
        <header className="platform-header">
          <div className="platform-header-left">
            <button
              type="button"
              className="platform-menu-button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div className="platform-header-heading">
              <div className="platform-breadcrumb">
                <span>Platform</span>
                <ChevronRight size={13} />
                <strong>{pageTitle}</strong>
              </div>

              <h1>{pageTitle}</h1>
            </div>
          </div>

          <div className="platform-header-right">
            <div className="platform-admin-status">
              <span className="platform-status-dot" />
              Platform administrator
            </div>

            <div className="platform-header-divider" />

            <div className="platform-profile">
              <div className="platform-avatar">{initials || "PA"}</div>

              <div className="platform-profile-details">
                <strong>{userName}</strong>
                <span>{userEmail || "Administrator"}</span>
              </div>
            </div>

            <button
              type="button"
              className="platform-logout-button"
              onClick={onLogout}
              title="Sign out"
            >
              <LogOut size={17} />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="platform-content">
          <Outlet />
        </main>

        <footer className="platform-footer">
          <span>Medicare Platform Administration</span>
          <span>Restricted administrative workspace</span>
        </footer>
      </div>
    </div>
  );
};

export default PlatformAdminLayout;
