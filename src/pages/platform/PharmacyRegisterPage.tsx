import React, { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  UserRound,
  MapPin,
  Phone,
  Mail,
  Globe,
  Palette,
  Lock,
  Save,
  LoaderCircle,
  ShieldCheck,
  ImagePlus,
  X,
} from "lucide-react";

import { useRegisterPharmacyMutation } from "../../app/services/pharmacyApi";
// @ts-ignore CSS is handled by the bundler and has no TypeScript declarations.
import "./PharmacyRegisterPage.css";

interface PharmacyFormState {
  name: string;
  phone_number: string;
  email: string;
  address: string;
  registration_number: string;
  kra_pin: string;
  website: string;
  currency: string;
  timezone: string;
  primaryColor: string;
  secondaryColor: string;
}

interface AdminFormState {
  name: string;
  username: string;
  phone_number: string;
  email: string;
  password: string;
  confirmPassword: string;
}

const initialPharmacy: PharmacyFormState = {
  name: "",
  phone_number: "",
  email: "",
  address: "",
  registration_number: "",
  kra_pin: "",
  website: "",
  currency: "KES",
  timezone: "Africa/Nairobi",
  primaryColor: "#2563eb",
  secondaryColor: "#0f172a",
};

const initialAdmin: AdminFormState = {
  name: "",
  username: "",
  phone_number: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const PharmacyRegisterPage = () => {
  const navigate = useNavigate();

  const [registerPharmacy, { isLoading }] = useRegisterPharmacyMutation();

  const [pharmacy, setPharmacy] = useState<PharmacyFormState>(initialPharmacy);

  const [admin, setAdmin] = useState<AdminFormState>(initialAdmin);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(logoFile);
    setLogoPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setErrorMessage("Choose a JPEG, PNG or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("The pharmacy logo must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setErrorMessage("");
    setLogoFile(file);
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }
  };

  const updatePharmacy = (field: keyof PharmacyFormState, value: string) => {
    setPharmacy((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateAdmin = (field: keyof AdminFormState, value: string) => {
    setAdmin((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if (admin.password.length < 8) {
      setErrorMessage("Administrator password must be at least 8 characters.");
      return;
    }

    if (admin.password !== admin.confirmPassword) {
      setErrorMessage("Administrator passwords do not match.");
      return;
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(admin.username.trim().toLowerCase())) {
      setErrorMessage(
        "Username must be 3–30 characters and may contain lowercase letters, numbers, dots, underscores or hyphens.",
      );
      return;
    }

    try {
      const payload = {
        name: pharmacy.name.trim(),
        phone_number: pharmacy.phone_number.trim(),
        address: pharmacy.address.trim(),
        email: pharmacy.email.trim() || undefined,
        registration_number: pharmacy.registration_number.trim() || undefined,
        kra_pin: pharmacy.kra_pin.trim() || undefined,
        website: pharmacy.website.trim() || undefined,
        currency: pharmacy.currency,
        timezone: pharmacy.timezone,
        branding: {
          primaryColor: pharmacy.primaryColor,
          secondaryColor: pharmacy.secondaryColor,
        },
        admin: {
          name: admin.name.trim(),
          username: admin.username.trim().toLowerCase(),
          phone_number: admin.phone_number.trim(),
          email: admin.email.trim() || undefined,
          password: admin.password,
        },
      };

      const formData = new FormData();
      formData.append("payload", JSON.stringify(payload));

      if (logoFile) {
        formData.append("logo", logoFile);
      }

      await registerPharmacy(formData).unwrap();

      setSuccessMessage(
        "Pharmacy registered successfully. Redirecting to pharmacies...",
      );

      window.setTimeout(() => {
        navigate("/pharmacies");
      }, 1200);
    } catch (error: any) {
      setErrorMessage(
        error?.data?.message ||
          error?.data?.error ||
          error?.message ||
          "Unable to register pharmacy. Please try again.",
      );
    }
  };

  return (
    <div className="page-container pharmacy-register-page">
      {/* HEADER */}
      <div className="page-heading">
        <div className="register-heading-content">
          <button
            type="button"
            className="register-back-button"
            onClick={() => navigate("/pharmacies")}
          >
            <ArrowLeft size={16} />
            Back to pharmacies
          </button>

          <h1>Register Pharmacy</h1>

          <p>
            Create a pharmacy account and configure its first administrator.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {errorMessage && (
          <div className="register-alert register-alert-error">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="register-alert register-alert-success">
            {successMessage}
          </div>
        )}

        <div className="register-form-layout">
          <div className="register-form-main">
            {/* PHARMACY INFORMATION */}
            <section className="register-card">
              <div className="register-section-heading">
                <div className="register-section-icon blue">
                  <Building2 size={19} />
                </div>

                <div>
                  <h2>Pharmacy information</h2>
                  <p>Enter the pharmacy's basic business details.</p>
                </div>
              </div>

              <div className="register-fields-grid">
                <div className="register-field full">
                  <label htmlFor="pharmacy-name">
                    Pharmacy name <span>*</span>
                  </label>
                  <input
                    id="pharmacy-name"
                    type="text"
                    value={pharmacy.name}
                    onChange={(e) => updatePharmacy("name", e.target.value)}
                    placeholder="Enter pharmacy name"
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="pharmacy-phone">
                    Phone number <span>*</span>
                  </label>
                  <div className="register-input-icon">
                    <Phone size={16} />
                    <input
                      id="pharmacy-phone"
                      type="tel"
                      value={pharmacy.phone_number}
                      onChange={(e) =>
                        updatePharmacy("phone_number", e.target.value)
                      }
                      placeholder="+254 7XX XXX XXX"
                      required
                    />
                  </div>
                </div>

                <div className="register-field">
                  <label htmlFor="pharmacy-email">Email address</label>
                  <div className="register-input-icon">
                    <Mail size={16} />
                    <input
                      id="pharmacy-email"
                      type="email"
                      value={pharmacy.email}
                      onChange={(e) => updatePharmacy("email", e.target.value)}
                      placeholder="info@example.com"
                    />
                  </div>
                </div>

                <div className="register-field full">
                  <label htmlFor="pharmacy-address">
                    Physical address <span>*</span>
                  </label>
                  <div className="register-input-icon">
                    <MapPin size={16} />
                    <input
                      id="pharmacy-address"
                      type="text"
                      value={pharmacy.address}
                      onChange={(e) =>
                        updatePharmacy("address", e.target.value)
                      }
                      placeholder="Street, town, county"
                      required
                    />
                  </div>
                </div>

                <div className="register-field">
                  <label htmlFor="registration-number">
                    Registration number
                  </label>
                  <input
                    id="registration-number"
                    type="text"
                    value={pharmacy.registration_number}
                    onChange={(e) =>
                      updatePharmacy("registration_number", e.target.value)
                    }
                    placeholder="Business registration number"
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="kra-pin">KRA PIN</label>
                  <input
                    id="kra-pin"
                    type="text"
                    value={pharmacy.kra_pin}
                    onChange={(e) => updatePharmacy("kra_pin", e.target.value)}
                    placeholder="Enter KRA PIN"
                  />
                </div>

                <div className="register-field full">
                  <label htmlFor="pharmacy-website">Website</label>
                  <div className="register-input-icon">
                    <Globe size={16} />
                    <input
                      id="pharmacy-website"
                      type="url"
                      value={pharmacy.website}
                      onChange={(e) =>
                        updatePharmacy("website", e.target.value)
                      }
                      placeholder="https://example.com"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* REGIONAL SETTINGS */}
            <section className="register-card">
              <div className="register-section-heading">
                <div className="register-section-icon purple">
                  <Globe size={19} />
                </div>

                <div>
                  <h2>Regional settings</h2>
                  <p>Configure currency and local timezone.</p>
                </div>
              </div>

              <div className="register-fields-grid">
                <div className="register-field">
                  <label htmlFor="pharmacy-currency">Currency</label>
                  <select
                    id="pharmacy-currency"
                    value={pharmacy.currency}
                    onChange={(e) => updatePharmacy("currency", e.target.value)}
                  >
                    <option value="KES">KES - Kenyan Shilling</option>
                    <option value="USD">USD - US Dollar</option>
                    <option value="UGX">UGX - Ugandan Shilling</option>
                    <option value="TZS">TZS - Tanzanian Shilling</option>
                  </select>
                </div>

                <div className="register-field">
                  <label htmlFor="pharmacy-timezone">Timezone</label>
                  <select
                    id="pharmacy-timezone"
                    value={pharmacy.timezone}
                    onChange={(e) => updatePharmacy("timezone", e.target.value)}
                  >
                    <option value="Africa/Nairobi">Africa/Nairobi (EAT)</option>
                    <option value="Africa/Kampala">Africa/Kampala (EAT)</option>
                    <option value="Africa/Dar_es_Salaam">
                      Africa/Dar es Salaam (EAT)
                    </option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
              </div>
            </section>

            {/* BRANDING */}
            <section className="register-card">
              <div className="register-section-heading">
                <div className="register-section-icon orange">
                  <Palette size={19} />
                </div>

                <div>
                  <h2>Pharmacy branding</h2>
                  <p>Choose the default colours for the pharmacy workspace.</p>
                </div>
              </div>

              <div className="register-field full register-logo-field">
                <label>Pharmacy logo</label>

                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoChange}
                  hidden
                />

                {logoPreview ? (
                  <div className="register-logo-preview">
                    <img src={logoPreview} alt="Pharmacy logo preview" />

                    <div className="register-logo-preview-info">
                      <strong>{logoFile?.name}</strong>
                      <span>Logo preview</span>
                    </div>

                    <button
                      type="button"
                      className="register-logo-remove"
                      onClick={handleRemoveLogo}
                      aria-label="Remove pharmacy logo"
                    >
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="register-logo-pick"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <ImagePlus size={23} />
                    <span>
                      <strong>Upload pharmacy logo</strong>
                      <small>PNG, JPG or WebP · Maximum 5 MB</small>
                    </span>
                  </button>
                )}
              </div>

              <div className="register-fields-grid">
                <div className="register-field">
                  <label htmlFor="primary-color">Primary colour</label>
                  <div className="register-color-input">
                    <input
                      id="primary-color"
                      type="color"
                      value={pharmacy.primaryColor}
                      onChange={(e) =>
                        updatePharmacy("primaryColor", e.target.value)
                      }
                    />
                    <span>{pharmacy.primaryColor.toUpperCase()}</span>
                  </div>
                </div>

                <div className="register-field">
                  <label htmlFor="secondary-color">Secondary colour</label>
                  <div className="register-color-input">
                    <input
                      id="secondary-color"
                      type="color"
                      value={pharmacy.secondaryColor}
                      onChange={(e) =>
                        updatePharmacy("secondaryColor", e.target.value)
                      }
                    />
                    <span>{pharmacy.secondaryColor.toUpperCase()}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* INITIAL ADMINISTRATOR */}
            <section className="register-card">
              <div className="register-section-heading">
                <div className="register-section-icon green">
                  <UserRound size={19} />
                </div>

                <div>
                  <h2>Initial administrator</h2>
                  <p>
                    Create the first user who will administer this pharmacy.
                  </p>
                </div>
              </div>

              <div className="register-fields-grid">
                <div className="register-field full">
                  <label htmlFor="admin-name">
                    Administrator full name <span>*</span>
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    value={admin.name}
                    onChange={(e) => updateAdmin("name", e.target.value)}
                    placeholder="Enter administrator's full name"
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="admin-username">
                    Username <span>*</span>
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    value={admin.username}
                    onChange={(e) =>
                      updateAdmin(
                        "username",
                        e.target.value.toLowerCase().replace(/\s/g, ""),
                      )
                    }
                    placeholder="e.g. pharmacy.admin"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={30}
                    pattern="[a-z0-9._-]{3,30}"
                    title="Use 3–30 lowercase letters, numbers, dots, underscores or hyphens."
                  />
                  <small>
                    Use 3–30 lowercase letters, numbers, dots, underscores or
                    hyphens.
                  </small>
                </div>

                <div className="register-field">
                  <label htmlFor="admin-phone">
                    Phone number <span>*</span>
                  </label>
                  <input
                    id="admin-phone"
                    type="tel"
                    value={admin.phone_number}
                    onChange={(e) =>
                      updateAdmin("phone_number", e.target.value)
                    }
                    placeholder="+254 7XX XXX XXX"
                    required
                  />
                </div>

                <div className="register-field full">
                  <label htmlFor="admin-email">Email address</label>
                  <input
                    id="admin-email"
                    type="email"
                    value={admin.email}
                    onChange={(e) => updateAdmin("email", e.target.value)}
                    placeholder="administrator@example.com"
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="admin-password">
                    Password <span>*</span>
                  </label>
                  <div className="register-input-icon">
                    <Lock size={16} />
                    <input
                      id="admin-password"
                      type="password"
                      value={admin.password}
                      onChange={(e) => updateAdmin("password", e.target.value)}
                      placeholder="Minimum 8 characters"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </div>
                </div>

                <div className="register-field">
                  <label htmlFor="admin-confirm-password">
                    Confirm password <span>*</span>
                  </label>
                  <div className="register-input-icon">
                    <Lock size={16} />
                    <input
                      id="admin-confirm-password"
                      type="password"
                      value={admin.confirmPassword}
                      onChange={(e) =>
                        updateAdmin("confirmPassword", e.target.value)
                      }
                      placeholder="Repeat password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* SIDE SUMMARY */}
          <aside className="register-form-aside">
            <div className="register-summary-card">
              <h3>Registration summary</h3>
              <p>Review the account details before submitting.</p>

              <div className="register-summary-item">
                <span>Pharmacy</span>
                <strong>{pharmacy.name || "Not provided"}</strong>
              </div>

              <div className="register-summary-item">
                <span>Contact number</span>
                <strong>{pharmacy.phone_number || "Not provided"}</strong>
              </div>

              <div className="register-summary-item">
                <span>Administrator</span>
                <strong>{admin.name || "Not provided"}</strong>
              </div>

              <div className="register-summary-item">
                <span>Username</span>
                <strong>{admin.username || "Not provided"}</strong>
              </div>

              <div className="register-summary-item">
                <span>Currency</span>
                <strong>{pharmacy.currency}</strong>
              </div>

              <div className="register-summary-item">
                <span>Initial branch</span>
                <strong>Main Branch</strong>
              </div>

              <div className="register-summary-note">
                <Building2 size={17} />
                <p>
                  A Main Branch and default counter will be created
                  automatically during registration.
                </p>
              </div>
            </div>

            <div className="register-security-note">
              <ShieldCheck size={19} />
              <div>
                <strong>Secure registration</strong>
                <p>
                  Administrator credentials are submitted to the server. The
                  password should be hashed by the backend.
                </p>
              </div>
            </div>
          </aside>
        </div>

        {/* FORM ACTIONS */}
        <div className="register-form-actions">
          <button
            type="button"
            className="register-cancel-button"
            onClick={() => navigate("/pharmacies")}
            disabled={isLoading}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="register-submit-button"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <LoaderCircle size={17} className="register-spin" />
                Registering...
              </>
            ) : (
              <>
                <Save size={17} />
                Register Pharmacy
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PharmacyRegisterPage;
