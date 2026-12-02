import React, { useEffect, useState } from "react";
import {
  Building2,
  ShieldCheck,
  Archive,
  Bell,
  Palette,
  Save,
  Loader2,
} from "lucide-react";

import {
  useGetMyPharmacyQuery,
  useUpdateMyPharmacyMutation,
} from "../../app/services/pharmacyApi";
import "./settings.css";



function SettingsPage({ notify }) {
  const { data, isLoading, isError } = useGetMyPharmacyQuery();

  const [updatePharmacy, { isLoading: isSaving }] =
    useUpdateMyPharmacyMutation();

  const pharmacy = data?.data;

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");

  const [form, setForm] = useState({
    name: "",
    phone_number: "",
    email: "",
    address: "",
    website: "",
    logo: "",
    branding: {
      primaryColor: "#16833a",
      secondaryColor: "#12366a",
      tagline: "",
      favicon: "",
    },
    settings: {
      tax_enabled: false,
      tax_rate: 0,
      low_stock_alerts: true,
      expiry_alerts: true,
      pending_order_alerts: true,
    },
  });

  // Create and clean up a temporary preview URL for the selected logo.
  useEffect(() => {
    if (!logoFile) {
      setLogoPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(logoFile);
    setLogoPreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [logoFile]);

  // ---------------------------------------------
  // PHARMACY DATA
  // ---------------------------------------------
  useEffect(() => {
    if (!pharmacy) return;

    setForm({
      name: pharmacy.name || "",
      phone_number: pharmacy.phone_number || "",
      email: pharmacy.email || "",
      address: pharmacy.address || "",
      website: pharmacy.website || "",
      logo: pharmacy.logo || "",

      branding: {
        primaryColor: pharmacy.branding?.primaryColor || "#16833a",
        secondaryColor: pharmacy.branding?.secondaryColor || "#12366a",
        tagline: pharmacy.branding?.tagline || "",
        favicon: pharmacy.branding?.favicon || "",
      },

      settings: {
        tax_enabled: pharmacy.settings?.tax_enabled ?? false,
        tax_rate: pharmacy.settings?.tax_rate ?? 0,
        low_stock_alerts: pharmacy.settings?.low_stock_alerts ?? true,
        expiry_alerts: pharmacy.settings?.expiry_alerts ?? true,
        pending_order_alerts: pharmacy.settings?.pending_order_alerts ?? true,
      },
    });
  }, [pharmacy]);

  // ---------------------------------------------
  // FORM HANDLERS
  // ---------------------------------------------

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleBrandingChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      branding: {
        ...prev.branding,
        [name]: value,
      },
    }));
  };

  const handleSettingChange = (e) => {
    const { name, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [name]: checked,
      },
    }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      notify?.("Choose a JPEG, PNG or WebP image.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      notify?.("The pharmacy logo must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    setLogoFile(file);
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setForm((prev) => ({
      ...prev,
      logo: "",
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    try {
      const formData = new FormData();

      formData.append("payload", JSON.stringify(form));

      if (logoFile) {
        formData.append("logo", logoFile);
      }

      await updatePharmacy(formData).unwrap();
      setLogoFile(null);
      notify?.("Pharmacy settings saved successfully");
    } catch (error) {
      notify?.(error?.data?.message || "Failed to save pharmacy settings");
    }
  };

  // ---------------------------------------------
  // LOADING / ERROR
  // ---------------------------------------------

  if (isLoading) {
    return (
      <div className="settings-loading">
        <Loader2 className="animate-spin" />
        Loading pharmacy settings...
      </div>
    );
  }

  if (isError || !pharmacy) {
    return (
      <div className="panel">
        Unable to load pharmacy settings. Please try again.
      </div>
    );
  }

  // ---------------------------------------------
  // UI
  // ---------------------------------------------

  return (
    <form className="settings-grid" onSubmit={handleSave}>
      {/* PHARMACY INFORMATION */}

      <div className="panel">
        <h3>
          <Building2 /> Pharmacy information
        </h3>

        <div className="settings-form">
          <label>
            Pharmacy name
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              required
            />
          </label>

          <label>
            Phone number
            <input
              name="phone_number"
              value={form.phone_number}
              onChange={handleChange}
            />
          </label>

          <label>
            Email address
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
            />
          </label>

          <label>
            Address
            <input
              name="address"
              value={form.address}
              onChange={handleChange}
            />
          </label>

          <label>
            Website
            <input
              name="website"
              value={form.website}
              onChange={handleChange}
              placeholder="https://example.com"
            />
          </label>

          <div className="logo-upload-field">
            <span className="logo-upload-label">Pharmacy logo</span>

            <div className="logo-upload-content">
              <div className="logo-upload-preview">
                {(logoPreview || form.logo) ? (
                  <img
                    src={logoPreview || form.logo}
                    alt="Pharmacy logo preview"
                  />
                ) : (
                  <span>No logo selected</span>
                )}
              </div>

              <div className="logo-upload-actions">
                <label className="logo-upload-button">
                  Choose logo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLogoChange}
                  />
                </label>

                {(form.logo || logoFile) && (
                  <button
                    type="button"
                    className="logo-remove-button"
                    onClick={handleRemoveLogo}
                  >
                    Remove logo
                  </button>
                )}

                <small>JPEG, PNG or WebP. Maximum size: 5 MB.</small>
                {logoFile && <small>Selected: {logoFile.name}</small>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BRANDING */}

      <div className="panel">
        <h3>
          <Palette /> Pharmacy branding
        </h3>

        <div className="settings-form">
          <label>
            Tagline
            <input
              name="tagline"
              value={form.branding.tagline}
              onChange={handleBrandingChange}
              placeholder="Your health, our priority."
            />
          </label>

          <label>
            Primary color
            <input
              type="color"
              name="primaryColor"
              value={form.branding.primaryColor}
              onChange={handleBrandingChange}
            />
          </label>

          <label>
            Secondary color
            <input
              type="color"
              name="secondaryColor"
              value={form.branding.secondaryColor}
              onChange={handleBrandingChange}
            />
          </label>

          <label>
            Favicon URL
            <input
              name="favicon"
              value={form.branding.favicon}
              onChange={handleBrandingChange}
              placeholder="https://example.com/favicon.ico"
            />
          </label>

          <div className="branding-preview">
            <div
              className="branding-preview-header"
              style={{
                backgroundColor: form.branding.primaryColor,
              }}
            >
              {(logoPreview || form.logo) && (
                <img
                  src={logoPreview || form.logo}
                  alt="Pharmacy logo"
                  className="branding-logo"
                />
              )}

              <div>
                <strong>{form.name || "Pharmacy name"}</strong>
                <small>{form.branding.tagline}</small>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* NOTIFICATIONS */}

      <div className="panel">
        <h3>
          <Bell /> Notifications
        </h3>

        <label className="toggle-row">
          <span>Low stock alerts</span>
          <input
            type="checkbox"
            name="low_stock_alerts"
            checked={form.settings.low_stock_alerts}
            onChange={handleSettingChange}
          />
        </label>

        <label className="toggle-row">
          <span>Expiry alerts</span>
          <input
            type="checkbox"
            name="expiry_alerts"
            checked={form.settings.expiry_alerts}
            onChange={handleSettingChange}
          />
        </label>

        <label className="toggle-row">
          <span>Pending order alerts</span>
          <input
            type="checkbox"
            name="pending_order_alerts"
            checked={form.settings.pending_order_alerts}
            onChange={handleSettingChange}
          />
        </label>
      </div>

      {/* DATA BACKUP */}

      <div className="panel">
        <h3>
          <ShieldCheck /> Data backup
        </h3>

        <p className="muted">
          Create a database backup and restore it when required. Connect these
          actions to your backend.
        </p>

        <button
          type="button"
          className="btn secondary"
          onClick={() =>
            notify?.("Connect database backup service to enable this action")
          }
        >
          <Archive size={16} />
          Back up data
        </button>
      </div>

      {/* SAVE PHARMACY SETTINGS */}

      <div className="settings-save">
        <button type="submit" className="btn primary" disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save size={16} />
              Save changes
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default SettingsPage;
