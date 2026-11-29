
import React, { useEffect, useState } from "react";



import { useGetMyPharmacyQuery } from "../../app/services/pharmacyApi";
import Sidebar from "./ Sidebar";
import Topbar from "./ Topbar";

export default function AppLayout({
  currentUser,
  onLogout,
  onNotificationsClick,
  onNavigate,
  children,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data, isLoading } = useGetMyPharmacyQuery();

  const pharmacy = data?.data;
  console.log(pharmacy);

  const primaryColor =
    pharmacy?.branding?.primaryColor || "#16833a";

  const secondaryColor =
    pharmacy?.branding?.secondaryColor || "#12366a";

  useEffect(() => {
    if (!pharmacy) return;

    const root = document.documentElement;

    root.style.setProperty("--pharmacy-primary", primaryColor);
    root.style.setProperty("--pharmacy-secondary", secondaryColor);

    document.title = pharmacy.name
      ? `${pharmacy.name} | Pharmacy Management`
      : "Pharmacy Management System";

    // Update browser favicon when configured.
    if (pharmacy.branding?.favicon) {
      let favicon = document.querySelector(
        "link[rel~='icon']"
      );

      if (!favicon) {
        favicon = document.createElement("link");
        favicon.rel = "icon";
        document.head.appendChild(favicon);
      }

      favicon.href = pharmacy.branding.favicon;
    }
  }, [pharmacy, primaryColor, secondaryColor]);

  const closeMobile = () => {
    setMobileOpen(false);
  };

  return (
    <div
      className={`app-shell ${
        collapsed ? "sidebar-is-collapsed" : ""
      }`}
      style={{
        "--pharmacy-primary": primaryColor,
        "--pharmacy-secondary": secondaryColor,
      }}
    >
      <Sidebar
        currentUser={currentUser}
        pharmacy={pharmacy}
        pharmacyLoading={isLoading}
        collapsed={collapsed}
        onToggleCollapse={() =>
          setCollapsed((value) => !value)
        }
        onLogout={onLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={closeMobile}
        onNavigate={() => {
          closeMobile();
          onNavigate?.();
        }}
      />

      <main className="main">
        <Topbar
          currentUser={currentUser}
          pharmacy={pharmacy}
          onMenuClick={() => setMobileOpen(true)}
          onNotificationsClick={onNotificationsClick}
        />

        {children}
      </main>
    </div>
  );
}
