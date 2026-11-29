import React, { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Users,
  Store,
  UserCheck,
  UserX,
  CalendarDays,
  ShieldCheck,
  RefreshCw,
  Search,
  ChevronRight,
  Palette,
  Hash,
  AlertCircle,
} from "lucide-react";

import { useGetPharmacyByUuidQuery } from "../../app/services/pharmacyApi";
// @ts-expect-error CSS imports are handled by the Vite bundler.
import "./PharmacyDetailsPage.css";

type Tab = "overview" | "branches" | "staff";

const formatDate = (value?: string) => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getInitials = (name?: string) => {
  if (!name) return "PH";

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
};

const formatRole = (role: string) =>
  role.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function PharmacyDetailsPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [staffSearch, setStaffSearch] = useState("");
  const [staffRole, setStaffRole] = useState("all");

  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetPharmacyByUuidQuery(uuid || "", {
      skip: !uuid,
    });

  const pharmacy = data?.data.pharmacy;
  const branches = data?.data.branches || [];
  const staff = data?.data.staff || [];
  const statistics = data?.data.statistics;

  const filteredStaff = useMemo(() => {
    return staff.filter((member) => {
      const matchesSearch =
        !staffSearch ||
        member.name.toLowerCase().includes(staffSearch.toLowerCase()) ||
        member.username.toLowerCase().includes(staffSearch.toLowerCase()) ||
        member.phone_number.includes(staffSearch) ||
        member.email?.toLowerCase().includes(staffSearch.toLowerCase());

      const matchesRole = staffRole === "all" || member.role === staffRole;

      return matchesSearch && matchesRole;
    });
  }, [staff, staffSearch, staffRole]);

  const roles = useMemo(
    () => [...new Set(staff.map((member) => member.role))],
    [staff],
  );

  if (isLoading) {
    return (
      <div className="pharmacy-details-loading">
        <RefreshCw className="spin" size={28} />
        <p>Loading pharmacy details...</p>
      </div>
    );
  }

  if (isError || !pharmacy) {
    const message =
      (error as any)?.data?.message || "Unable to load pharmacy details.";

    return (
      <div className="pharmacy-details-page">
        <button
          className="pd-back-button"
          onClick={() => navigate("/pharmacies")}
        >
          <ArrowLeft size={17} />
          Back to pharmacies
        </button>

        <div className="pd-error-state">
          <AlertCircle size={35} />
          <h2>Unable to load pharmacy</h2>
          <p>{message}</p>

          <button onClick={() => refetch()}>
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pharmacy-details-page">
      {/* PAGE HEADER */}
      <div className="pd-page-header">
        <div>
          <button
            className="pd-back-button"
            onClick={() => navigate("/pharmacies")}
          >
            <ArrowLeft size={17} />
            Back to pharmacies
          </button>

          <div className="pd-breadcrumb">
            <span>Pharmacies</span>
            <ChevronRight size={14} />
            <strong>Pharmacy details</strong>
          </div>
        </div>

        <button
          className="pd-refresh-button"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw size={16} className={isFetching ? "spin" : ""} />
          Refresh
        </button>
      </div>

      {/* PHARMACY PROFILE */}
      <section className="pd-profile-card">
        <div
          className="pd-profile-logo"
          style={{
            backgroundColor: pharmacy.branding?.primaryColor || "#2563eb",
          }}
        >
          {pharmacy.logo ? (
            <img src={pharmacy.logo} alt={pharmacy.name} />
          ) : (
            getInitials(pharmacy.name)
          )}
        </div>

        <div className="pd-profile-info">
          <div className="pd-profile-title">
            <h1>{pharmacy.name}</h1>

            <span
              className={`pd-status ${
                pharmacy.isActive ? "active" : "inactive"
              }`}
            >
              {pharmacy.isActive ? "Active" : "Inactive"}
            </span>
          </div>

          <p>{pharmacy.address || "No address provided"}</p>

          <div className="pd-profile-meta">
            <span>
              <Hash size={14} />
              {pharmacy.uuid}
            </span>

            <span>
              <CalendarDays size={14} />
              Registered {formatDate(pharmacy.createdAt)}
            </span>
          </div>
        </div>
      </section>

      {/* STATISTICS */}
      <div className="pd-stats-grid">
        <div className="pd-stat-card">
          <div className="pd-stat-icon blue">
            <Store size={21} />
          </div>
          <div>
            <span>Total branches</span>
            <strong>{statistics?.totalBranches ?? branches.length}</strong>
          </div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-icon purple">
            <Users size={21} />
          </div>
          <div>
            <span>Total staff</span>
            <strong>{statistics?.totalStaff ?? staff.length}</strong>
          </div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-icon green">
            <UserCheck size={21} />
          </div>
          <div>
            <span>Active staff</span>
            <strong>{statistics?.activeStaff ?? 0}</strong>
          </div>
        </div>

        <div className="pd-stat-card">
          <div className="pd-stat-icon orange">
            <UserX size={21} />
          </div>
          <div>
            <span>Inactive staff</span>
            <strong>{statistics?.inactiveStaff ?? 0}</strong>
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="pd-tabs">
        <button
          className={activeTab === "overview" ? "active" : ""}
          onClick={() => setActiveTab("overview")}
        >
          <Building2 size={16} />
          Overview
        </button>

        <button
          className={activeTab === "branches" ? "active" : ""}
          onClick={() => setActiveTab("branches")}
        >
          <Store size={16} />
          Branches
          <span>{branches.length}</span>
        </button>

        <button
          className={activeTab === "staff" ? "active" : ""}
          onClick={() => setActiveTab("staff")}
        >
          <Users size={16} />
          Staff
          <span>{staff.length}</span>
        </button>
      </div>

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="pd-overview-grid">
          <section className="pd-panel">
            <div className="pd-panel-header">
              <div>
                <h2>Pharmacy information</h2>
                <p>Registration and contact details</p>
              </div>
              <Building2 size={19} />
            </div>

            <div className="pd-information-list">
              <div className="pd-information-item">
                <span>
                  <Building2 size={16} /> Pharmacy name
                </span>
                <strong>{pharmacy.name}</strong>
              </div>

              <div className="pd-information-item">
                <span>
                  <Phone size={16} /> Phone number
                </span>
                <strong>{pharmacy.phone_number || "Not provided"}</strong>
              </div>

              <div className="pd-information-item">
                <span>
                  <Mail size={16} /> Email address
                </span>
                <strong>{pharmacy.email || "Not provided"}</strong>
              </div>

              <div className="pd-information-item">
                <span>
                  <MapPin size={16} /> Physical address
                </span>
                <strong>{pharmacy.address || "Not provided"}</strong>
              </div>

              <div className="pd-information-item">
                <span>
                  <Hash size={16} /> Registration number
                </span>
                <strong>
                  {pharmacy.registration_number || "Not provided"}
                </strong>
              </div>

              <div className="pd-information-item">
                <span>
                  <ShieldCheck size={16} /> KRA PIN
                </span>
                <strong>{pharmacy.kra_pin || "Not provided"}</strong>
              </div>

              <div className="pd-information-item">
                <span>
                  <Globe size={16} /> Website
                </span>
                {pharmacy.website ? (
                  <a
                    href={
                      pharmacy.website.startsWith("http")
                        ? pharmacy.website
                        : `https://${pharmacy.website}`
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {pharmacy.website}
                  </a>
                ) : (
                  <strong>Not provided</strong>
                )}
              </div>
            </div>
          </section>

          <div className="pd-side-panels">
            <section className="pd-panel">
              <div className="pd-panel-header">
                <div>
                  <h2>Regional settings</h2>
                  <p>Currency and timezone</p>
                </div>
              </div>

              <div className="pd-information-list">
                <div className="pd-information-item">
                  <span>Currency</span>
                  <strong>{pharmacy.currency || "KES"}</strong>
                </div>

                <div className="pd-information-item">
                  <span>Timezone</span>
                  <strong>{pharmacy.timezone || "Africa/Nairobi"}</strong>
                </div>
              </div>
            </section>

            <section className="pd-panel">
              <div className="pd-panel-header">
                <div>
                  <h2>Branding</h2>
                  <p>Pharmacy appearance</p>
                </div>
                <Palette size={19} />
              </div>

              <div className="pd-branding-colors">
                <div>
                  <span
                    className="pd-color-preview"
                    style={{
                      backgroundColor:
                        pharmacy.branding?.primaryColor || "#16833a",
                    }}
                  />
                  <div>
                    <strong>Primary color</strong>
                    <small>
                      {pharmacy.branding?.primaryColor || "Not set"}
                    </small>
                  </div>
                </div>

                <div>
                  <span
                    className="pd-color-preview"
                    style={{
                      backgroundColor:
                        pharmacy.branding?.secondaryColor || "#12366a",
                    }}
                  />
                  <div>
                    <strong>Secondary color</strong>
                    <small>
                      {pharmacy.branding?.secondaryColor || "Not set"}
                    </small>
                  </div>
                </div>
              </div>

              {pharmacy.branding?.tagline && (
                <div className="pd-tagline">"{pharmacy.branding.tagline}"</div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* BRANCHES */}
      {activeTab === "branches" && (
        <section className="pd-panel">
          <div className="pd-panel-header">
            <div>
              <h2>Pharmacy branches</h2>
              <p>All registered branches belonging to this pharmacy</p>
            </div>
            <Store size={20} />
          </div>

          {branches.length === 0 ? (
            <div className="pd-empty-state">
              <Store size={35} />
              <h3>No branches found</h3>
              <p>This pharmacy has no registered branches.</p>
            </div>
          ) : (
            <div className="pd-table-wrap">
              <table className="pd-table">
                <thead>
                  <tr>
                    <th>Branch</th>
                    <th>UUID</th>
                    <th>Phone</th>
                    <th>Address</th>
                    <th>Created</th>
                  </tr>
                </thead>

                <tbody>
                  {branches.map((branch) => (
                    <tr key={branch._id}>
                      <td>
                        <div className="pd-table-primary">
                          <Store size={17} />
                          <strong>{branch.branchName}</strong>
                        </div>
                      </td>
                      <td>{branch.uuid}</td>
                      <td>{branch.phone_number || "—"}</td>
                      <td>{branch.address || "—"}</td>
                      <td>{formatDate(branch.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* STAFF */}
      {activeTab === "staff" && (
        <section className="pd-panel">
          <div className="pd-panel-header pd-staff-header">
            <div>
              <h2>Pharmacy staff</h2>
              <p>Users registered under this pharmacy</p>
            </div>

            <span className="pd-staff-count">
              {filteredStaff.length} of {staff.length} staff
            </span>
          </div>

          <div className="pd-staff-toolbar">
            <div className="pd-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Search name, username, phone or email..."
                value={staffSearch}
                onChange={(event) => setStaffSearch(event.target.value)}
              />
            </div>

            <select
              value={staffRole}
              onChange={(event) => setStaffRole(event.target.value)}
            >
              <option value="all">All roles</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {formatRole(role)}
                </option>
              ))}
            </select>
          </div>

          {filteredStaff.length === 0 ? (
            <div className="pd-empty-state">
              <Users size={35} />
              <h3>No staff found</h3>
              <p>Try changing your search or role filter.</p>
            </div>
          ) : (
            <div className="pd-table-wrap">
              <table className="pd-table">
                <thead>
                  <tr>
                    <th>Staff member</th>
                    <th>Username</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Joined</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStaff.map((member) => (
                    <tr key={member._id}>
                      <td>
                        <div className="pd-staff-person">
                          <span className="pd-staff-avatar">
                            {getInitials(member.name)}
                          </span>
                          <div>
                            <strong>{member.name}</strong>
                            <small>{member.email || "No email"}</small>
                          </div>
                        </div>
                      </td>

                      <td>{member.username}</td>
                      <td>{member.phone_number}</td>
                      <td>
                        <span className="pd-role">
                          {formatRole(member.role)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`pd-status ${
                            member.status === "active" ? "active" : "inactive"
                          }`}
                        >
                          {member.status || "inactive"}
                        </span>
                      </td>
                      <td>{formatDate(member.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
