import React, { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  Plus,
  Search,
  ShieldCheck,
  X,
  Loader2,
  FileText,
  CalendarDays,
  User,
  Pill,
  CheckCircle,
  Trash2,
} from "lucide-react";

import { useGetMedicinesQuery } from "../../app/services/medicineApi";
import { useGetMyPharmacyQuery } from "../../app/services/pharmacyApi";
import { printReceipt } from "../../app/services/printerService";

import {
  useGetPrescriptionsQuery,
  useCreatePrescriptionMutation,
  useVerifyPrescriptionMutation,
} from "../../app/services/prescriptionApi";

const FREQUENCIES = [
  { value: "OD", label: "OD — Once daily" },
  { value: "BD", label: "BD — Twice daily" },
  { value: "TID", label: "TID — Three times daily" },
  { value: "TDS", label: "TDS — Three times daily" },
  { value: "QID", label: "QID — Four times daily" },
  { value: "PRN", label: "PRN — As needed" },
  { value: "Mane", label: "Mane — In the morning" },
  { value: "Nocte", label: "Nocte — At night" },
  { value: "STAT", label: "STAT — Immediately / once" },
];

const createEmptyMedicine = () => ({
  medicine: "",
  dose: "",
  frequency: "",
  duration: "",
  quantity: "",
  instructions: "",
});

