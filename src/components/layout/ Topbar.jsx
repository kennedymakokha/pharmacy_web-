
import React from "react";
import {
  Bell,
  ChevronDown,
  Menu,
  UserRound,
} from "lucide-react";

export default function Topbar({
  currentUser,
  pharmacy,
  onMenuClick,
  onNotificationsClick,
}) {
  const pharmacyName = pharmacy?.name || "Pharmacy Management";

  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn mobile-menu"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu size={21} />
      </button>

      <div className="topbar-pharmacy">
        {pharmacy?.logo ? (
          <img
            src={pharmacy.logo}
            alt={`${pharmacyName} logo`}
            className="topbar-pharmacy-logo"
          />
        ) : (
          <div className="topbar-pharmacy-placeholder">
            <span>+</span>
          </div>
        )}

        <div className="topbar-pharmacy-copy">
          <b>{pharmacyName}</b>
          <small>
            {pharmacy?.branding?.tagline ||
              "Pharmacy Management System"}
          </small>
        </div>
      </div>

      <div className="top-spacer" />

      <button
        type="button"
        className="icon-btn notification"
        onClick={onNotificationsClick}
        aria-label="View inventory notifications"
      >
        <Bell size={19} />
        <i>3</i>
      </button>

      <div className="profile">
        <div className="avatar">
          <UserRound size={20} />
        </div>

        <div className="profile-copy">
          <b>{currentUser?.name || "Pharmacy User"}</b>
          <small>{currentUser?.role || "Staff"}</small>
        </div>

        <ChevronDown size={15} />
      </div>
    </header>
  );
}
