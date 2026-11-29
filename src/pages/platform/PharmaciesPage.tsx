
import * as React from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  RefreshCw,
  Building2,
  MapPin,
  Phone,
  Mail,
  ChevronLeft,
  ChevronRight,
  Power,
} from "lucide-react";
import { useDeactivatePharmacyMutation, useGetPharmaciesQuery } from "../../app/services/pharmacyApi";
// @ts-expect-error CSS imports are handled by the Vite bundler.
import "./PharmaciesPage.css";

const PharmaciesPage = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetPharmaciesQuery({
    page,
    limit,
    search,
  });

  const [
    deactivatePharmacy,
    { isLoading: isDeactivating },
  ] = useDeactivatePharmacyMutation();

  const pharmacies = data?.data || [];
  const pagination = data?.pagination;

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleDeactivate = async (pharmacy: typeof pharmacies[number]) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${pharmacy.name}?`
    );

    if (!confirmed) return;

    try {
      await deactivatePharmacy(pharmacy.uuid).unwrap();
      refetch();
    } catch (error: any) {
      window.alert(
        error?.data?.message || "Failed to deactivate pharmacy"
      );
    }
  };

  const formatDate = (date?: string) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-KE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="page-container">

      {/* PAGE HEADER */}
      <div className="page-heading">
        <div>
          <h1>Pharmacies</h1>
          <p>
            Manage registered pharmacies and their accounts.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate("/pharmacies/register")}
        >
          <Plus size={17} />
          Register Pharmacy
        </button>
      </div>

      {/* SUMMARY */}
      <div className="stats-grid">
        <div className="panel">
          <div className="stat-content">
            <div>
              <p>Total Pharmacies</p>
              <h2>{pagination?.total ?? pharmacies.length}</h2>
            </div>

            <div className="stat-icon">
              <Building2 size={22} />
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="stat-content">
            <div>
              <p>Active Pharmacies</p>
              <h2>
                {pharmacies.filter((item) => item.isActive).length}
              </h2>
            </div>

            <div className="stat-icon">
              <Power size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* PHARMACY LIST */}
      <div className="panel">

        <div className="toolbar">
          <div>
            <h3>Registered Pharmacies</h3>
            <p>View and manage pharmacy accounts.</p>
          </div>

          <div className="toolbar-actions">
            <div className="searchbox">
              <Search size={17} />

              <input
                type="search"
                placeholder="Search pharmacies..."
                value={search}
                onChange={(event) =>
                  handleSearch(event.target.value)
                }
              />
            </div>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Refresh pharmacies"
            >
              <RefreshCw
                size={16}
                className={isFetching ? "spin" : ""}
              />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="empty-state">
            <RefreshCw size={25} className="spin" />
            <p>Loading pharmacies...</p>
          </div>
        ) : isError ? (
          <div className="empty-state">
            <p>Failed to load pharmacies.</p>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => refetch()}
            >
              Try Again
            </button>
          </div>
        ) : pharmacies.length === 0 ? (
          <div className="empty-state">
            <Building2 size={35} />

            <h3>No pharmacies found</h3>

            <p>
              {search
                ? "Try a different search term."
                : "Register your first pharmacy to get started."}
            </p>

            {!search && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate("/pharmacies/register")}
              >
                <Plus size={16} />
                Register Pharmacy
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Pharmacy</th>
                    <th>Contact</th>
                    <th>Location</th>
                    <th>Currency</th>
                    <th>Status</th>
                    <th>Registered</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {pharmacies.map((pharmacy) => (
                    <tr key={pharmacy._id}>
                      <td>
                        <div className="pharmacy-cell">
                          {pharmacy.logo ? (
                            <img
                              src={pharmacy.logo}
                              alt={pharmacy.name}
                              className="pharmacy-logo"
                            />
                          ) : (
                            <div className="pharmacy-logo-placeholder">
                              <Building2 size={20} />
                            </div>
                          )}

                          <div>
                            <strong>{pharmacy.name}</strong>
                            <small>
                              {pharmacy.registration_number || "No registration number"}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="pharmacy-contact">
                          {pharmacy.phone_number && (
                            <span>
                              <Phone size={13} />
                              {pharmacy.phone_number}
                            </span>
                          )}

                          {pharmacy.email && (
                            <span>
                              <Mail size={13} />
                              {pharmacy.email}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <span className="location-cell">
                          <MapPin size={14} />
                          {pharmacy.address || "—"}
                        </span>
                      </td>

                      <td>{pharmacy.currency || "KES"}</td>

                      <td>
                        <span
                          className={`pill ${
                            pharmacy.isActive
                              ? "pill-success"
                              : "pill-danger"
                          }`}
                        >
                          {pharmacy.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        {formatDate(
                          (pharmacy as any).createdAt
                        )}
                      </td>

                      <td>
                        <div className="actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() =>
                              navigate(
                                `/pharmacies/${pharmacy._id}`
                              )
                            }
                          >
                            View
                          </button>

                          {pharmacy.isActive && (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              disabled={isDeactivating}
                              onClick={() =>
                                handleDeactivate(pharmacy)
                              }
                              title="Deactivate pharmacy"
                            >
                              <Power size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="pagination">
              <span>
                Showing {pharmacies.length} of{" "}
                {pagination?.total ?? pharmacies.length} pharmacies
              </span>

              <div className="pagination-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <span>
                  Page {pagination?.page ?? page} of{" "}
                  {Math.max(pagination?.totalPages ?? 1, 1)}
                </span>

                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={
                    page >= (pagination?.totalPages ?? 1) ||
                    isFetching
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PharmaciesPage;