function PrescriptionsPage() {
  const auth = useSelector((state) => state.auth);
  const isOffline = Boolean(auth?.offline);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const { data: pharmacyResponse } = useGetMyPharmacyQuery();
  const pharmacy = pharmacyResponse?.data;

  const receiptPharmacy = useMemo(() => ({
    name: pharmacy?.name || "PHARMACY",
    phone_number: pharmacy?.phone_number || "",
    email: pharmacy?.email || "",
    address: pharmacy?.address || "",
    registration_number: pharmacy?.registration_number || "",
    kra_pin: pharmacy?.kra_pin || "",
    website: pharmacy?.website || "",
    currency: pharmacy?.currency || "KES",
    logo: pharmacy?.logo || "",
    branding: {
      primaryColor: pharmacy?.branding?.primaryColor || "#16833a",
      secondaryColor: pharmacy?.branding?.secondaryColor || "#12366a",
      tagline: pharmacy?.branding?.tagline || "",
    },
  }), [pharmacy]);

  const [form, setForm] = useState({
    patient: "",
    medicines: [createEmptyMedicine()],
    notes: "",
  });

  const {
    data: prescriptionResponse,
    isLoading,
    isFetching,
    isError,
  } = useGetPrescriptionsQuery({
    page: 1,
    limit: 100,
    search,
    status: statusFilter === "All" ? "" : statusFilter,
  });

  const prescriptions = prescriptionResponse?.data || [];

  const {
    data: medicineResponse,
    isLoading: medicinesLoading,
  } = useGetMedicinesQuery({
    page: 1,
    limit: 1000,
    search: "",
  });

  const medicines = useMemo(() => {
    if (Array.isArray(medicineResponse)) return medicineResponse;
    if (Array.isArray(medicineResponse?.data)) return medicineResponse.data;
    if (Array.isArray(medicineResponse?.medicines)) {
      return medicineResponse.medicines;
    }
    return [];
  }, [medicineResponse]);

  const [createPrescription, { isLoading: isCreating }] =
    useCreatePrescriptionMutation();

  const [verifyPrescription, { isLoading: isVerifying }] =
    useVerifyPrescriptionMutation();

  const pendingCount = prescriptions.filter(
    (item) => item.status === "Pending"
  ).length;

  const verifiedCount = prescriptions.filter(
    (item) => item.status === "Verified"
  ).length;

  const resetForm = () => {
    setForm({
      patient: "",
      medicines: [createEmptyMedicine()],
      notes: "",
    });
    setErrorMessage("");
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handlePatientChange = (e) => {
    setForm((prev) => ({
      ...prev,
      patient: e.target.value,
    }));
  };

  const handleNotesChange = (e) => {
    setForm((prev) => ({
      ...prev,
      notes: e.target.value,
    }));
  };

  const handleMedicineChange = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      medicines: prev.medicines.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      ),
    }));
  };

  const addMedicine = () => {
    setForm((prev) => ({
      ...prev,
      medicines: [...prev.medicines, createEmptyMedicine()],
    }));
  };

  const removeMedicine = (index) => {
    setForm((prev) => ({
      ...prev,
      medicines: prev.medicines.filter(
        (_, itemIndex) => itemIndex !== index
      ),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!form.patient.trim()) {
      setErrorMessage("Enter the patient's name.");
      return;
    }

    if (!form.medicines.length) {
      setErrorMessage("Add at least one medicine.");
      return;
    }

    for (let index = 0; index < form.medicines.length; index++) {
      const item = form.medicines[index];

      if (
        !item.medicine ||
        !item.dose.trim() ||
        !item.frequency ||
        !item.duration.trim() ||
        !String(item.quantity).trim()
      ) {
        setErrorMessage(
          `Complete the medicine, dose, frequency, duration and quantity for medicine ${index + 1}.`
        );
        return;
      }

      if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
        setErrorMessage(
          `Enter a valid whole-number quantity for medicine ${index + 1}.`
        );
        return;
      }
    }

    try {
      const payload = {
        patient: form.patient.trim(),
        notes: form.notes.trim(),
        medicines: form.medicines.map((item) => ({
          medicine: item.medicine,
          dose: item.dose.trim(),
          frequency: item.frequency,
          duration: item.duration.trim(),
          quantity: Number(item.quantity),
          instructions: item.instructions.trim(),
        })),
      };

      const response = await createPrescription(payload).unwrap();
      const savedPrescription = response?.data ?? response;

      closeModal();

      try {
        await printReceipt({
          type: "prescription",
          pharmacy: receiptPharmacy,
          prescription: {
            reference: savedPrescription.reference,
            createdAt: savedPrescription.createdAt,
            patient: savedPrescription.patient,
            medicineName: savedPrescription.medicineName,
            medicines: savedPrescription.medicines || payload.medicines,
            notes: savedPrescription.notes,
            status: savedPrescription.status,
            verifiedAt: savedPrescription.verifiedAt,
          },
        });

        setSuccessMessage(
          `Prescription ${savedPrescription.reference} saved and patient copy printed successfully.`
        );
      } catch (printError) {
        setSuccessMessage(
          `Prescription ${savedPrescription.reference} saved successfully, but patient copy printing failed: ${printError?.message || "Printer error."}`
        );
      }
    } catch (error) {
      setErrorMessage(
        error?.data?.message || "Unable to record prescription."
      );
    }
  };

  const handleVerify = async (prescription) => {
    const confirmed = window.confirm(
      `Verify prescription ${prescription.reference} for ${prescription.patient}?`
    );

    if (!confirmed) return;

    setErrorMessage("");
    setSuccessMessage("");

    try {
      await verifyPrescription(prescription._id).unwrap();
      setSuccessMessage("Prescription verified successfully.");
    } catch (error) {
      setErrorMessage(
        error?.data?.message || "Unable to verify prescription."
      );
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getPrescriptionMedicines = (prescription) => {
    if (
      Array.isArray(prescription.medicines) &&
      prescription.medicines.length
    ) {
      return prescription.medicines;
    }

    if (prescription.medicineName || prescription.medicine?.name) {
      return [{
        medicineName:
          prescription.medicineName || prescription.medicine?.name,
      }];
    }

    return [];
  };

  return (
    <div className="panel prescriptions-page">
      <div className="toolbar">
        <div>
          <p className="muted">
            Record prescriptions containing one or more medicines and verify
            them before dispensing.
          </p>
        </div>

        {!isOffline && (
          <button
            className="btn primary"
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
          >
            <Plus size={17} />
            New prescription
          </button>
        )}
      </div>

      {successMessage && (
        <div className="alert success-alert">
          {successMessage}
        </div>
      )}

      {errorMessage && !showModal && (
        <div className="alert error-alert">
          {errorMessage}
        </div>
      )}

      <div className="prescription-stats">
        <div className="prescription-stat">
          <span className="prescription-stat-icon">
            <FileText size={19} />
          </span>
          <div>
            <small>Total loaded</small>
            <strong>{prescriptions.length}</strong>
          </div>
        </div>

        <div className="prescription-stat">
          <span className="prescription-stat-icon pending-icon">
            <CalendarDays size={19} />
          </span>
          <div>
            <small>Pending</small>
            <strong>{pendingCount}</strong>
          </div>
        </div>

        <div className="prescription-stat">
          <span className="prescription-stat-icon verified-icon">
            <CheckCircle size={19} />
          </span>
          <div>
            <small>Verified</small>
            <strong>{verifiedCount}</strong>
          </div>
        </div>
      </div>

      <div className="prescription-filters">
        <div className="supplier-search prescription-search">
          <Search size={17} />

          <input
            type="text"
            placeholder="Search reference, patient or medicine..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {isFetching && <Loader2 size={16} className="spin" />}
        </div>

        <select
          className="prescription-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All prescriptions</option>
          <option value="Pending">Pending</option>
          <option value="Verified">Verified</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Patient</th>
              <th>Medicines</th>
              <th>Date recorded</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="empty-cell">
                  <Loader2 size={20} className="spin" />
                  Loading prescriptions...
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={6} className="empty-cell">
                  Failed to load prescriptions. Please refresh.
                </td>
              </tr>
            ) : prescriptions.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-cell">
                  No prescriptions found.
                </td>
              </tr>
            ) : (
              prescriptions.map((prescription) => {
                const prescriptionMedicines =
                  getPrescriptionMedicines(prescription);

                return (
                  <tr key={prescription._id}>
                    <td>
                      <strong>{prescription.reference}</strong>
                    </td>

                    <td>{prescription.patient}</td>

                    <td>
                      <div className="prescription-medicine-list">
                        {prescriptionMedicines.map((item, index) => (
                          <span key={`${prescription._id}-${index}`}>
                            {index + 1}. {item.medicineName || item.medicine?.name || "Medicine"}
                          </span>
                        ))}
                        {prescriptionMedicines.length === 0 && "—"}
                      </div>
                    </td>

                    <td>{formatDate(prescription.createdAt)}</td>

                    <td>
                      <span
                        className={`pill ${
                          prescription.status === "Verified"
                            ? "green-pill"
                            : "orange-pill"
                        }`}
                      >
                        {prescription.status}
                      </span>
                    </td>

                    <td>
                      {prescription.status === "Pending" ? (
                        <button
                          className="btn small secondary"
                          disabled={isVerifying}
                          onClick={() => handleVerify(prescription)}
                        >
                          {isVerifying ? (
                            <Loader2 size={14} className="spin" />
                          ) : (
                            <ShieldCheck size={14} />
                          )}
                          Verify
                        </button>
                      ) : (
                        <span className="muted verified-label">
                          <CheckCircle size={14} />
                          Verified
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="modal prescription-modal">
            <div className="modal-header">
              <div>
                <h3>New prescription</h3>
                <p className="muted">
                  Add all medicines prescribed for this patient.
                </p>
              </div>

              <button
                type="button"
                className="icon-btn"
                onClick={closeModal}
                disabled={isCreating}
              >
                <X size={19} />
              </button>
            </div>

            {errorMessage && (
              <div className="alert error-alert">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Patient name *</label>
                <div className="prescription-input">
                  <User size={17} />
                  <input
                    value={form.patient}
                    onChange={handlePatientChange}
                    placeholder="Enter patient full name"
                    required
                  />
                </div>
              </div>

              <div className="prescription-medicines-heading">
                <div>
                  <h4>Prescribed medicines</h4>
                  <p className="muted">
                    Enter the instructions exactly as prescribed.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn secondary small"
                  onClick={addMedicine}
                  disabled={isCreating || form.medicines.length >= 30}
                >
                  <Plus size={15} />
                  Add medicine
                </button>
              </div>

              {form.medicines.map((item, index) => (
                <div className="prescription-medicine-card" key={index}>
                  <div className="prescription-medicine-card-header">
                    <strong>
                      <Pill size={16} />
                      Medicine {index + 1}
                    </strong>

                    {form.medicines.length > 1 && (
                      <button
                        type="button"
                        className="prescription-remove-medicine"
                        onClick={() => removeMedicine(index)}
                        disabled={isCreating}
                        title="Remove medicine"
                      >
                        <Trash2 size={15} />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="form-group">
                    <label>Medicine *</label>
                    <div className="prescription-input">
                      <Pill size={17} />
                      <select
                        value={item.medicine}
                        onChange={(e) =>
                          handleMedicineChange(index, "medicine", e.target.value)
                        }
                        required
                        disabled={medicinesLoading || isCreating}
                      >
                        <option value="">
                          {medicinesLoading
                            ? "Loading medicines..."
                            : "Select medicine"}
                        </option>

                        {medicines.map((medicine) => (
                          <option
                            key={medicine._id}
                            value={medicine._id}
                          >
                            {medicine.name}
                            {medicine.batch ? ` - ${medicine.batch}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="prescription-fields-grid">
                    <div className="form-group">
                      <label>Dose *</label>
                      <input
                        className="prescription-field"
                        value={item.dose}
                        onChange={(e) =>
                          handleMedicineChange(index, "dose", e.target.value)
                        }
                        placeholder="As prescribed, e.g. 1 tablet"
                        required
                        disabled={isCreating}
                      />
                    </div>

                    <div className="form-group">
                      <label>Frequency *</label>
                      <select
                        className="prescription-field"
                        value={item.frequency}
                        onChange={(e) =>
                          handleMedicineChange(index, "frequency", e.target.value)
                        }
                        required
                        disabled={isCreating}
                      >
                        <option value="">Select frequency</option>
                        {FREQUENCIES.map((frequency) => (
                          <option
                            key={frequency.value}
                            value={frequency.value}
                          >
                            {frequency.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Duration *</label>
                      <input
                        className="prescription-field"
                        value={item.duration}
                        onChange={(e) =>
                          handleMedicineChange(index, "duration", e.target.value)
                        }
                        placeholder="e.g. 5 days"
                        required
                        disabled={isCreating}
                      />
                    </div>

                    <div className="form-group">
                      <label>Quantity to dispense *</label>
                      <input
                        className="prescription-field"
                        type="number"
                        min="1"
                        step="1"
                        value={item.quantity}
                        onChange={(e) =>
                          handleMedicineChange(index, "quantity", e.target.value)
                        }
                        placeholder="Quantity"
                        required
                        disabled={isCreating}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Additional instructions</label>
                    <input
                      className="prescription-field"
                      value={item.instructions}
                      onChange={(e) =>
                        handleMedicineChange(index, "instructions", e.target.value)
                      }
                      placeholder="e.g. Take after meals, if specified"
                      disabled={isCreating}
                    />
                  </div>
                </div>
              ))}

              {!medicinesLoading && medicines.length === 0 && (
                <small className="muted">
                  No medicines available. Register a medicine first.
                </small>
              )}

              <div className="prescription-frequency-note">
                Frequency abbreviations are shown with their meanings.
                Confirm every instruction against the prescriber's directions.
                OD can be ambiguous in some clinical contexts; clarify whenever
                there is uncertainty.
              </div>

              <div className="form-group">
                <label>General prescription notes</label>
                <textarea
                  value={form.notes}
                  onChange={handleNotesChange}
                  placeholder="Additional notes for this prescription..."
                  rows={3}
                  disabled={isCreating}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={closeModal}
                  disabled={isCreating}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn primary"
                  disabled={
                    isCreating ||
                    medicinesLoading ||
                    medicines.length === 0
                  }
                >
                  {isCreating ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      Saving...
                    </>
                  ) : (
                    "Save prescription"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default PrescriptionsPage;
