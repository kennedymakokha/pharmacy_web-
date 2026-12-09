
import React, { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  Plus,
  Check,
  Search,
  X,
  RefreshCw,
  Package,
  Printer,
} from "lucide-react";

import FormModal from "../../components/FormModal";
import { useGetMedicinesQuery } from "../../app/services/medicineApi";
import {
  useGetSuppliersQuery,
  useCreateSupplierMutation,
} from "../../app/services/supplierApi";
import { useGetMyPharmacyQuery } from "../../app/services/pharmacyApi";
import { printReceipt } from "../../app/services/printerService";
import {
  useGetPurchasesQuery,
  useCreatePurchaseMutation,
  useReceivePurchaseMutation,
} from "../../app/services/purchaseApi";

const getErrorMessage = (error) =>
  error?.data?.message || error?.error || "Something went wrong. Please try again.";

const formatMoney = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function PurchasesPage() {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    supplier: "",
    medicine: "",
    quantity: "1",
    unitCost: "",
  });
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [printingPurchaseId, setPrintingPurchaseId] = useState("");
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [newSupplierForm, setNewSupplierForm] = useState({
    name: "",
    phone: "",
    email: "",
    contactPerson: "",
    address: "",
  });
  const [newSupplierError, setNewSupplierError] = useState("");

  const auth = useSelector((state) => state.auth);
  const isOffline = Boolean(auth?.offline);
  const { data: pharmacyResponse } = useGetMyPharmacyQuery(undefined, {
    skip: isOffline,
  });
  const pharmacy = isOffline ? auth?.pharmacy : pharmacyResponse?.data;

  const {
    data: suppliersResponse,
    isLoading: suppliersLoading,
  } = useGetSuppliersQuery(
    { page: 1, limit: 100, search: "" },
    { skip: isOffline }
  );
  const suppliers = suppliersResponse?.data || [];
  const [createSupplier, { isLoading: creatingSupplier }] =
    useCreateSupplierMutation();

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

  const {
    data: purchasesResponse,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetPurchasesQuery({
    page: 1,
    limit: 100,
    search,
    status: statusFilter,
  });

  const {
    data: medicinesResponse,
    isLoading: medicinesLoading,
  } = useGetMedicinesQuery({
    page: 1,
    limit: 1000,
    search: "",
    category: "",
  });

  const [createPurchase, { isLoading: creating }] =
    useCreatePurchaseMutation();

  const [receivePurchase, { isLoading: receiving }] =
    useReceivePurchaseMutation();

  const purchases = purchasesResponse?.data || [];
  const medicines = medicinesResponse?.data || [];

  const selectedMedicine = useMemo(
    () => medicines.find((medicine) => medicine._id === form.medicine),
    [medicines, form.medicine]
  );

  const totalCost =
    Number(form.quantity || 0) * Number(form.unitCost || 0);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFormError("");
    setSuccessMessage("");
  };

  const resetForm = () => {
    setForm({
      supplier: "",
      medicine: "",
      quantity: "1",
      unitCost: "",
    });
    setFormError("");
  };

  const openSupplierModal = () => {
    setNewSupplierForm({
      name: "",
      phone: "",
      email: "",
      contactPerson: "",
      address: "",
    });
    setNewSupplierError("");
    setShowSupplierModal(true);
  };

  const updateNewSupplierField = (key, value) => {
    setNewSupplierForm((current) => ({ ...current, [key]: value }));
    setNewSupplierError("");
  };

  const handleCreateSupplier = async (event) => {
    event.preventDefault();
    setNewSupplierError("");

    const payload = {
      name: newSupplierForm.name.trim(),
      phone: newSupplierForm.phone.trim(),
      email: newSupplierForm.email.trim(),
      contactPerson: newSupplierForm.contactPerson.trim(),
      address: newSupplierForm.address.trim(),
    };

    if (!payload.name || !payload.phone) {
      setNewSupplierError("Supplier name and phone number are required.");
      return;
    }

    try {
      const response = await createSupplier(payload).unwrap();
      const supplier =
        response?.data?.supplier ||
        response?.data ||
        response?.supplier ||
        response;

      if (!supplier?.name) {
        throw new Error(
          "Supplier was saved, but its name could not be loaded. Please select it from the supplier list."
        );
      }

      updateForm("supplier", supplier.name);
      setShowSupplierModal(false);
      setSuccessMessage(`${supplier.name} added and selected for this order.`);
    } catch (error) {
      setNewSupplierError(
        error?.data?.message || error?.message || "Unable to add supplier."
      );
    }
  };

  const handleCreatePurchase = async (event) => {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    if (!form.supplier.trim()) {
      setFormError("Enter the supplier name.");
      return;
    }

    if (!form.medicine) {
      setFormError("Select a medicine.");
      return;
    }

    const quantity = Number(form.quantity);
    const unitCost = Number(form.unitCost);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setFormError("Quantity must be a whole number greater than zero.");
      return;
    }

    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setFormError("Enter a valid buying cost.");
      return;
    }

    try {
      const response = await createPurchase({
        supplier: form.supplier.trim(),
        medicine: form.medicine,
        quantity,
        unitCost,
      }).unwrap();

      const savedPurchase = response?.data ?? response;

      resetForm();
      setShowForm(false);

      try {
        await printReceipt({
          type: "purchase",
          pharmacy: receiptPharmacy,
          purchase: {
            orderNumber: savedPurchase.orderNumber,
            createdAt: savedPurchase.createdAt,
            supplier: savedPurchase.supplier,
            medicineName: savedPurchase.medicineName,
            quantity: savedPurchase.quantity,
            unitCost: savedPurchase.unitCost,
            totalCost: savedPurchase.totalCost,
            status: savedPurchase.status,
            receivedAt: savedPurchase.receivedAt,
          },
        });

        setSuccessMessage(
          `Purchase order ${savedPurchase.orderNumber} saved and printed successfully.`
        );
      } catch (printError) {
        setSuccessMessage(
          `Purchase order ${savedPurchase.orderNumber} saved successfully, but printing failed: ${getErrorMessage(printError)}`
        );
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const handleReceive = async (purchase) => {
    const confirmed = window.confirm(
      `Confirm that ${purchase.quantity} units of ${purchase.medicineName} have been delivered?`
    );

    if (!confirmed) return;

    setSuccessMessage("");
    setFormError("");

    try {
      const response = await receivePurchase(purchase._id).unwrap();
      const savedPurchase = response?.data ?? response;

      try {
        await printReceipt({
          type: "purchase",
          pharmacy: receiptPharmacy,
          purchase: {
            orderNumber: savedPurchase.orderNumber,
            createdAt: savedPurchase.createdAt,
            supplier: savedPurchase.supplier,
            medicineName: savedPurchase.medicineName,
            quantity: savedPurchase.quantity,
            unitCost: savedPurchase.unitCost,
            totalCost: savedPurchase.totalCost,
            status: savedPurchase.status,
            receivedAt: savedPurchase.receivedAt,
          },
        });

        setSuccessMessage(
          `${savedPurchase.orderNumber} received, stock updated and Goods Received Note printed successfully.`
        );
      } catch (printError) {
        setSuccessMessage(
          `${savedPurchase.orderNumber} received and stock updated successfully, but Goods Received Note printing failed: ${getErrorMessage(printError)}`
        );
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const handlePrintPurchase = async (purchase) => {
    setPrintingPurchaseId(purchase._id);
    setFormError("");
    setSuccessMessage("");

    try {
      await printReceipt({
        type: "purchase",
        pharmacy: receiptPharmacy,
        purchase: {
          orderNumber: purchase.orderNumber,
          createdAt: purchase.createdAt,
          supplier: purchase.supplier,
          medicineName: purchase.medicineName,
          quantity: purchase.quantity,
          unitCost: purchase.unitCost,
          totalCost: purchase.totalCost,
          status: purchase.status,
          receivedAt: purchase.receivedAt,
        },
      });

      setSuccessMessage(
        `${purchase.status === "Received" ? "Goods Received Note" : "Purchase Order"} ${purchase.orderNumber} sent to printer.`
      );
    } catch (err) {
      setFormError(`Printing failed: ${getErrorMessage(err)}`);
    } finally {
      setPrintingPurchaseId("");
    }
  };

  return (
    <div className="panel">
      <div className="toolbar">
        <p className="muted">
          Create supplier orders and record deliveries.
        </p>

        {(!isOffline || showForm) && (
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setShowForm((current) => !current);
              setFormError("");
              setSuccessMessage("");
            }}
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? "Close form" : "Create purchase order"}
          </button>
        )}
      </div>

      {successMessage && (
        <div className="purchase-message success">
          <Check size={16} />
          {successMessage}
        </div>
      )}

      {formError && !showForm && (
        <div className="purchase-message error">{formError}</div>
      )}

      {showForm && !isOffline && (
        <form className="purchase-form" onSubmit={handleCreatePurchase}>
          <div className="purchase-form-heading">
            <div>
              <h3>New purchase order</h3>
              <p className="muted">
                The medicine stock will only increase after delivery is received.
              </p>
            </div>
          </div>

          <div className="purchase-form-grid">
            <div className="purchase-field">
              <span>Supplier *</span>
              <div className="purchase-supplier-select">
                <select
                  value={form.supplier}
                  onChange={(e) => updateForm("supplier", e.target.value)}
                  required
                  disabled={suppliersLoading}
                >
                  <option value="">
                    {suppliersLoading ? "Loading suppliers..." : "Select supplier"}
                  </option>
                  {suppliers.map((supplier) => (
                    <option key={supplier._id} value={supplier.name}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn secondary purchase-add-supplier"
                  onClick={openSupplierModal}
                >
                  <Plus size={16} />
                  Add new
                </button>
              </div>
            </div>

            <label className="purchase-field">
              <span>Medicine *</span>
              <select
                value={form.medicine}
                onChange={(e) => updateForm("medicine", e.target.value)}
                required
                disabled={medicinesLoading}
              >
                <option value="">
                  {medicinesLoading ? "Loading medicines..." : "Select medicine"}
                </option>

                {medicines.map((medicine) => (
                  <option key={medicine._id} value={medicine._id}>
                    {medicine.name} — Stock: {medicine.quantity}
                  </option>
                ))}
              </select>
            </label>

            <label className="purchase-field">
              <span>Quantity *</span>
              <input
                type="number"
                min="1"
                step="1"
                value={form.quantity}
                onChange={(e) => updateForm("quantity", e.target.value)}
                required
              />
            </label>

            <label className="purchase-field">
              <span>Buying cost per unit (KES) *</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.unitCost}
                onChange={(e) => updateForm("unitCost", e.target.value)}
                placeholder="0.00"
                required
              />
            </label>
          </div>

          {selectedMedicine && (
            <div className="purchase-stock-info">
              <Package size={17} />
              <span>
                Current stock: <strong>{selectedMedicine.quantity}</strong>
              </span>
              <span>
                New stock after receipt:{" "}
                <strong>
                  {Number(selectedMedicine.quantity || 0) +
                    Math.max(0, Number(form.quantity || 0))}
                </strong>
              </span>
            </div>
          )}

          <div className="purchase-total">
            <span>Order total</span>
            <strong>{formatMoney(totalCost)}</strong>
          </div>

          {formError && (
            <div className="purchase-message error">{formError}</div>
          )}

          <div className="purchase-form-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn primary"
              disabled={creating || medicinesLoading}
            >
              {creating ? "Creating..." : "Create order"}
            </button>
          </div>
        </form>
      )}

      <div className="purchase-filters">
        <div className="purchase-search">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, supplier or medicine..."
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter purchase status"
        >
          <option value="">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="Received">Received</option>
        </select>

        <button
          type="button"
          className="btn secondary"
          onClick={refetch}
          disabled={isFetching}
          title="Refresh purchase orders"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {isError && (
        <div className="purchase-message error">
          {getErrorMessage(error)}
          <button type="button" className="btn small secondary" onClick={refetch}>
            Retry
          </button>
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order no.</th>
              <th>Date</th>
              <th>Supplier</th>
              <th>Medicine</th>
              <th>Quantity</th>
              <th>Total cost</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="empty-cell">
                  Loading purchase orders...
                </td>
              </tr>
            ) : purchases.length === 0 ? (
              <tr>
                <td colSpan={8} className="empty-cell">
                  No purchase orders found.
                </td>
              </tr>
            ) : (
              purchases.map((purchase) => (
                <tr key={purchase._id}>
                  <td>{purchase.orderNumber}</td>
                  <td>{formatDate(purchase.createdAt)}</td>
                  <td>{purchase.supplier}</td>
                  <td>{purchase.medicineName}</td>
                  <td>{purchase.quantity}</td>
                  <td>{formatMoney(purchase.totalCost)}</td>

                  <td>
                    <span
                      className={`pill ${
                        purchase.status === "Received"
                          ? "green-pill"
                          : "orange-pill"
                      }`}
                    >
                      {purchase.status}
                    </span>
                  </td>

                  <td>
                    <div className="purchase-form-actions">
                      <button
                        type="button"
                        className="btn small secondary"
                        onClick={() => handlePrintPurchase(purchase)}
                        disabled={printingPurchaseId === purchase._id}
                        title={purchase.status === "Received" ? "Print goods received note" : "Print purchase order"}
                      >
                        <Printer size={14} />
                        {printingPurchaseId === purchase._id ? "Printing..." : "Print"}
                      </button>

                      {purchase.status === "Pending" ? (
                        <button
                          type="button"
                          className="btn small secondary"
                          onClick={() => handleReceive(purchase)}
                          disabled={receiving}
                        >
                          <Check size={14} />
                          Mark received
                        </button>
                      ) : (
                        <span className="muted">Received {formatDate(purchase.receivedAt)}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isFetching && !isLoading && (
        <p className="muted purchase-refreshing">Refreshing purchase orders...</p>
      )}

      {showSupplierModal && (
        <FormModal
          title="Add new supplier"
          description="Create a supplier and select it for this purchase order."
          onClose={() => setShowSupplierModal(false)}
          onSubmit={handleCreateSupplier}
          error={newSupplierError}
          isSubmitting={creatingSupplier}
          submitLabel="Save supplier"
          className="purchase-supplier-modal-form"
        >
          <div className="purchase-supplier-modal-grid">
            <label className="purchase-supplier-modal-field">
              <span>Supplier name *</span>
              <input
                type="text"
                value={newSupplierForm.name}
                onChange={(e) => updateNewSupplierField("name", e.target.value)}
                placeholder="Enter supplier name"
                required
              />
            </label>
            <label className="purchase-supplier-modal-field">
              <span>Phone number *</span>
              <input
                type="tel"
                value={newSupplierForm.phone}
                onChange={(e) => updateNewSupplierField("phone", e.target.value)}
                placeholder="Enter phone number"
                required
              />
            </label>
            <label className="purchase-supplier-modal-field">
              <span>Email</span>
              <input
                type="email"
                value={newSupplierForm.email}
                onChange={(e) => updateNewSupplierField("email", e.target.value)}
                placeholder="supplier@example.com"
              />
            </label>
            <label className="purchase-supplier-modal-field">
              <span>Contact person</span>
              <input
                type="text"
                value={newSupplierForm.contactPerson}
                onChange={(e) => updateNewSupplierField("contactPerson", e.target.value)}
                placeholder="Contact person"
              />
            </label>
            <label className="purchase-supplier-modal-field purchase-supplier-address">
              <span>Address</span>
              <input
                type="text"
                value={newSupplierForm.address}
                onChange={(e) => updateNewSupplierField("address", e.target.value)}
                placeholder="Supplier address"
              />
            </label>
          </div>
        </FormModal>
      )}
    </div>
  );
}

export default PurchasesPage;
