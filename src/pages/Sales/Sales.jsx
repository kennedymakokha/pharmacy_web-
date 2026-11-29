
import React, { useEffect, useMemo, useRef, useState } from "react";

import {
  Pill,
  ShoppingCart,
  Plus,
  CreditCard,
  FileText,
  X,
  Minus,
  Loader2,
  Search,
  CheckCircle,
  Printer,
} from "lucide-react";

import { useGetCustomersQuery } from "../../app/services/customerApi";
import { useGetMedicinesQuery } from "../../app/services/medicineApi";
import { useGetMyPharmacyQuery } from "../../app/services/pharmacyApi";

import {
  getPrinterStatus,
  printReceipt,
} from "../../app/services/printerService";

import {
  useGetSalesQuery,
  useCreateSaleMutation,
  useInitiateMpesaPaymentMutation,
} from "../../app/services/saleApi";

import "./salespage.css";

const money = (amount, currency = "KES") =>
  `${currency === "KES" ? "KSh" : currency} ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getErrorMessage = (error) =>
  error?.data?.message ||
  error?.error ||
  error?.message ||
  "Something went wrong.";

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getCustomerPhone = (customer) =>
  customer?.phone || customer?.phone_number || "";

const normalizeKenyanPhone = (phone) => {
  const value = String(phone || "").replace(/[\s+-]/g, "");

  if (/^0[17]\d{8}$/.test(value)) {
    return `254${value.slice(1)}`;
  }

  if (/^254[17]\d{8}$/.test(value)) {
    return value;
  }

  return null;
};

const getReceiptItems = (items = []) => {
  return items.map((item) => {
    const medicine = item.medicine || item.product || {};

    const quantity = Number(
      item.quantity ?? item.qty ?? 0
    );

    const price = Number(
      item.price ??
      item.sellingPrice ??
      item.unitPrice ??
      medicine.price ??
      0
    );

    return {
      name:
        item.name ||
        item.medicineName ||
        medicine.name ||
        "Medicine",

      quantity,
      price,

      total: Number(
        item.total ??
        item.subtotal ??
        quantity * price
      ),
    };
  });
};

const isPrintableSale = (sale) => {
  const status = String(sale?.status || "").toLowerCase();

  return ![
    "pending",
    "failed",
    "cancelled",
    "canceled",
    "initiated",
    "unpaid",
  ].includes(status);
};

export default function SalesPage() {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountPaid, setAmountPaid] = useState("");

  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCustomerOptions, setShowCustomerOptions] = useState(false);

  const [showMpesaModal, setShowMpesaModal] = useState(false);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [useAnotherMpesaNumber, setUseAnotherMpesaNumber] =
    useState(false);

  const [printerChecking, setPrinterChecking] = useState(false);
  const [printerMessage, setPrinterMessage] = useState("");
  const [printingSaleId, setPrintingSaleId] = useState(null);

  const customerSelectRef = useRef(null);
  const submittingRef = useRef(false);

  // --------------------------------------------------
  // PHARMACY DETAILS
  // --------------------------------------------------

  const {
    data: pharmacyResponse,
    isLoading: pharmacyLoading,
  } = useGetMyPharmacyQuery();

  const pharmacy = pharmacyResponse?.data;

  const primaryColor =
    pharmacy?.branding?.primaryColor || "#16833a";

  const secondaryColor =
    pharmacy?.branding?.secondaryColor || "#12366a";

  const currency = pharmacy?.currency || "KES";

  const receiptPharmacy = useMemo(() => ({
    name: pharmacy?.name || "PHARMACY",
    phone_number: pharmacy?.phone_number || "",
    email: pharmacy?.email || "",
    address: pharmacy?.address || "",
    registration_number: pharmacy?.registration_number || "",
    kra_pin: pharmacy?.kra_pin || "",
    website: pharmacy?.website || "",
    currency,
    logo: pharmacy?.logo || "",
    branding: {
      primaryColor,
      secondaryColor,
      tagline: pharmacy?.branding?.tagline || "",
    },
  }), [pharmacy, currency, primaryColor, secondaryColor]);

  // --------------------------------------------------
  // API QUERIES
  // --------------------------------------------------

  const {
    data: customerResponse,
    isFetching: customersLoading,
    isError: customersError,
  } = useGetCustomersQuery(
    {
      page: 1,
      limit: 10,
      search: customerSearch.trim(),
    },
    {
      skip:
        customerSearch.trim().length < 2 ||
        !!selectedCustomer,
    }
  );

  const customers = Array.isArray(customerResponse?.data)
    ? customerResponse.data
    : [];

  const {
    data: medicineResponse,
    isLoading: medicinesLoading,
    isError: medicinesError,
  } = useGetMedicinesQuery({
    page: 1,
    limit: 1000,
    search: "",
    category: "",
  });

  const {
    data: salesResponse,
    isLoading: salesLoading,
    refetch: refetchSales,
  } = useGetSalesQuery({
    page: 1,
    limit: 10,
  });

  const [createSale, { isLoading: completingSale }] =
    useCreateSaleMutation();

  const [initiateMpesaPayment, { isLoading: completeStkPush }] =
    useInitiateMpesaPaymentMutation();

  const medicines = Array.isArray(medicineResponse?.data)
    ? medicineResponse.data
    : [];

  const sales = Array.isArray(salesResponse?.data)
    ? salesResponse.data
    : [];

  // --------------------------------------------------
  // DERIVED DATA
  // --------------------------------------------------

  const availableMedicines = useMemo(() => {
    const term = search.trim().toLowerCase();

    return medicines.filter((medicine) => {
      const matchesSearch =
        !term ||
        medicine.name?.toLowerCase().includes(term) ||
        medicine.batch?.toLowerCase().includes(term);

      return matchesSearch && Number(medicine.quantity) > 0;
    });
  }, [medicines, search]);

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const paid = amountPaid === "" ? total : Number(amountPaid);
  const change = Math.max(0, paid - total);

  // --------------------------------------------------
  // PRINTER FUNCTIONS
  // --------------------------------------------------

  const handleTestPrinter = async () => {
    setPrinterChecking(true);
    setPrinterMessage("");
    setErrorMessage("");

    try {
      const status = await getPrinterStatus();

      if (!status?.success) {
        throw new Error("Printer service is not available.");
      }

      await printReceipt({
        pharmacy: receiptPharmacy,

        sale: {
          reference: "PRINTER-TEST",
          createdAt: new Date().toISOString(),
          customerName: "Printer Test",
          paymentMethod: "TEST",
          totalAmount: 100,
          amountPaid: 100,
          changeAmount: 0,
        },

        items: [
          {
            name: "Thermal Printer Test",
            quantity: 1,
            price: 100,
            total: 100,
          },
        ],
      });

      setPrinterMessage(
        "Test receipt successfully sent to your Caysn printer."
      );
    } catch (error) {
      setErrorMessage(
        `Printer error: ${getErrorMessage(error)}`
      );
    } finally {
      setPrinterChecking(false);
    }
  };

  // Print an existing sale.
  const handlePrintSale = async (sale) => {
    if (!sale?._id) {
      setErrorMessage("Invalid sale selected for printing.");
      return;
    }

    if (!isPrintableSale(sale)) {
      setErrorMessage(
        "This sale is not yet paid. Its receipt cannot be printed."
      );
      return;
    }

    if (!sale.items?.length) {
      setErrorMessage(
        "This sale has no item details available for printing."
      );
      return;
    }

    setPrintingSaleId(sale._id);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const items = getReceiptItems(sale.items);

      await printReceipt({
        pharmacy: receiptPharmacy,

        sale: {
          ...sale,

          reference: sale.reference || sale._id,

          createdAt:
            sale.createdAt || new Date().toISOString(),

          customerName:
            sale.customerName || "Walk-in Customer",

          paymentMethod: sale.paymentMethod || "",

          totalAmount: Number(sale.totalAmount || 0),

          amountPaid: Number(
            sale.amountPaid ?? sale.totalAmount ?? 0
          ),

          changeAmount: Number(sale.changeAmount || 0),
        },

        items,
      });

      setSuccessMessage(
        `Receipt for ${sale.reference || sale._id} sent to printer.`
      );
    } catch (error) {
      setErrorMessage(
        `Receipt printing failed: ${getErrorMessage(error)}`
      );
    } finally {
      setPrintingSaleId(null);
    }
  };

  // Print newly created sale.
  const printNewSale = async ({
    result,
    cartItems,
    saleTotal,
    payment,
    method,
    customerName,
  }) => {
    const savedSale =
      result?.data?.sale ||
      result?.data ||
      result?.sale ||
      result ||
      {};

    const receiptSale = {
      ...savedSale,

      reference:
        savedSale.reference ||
        result?.data?.reference ||
        savedSale._id ||
        "SALE",

      createdAt:
        savedSale.createdAt ||
        new Date().toISOString(),

      customerName:
        savedSale.customerName ||
        customerName ||
        "Walk-in Customer",

      paymentMethod:
        savedSale.paymentMethod ||
        method,

      totalAmount: Number(
        savedSale.totalAmount ?? saleTotal
      ),

      amountPaid: Number(
        savedSale.amountPaid ?? payment
      ),

      changeAmount: Number(
        savedSale.changeAmount ??
        Math.max(0, payment - saleTotal)
      ),
    };

    const receiptItems = cartItems.map((item) => ({
      name: item.name,
      quantity: item.qty,
      price: item.price,
      total: item.price * item.qty,
    }));

    try {
      await printReceipt({
        pharmacy: receiptPharmacy,
        sale: receiptSale,
        items: receiptItems,
      });

      setSuccessMessage(
        `Sale ${receiptSale.reference} completed and receipt printed successfully.`
      );

      setErrorMessage("");
    } catch (error) {
      setSuccessMessage(
        `Sale ${receiptSale.reference} was saved successfully.`
      );

      setErrorMessage(
        `Sale saved, but receipt printing failed: ${getErrorMessage(error)} You can retry from Sales History.`
      );
    }
  };

  // --------------------------------------------------
  // CART FUNCTIONS
  // --------------------------------------------------

  const addToCart = (medicine) => {
    setErrorMessage("");
    setSuccessMessage("");

    setCart((oldCart) => {
      const existing = oldCart.find(
        (item) => item.id === medicine._id
      );

      if (existing) {
        return oldCart.map((item) =>
          item.id === medicine._id
            ? {
                ...item,
                qty: Math.min(
                  Number(medicine.quantity),
                  item.qty + 1
                ),
              }
            : item
        );
      }

      return [
        ...oldCart,
        {
          id: medicine._id,
          name: medicine.name,
          category: medicine.category?.name || "",
          batch: medicine.batch || "",
          price: Number(medicine.price),
          available: Number(medicine.quantity),
          qty: 1,
        },
      ];
    });
  };

  const updateQuantity = (medicineId, nextQuantity) => {
    setCart((oldCart) =>
      oldCart.map((item) =>
        item.id === medicineId
          ? {
              ...item,
              qty: Math.max(
                1,
                Math.min(item.available, nextQuantity)
              ),
            }
          : item
      )
    );
  };

  const removeFromCart = (medicineId) => {
    setCart((oldCart) =>
      oldCart.filter((item) => item.id !== medicineId)
    );
  };

  // --------------------------------------------------
  // CUSTOMER FUNCTIONS
  // --------------------------------------------------

  const clearSelectedCustomer = () => {
    setSelectedCustomer(null);
    setCustomerSearch("");
    setShowCustomerOptions(false);
  };

  const handleCustomerSearch = (value) => {
    setCustomerSearch(value);
    setSelectedCustomer(null);
    setShowCustomerOptions(true);
  };

  const selectCustomer = (customer) => {
    setSelectedCustomer(customer);
    setCustomerSearch("");
    setShowCustomerOptions(false);
  };

  // --------------------------------------------------
  // SALE SUBMISSION
  // --------------------------------------------------

  const submitSale = async (mpesaPhoneNumber = "") => {
    if (submittingRef.current) return;

    setErrorMessage("");
    setSuccessMessage("");

    const payment = Number(
      amountPaid === "" ? total : amountPaid
    );

    // M-PESA: initiate payment only.
    // A successful STK request does not mean payment is completed.
    if (paymentMethod === "mpesa") {
      if (!mpesaPhoneNumber) {
        setErrorMessage("Enter an M-PESA phone number.");
        return;
      }

      try {
        const result = await initiateMpesaPayment({
          phoneNumber: mpesaPhoneNumber,
          amount: total,
          accountReference: "sale",
          description: "sale",
        }).unwrap();

        setSuccessMessage(
          result.message ||
            "M-PESA payment prompt sent. Ask the customer to enter their PIN."
        );

        setShowMpesaModal(false);
        setMpesaPhone("");
        setUseAnotherMpesaNumber(false);

        return;
      } catch (error) {
        setErrorMessage(getErrorMessage(error));
        return;
      }
    }

    submittingRef.current = true;

    const cartSnapshot = cart.map((item) => ({ ...item }));
    const saleTotal = total;
    const method = paymentMethod;
    const customerName =
      selectedCustomer?.name || "Walk-in Customer";

    try {
      const result = await createSale({
        items: cartSnapshot.map((item) => ({
          medicine: item.id,
          quantity: item.qty,
        })),

        customer: selectedCustomer?._id || null,

        customerName,

        paymentMethod: method,
        amountPaid: payment,
      }).unwrap();

      // Sale has been saved successfully.
      setCart([]);
      clearSelectedCustomer();

      setPaymentMethod("cash");
      setAmountPaid("");

      setShowMpesaModal(false);
      setMpesaPhone("");
      setUseAnotherMpesaNumber(false);

      refetchSales();

      // Printing is independent of sale creation.
      await printNewSale({
        result,
        cartItems: cartSnapshot,
        saleTotal,
        payment,
        method,
        customerName,
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      submittingRef.current = false;
    }
  };

  const handleCompleteSale = async () => {
    setErrorMessage("");
    setSuccessMessage("");
    setPrinterMessage("");

    if (!cart.length) {
      setErrorMessage(
        "Add medicines before completing the sale."
      );
      return;
    }

    const payment = Number(
      amountPaid === "" ? total : amountPaid
    );

    if (!Number.isFinite(payment) || payment < total) {
      setErrorMessage(
        "Amount paid cannot be less than the total payable."
      );
      return;
    }

    if (paymentMethod === "mpesa") {
      setMpesaPhone(getCustomerPhone(selectedCustomer));
      setUseAnotherMpesaNumber(false);
      setShowMpesaModal(true);
      return;
    }

    await submitSale();
  };

  // --------------------------------------------------
  // M-PESA FUNCTIONS
  // --------------------------------------------------

  const confirmMpesaPayment = async () => {
    const normalizedPhone =
      normalizeKenyanPhone(mpesaPhone);

    if (!normalizedPhone) {
      setErrorMessage(
        "Enter a valid Kenyan M-PESA phone number, e.g. 0712345678."
      );
      return;
    }

    setErrorMessage("");
    await submitSale(normalizedPhone);
  };

  const closeMpesaModal = () => {
    if (completeStkPush) return;

    setShowMpesaModal(false);
    setErrorMessage("");
  };

  const handleUseAnotherNumber = (checked) => {
    setUseAnotherMpesaNumber(checked);

    if (checked) {
      setMpesaPhone("");
    } else {
      setMpesaPhone(
        getCustomerPhone(selectedCustomer)
      );
    }

    setErrorMessage("");
  };

  // --------------------------------------------------
  // EFFECTS
  // --------------------------------------------------

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        customerSelectRef.current &&
        !customerSelectRef.current.contains(event.target)
      ) {
        setShowCustomerOptions(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <>
      <div
        className="sales-layout"
        style={{
          "--sales-primary": primaryColor,
          "--sales-secondary": secondaryColor,
        }}
      >
        {/* Medicine selection */}
        <div className="panel">
          <div className="panel-head">
            <h3>
              <Pill /> Select medicines
            </h3>
          </div>

          <div className="sales-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search medicine or batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="medicine-pick-list">
            {medicinesLoading ? (
              <div className="empty-state">
                <Loader2 className="spin" size={20} />
                Loading medicines...
              </div>
            ) : medicinesError ? (
              <p className="muted">
                Failed to load medicines. Please refresh and try again.
              </p>
            ) : availableMedicines.length ? (
              availableMedicines.map((medicine) => {
                const cartItem = cart.find(
                  (item) => item.id === medicine._id
                );

                return (
                  <div
                    className="pick-row"
                    key={medicine._id}
                  >
                    <div>
                      <b>{medicine.name}</b>

                      <small>
                        {medicine.category?.name || "Uncategorised"} ·{" "}
                        {medicine.quantity} available
                      </small>
                    </div>

                    <strong>
                      {money(medicine.price, currency)}
                    </strong>

                    <button
                      type="button"
                      className="btn small primary"
                      disabled={
                        cartItem?.qty >= Number(medicine.quantity)
                      }
                      onClick={() => addToCart(medicine)}
                    >
                      <Plus size={15} />
                      Add
                    </button>
                  </div>
                );
              })
            ) : (
              <p className="muted">
                {search
                  ? "No matching medicines in stock."
                  : "No medicines available in stock."}
              </p>
            )}
          </div>
        </div>

        {/* Current sale */}
        <div className="panel">
          <div className="panel-head">
            <h3>
              <ShoppingCart /> Current sale
            </h3>
          </div>

          {cart.length === 0 ? (
            <div className="empty-state">
              Your cart is empty. Add medicines to begin.
            </div>
          ) : (
            <div className="cart-list">
              {cart.map((item) => (
                <div
                  className="cart-row"
                  key={item.id}
                >
                  <div>
                    <b>{item.name}</b>
                    <small>
                      {money(item.price, currency)} each
                    </small>
                  </div>

                  <div className="qty-control">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      disabled={item.qty <= 1}
                      onClick={() =>
                        updateQuantity(item.id, item.qty - 1)
                      }
                    >
                      <Minus size={13} />
                    </button>

                    <span>{item.qty}</span>

                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      disabled={item.qty >= item.available}
                      onClick={() =>
                        updateQuantity(item.id, item.qty + 1)
                      }
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <b>
                    {money(item.price * item.qty, currency)}
                  </b>

                  <button
                    type="button"
                    className="danger-icon"
                    title="Remove item"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeFromCart(item.id)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Customer */}
          <div className="sale-customer-field">
            <label>Customer</label>

            <div
              className="customer-select"
              ref={customerSelectRef}
            >
              {selectedCustomer ? (
                <div className="selected-customer">
                  <div className="selected-customer-info">
                    <b>{selectedCustomer.name}</b>
                    <small>
                      {getCustomerPhone(selectedCustomer)}
                    </small>
                  </div>

                  <button
                    type="button"
                    className="customer-clear-btn"
                    onClick={clearSelectedCustomer}
                    title="Remove selected customer"
                    aria-label="Remove selected customer"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="customer-select-input">
                    <Search size={16} />

                    <input
                      type="text"
                      placeholder="Search customer by name or phone..."
                      value={customerSearch}
                      onChange={(e) =>
                        handleCustomerSearch(e.target.value)
                      }
                      onFocus={() =>
                        setShowCustomerOptions(true)
                      }
                      autoComplete="off"
                    />
                  </div>

                  {showCustomerOptions &&
                    customerSearch.trim().length >= 2 && (
                      <div className="customer-options">
                        {customersLoading ? (
                          <div className="customer-option-message">
                            <Loader2 size={16} className="spin" />
                            Searching customers...
                          </div>
                        ) : customersError ? (
                          <div className="customer-option-message error">
                            Failed to search customers.
                          </div>
                        ) : customers.length > 0 ? (
                          customers.map((customer) => (
                            <button
                              type="button"
                              className="customer-option"
                              key={customer._id}
                              onClick={() =>
                                selectCustomer(customer)
                              }
                            >
                              <span className="customer-option-avatar">
                                {customer.name
                                  ?.charAt(0)
                                  ?.toUpperCase() || "C"}
                              </span>

                              <span className="customer-option-details">
                                <b>{customer.name}</b>
                                <small>
                                  {getCustomerPhone(customer)}
                                </small>
                              </span>
                            </button>
                          ))
                        ) : (
                          <div className="customer-option-message">
                            No matching customer found.
                          </div>
                        )}
                      </div>
                    )}
                </>
              )}
            </div>

            <small className="walk-in-hint">
              {selectedCustomer
                ? "Selected customer will be attached to this sale."
                : "No customer selected — this sale will be recorded as Walk-in Customer."}
            </small>
          </div>

          {/* Payment method */}
          <div className="sale-customer-field">
            <label>Payment method</label>

            <select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setErrorMessage("");
                setSuccessMessage("");
              }}
            >
              <option value="cash">Cash</option>
              <option value="mpesa">M-PESA</option>
              <option value="card">Card</option>
            </select>
          </div>

          {/* Amount paid */}
          <div className="sale-customer-field">
            <label>Amount paid</label>

            <input
              type="number"
              min={total}
              step="0.01"
              placeholder={String(total)}
              value={amountPaid}
              onChange={(e) =>
                setAmountPaid(e.target.value)
              }
            />
          </div>

          <div className="sale-total">
            <span>Total payable</span>
            <strong>{money(total, currency)}</strong>
          </div>

          <div className="sale-total">
            <span>Change</span>
            <strong>{money(change, currency)}</strong>
          </div>

          {errorMessage && (
            <p className="sale-error">{errorMessage}</p>
          )}

          {successMessage && (
            <p className="sale-success">
              <CheckCircle size={16} />
              {successMessage}
            </p>
          )}

          {printerMessage && (
            <p className="sale-success">
              <Printer size={16} />
              {printerMessage}
            </p>
          )}

          <button
            type="button"
            className="btn primary full"
            disabled={
              !cart.length ||
              completingSale ||
              pharmacyLoading
            }
            onClick={handleCompleteSale}
          >
            {completingSale ? (
              <>
                <Loader2 size={17} className="spin" />
                Processing sale...
              </>
            ) : pharmacyLoading ? (
              "Loading pharmacy..."
            ) : (
              <>
                <CreditCard size={17} />
                Complete sale
              </>
            )}
          </button>

          <button
            type="button"
            className="btn full"
            style={{ marginTop: 10 }}
            disabled={printerChecking}
            onClick={handleTestPrinter}
          >
            {printerChecking ? (
              <>
                <Loader2 size={16} className="spin" />
                Testing printer...
              </>
            ) : (
              <>
                <Printer size={16} />
                Test thermal printer
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sales history */}
      <div className="panel">
        <div className="panel-head">
          <h3>
            <FileText /> Sales history
          </h3>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Receipt</th>
              </tr>
            </thead>

            <tbody>
              {salesLoading ? (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    Loading sales...
                  </td>
                </tr>
              ) : sales.length ? (
                sales.map((sale) => (
                  <tr key={sale._id}>
                    <td>{sale.reference || sale._id}</td>
                    <td>{formatDate(sale.createdAt)}</td>
                    <td>{sale.customerName || "Walk-in Customer"}</td>
                    <td>{sale.items?.length || 0}</td>
                    <td>
                      {money(sale.totalAmount, currency)}
                    </td>
                    <td>
                      {String(
                        sale.paymentMethod || ""
                      ).toUpperCase()}
                    </td>
                    <td>
                      <span className="pill green-pill">
                        {sale.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn small"
                        disabled={
                          !isPrintableSale(sale) ||
                          printingSaleId === sale._id
                        }
                        onClick={() => handlePrintSale(sale)}
                        title="Print receipt"
                      >
                        {printingSaleId === sale._id ? (
                          <Loader2
                            size={14}
                            className="spin"
                          />
                        ) : (
                          <Printer size={14} />
                        )}

                        Print
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    No sales recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* M-PESA modal */}
      {showMpesaModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeMpesaModal();
            }
          }}
        >
          <div
            className="modal-card mpesa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mpesa-modal-title"
          >
            <div className="modal-head">
              <div>
                <h3 id="mpesa-modal-title">
                  <CreditCard size={20} />
                  M-PESA Payment
                </h3>

                <p>
                  Enter the number that should receive the STK Push.
                </p>
              </div>

              <button
                type="button"
                className="danger-icon"
                onClick={closeMpesaModal}
                disabled={completeStkPush}
                aria-label="Close M-PESA modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mpesa-amount">
              <small>Amount to pay</small>
              <strong>{money(total, currency)}</strong>
            </div>

            {selectedCustomer ? (
              <>
                <div className="mpesa-customer">
                  <div>
                    <b>{selectedCustomer.name}</b>
                    <small>
                      {getCustomerPhone(selectedCustomer) ||
                        "No phone number saved"}
                    </small>
                  </div>
                </div>

                <label className="mpesa-checkbox">
                  <input
                    type="checkbox"
                    checked={useAnotherMpesaNumber}
                    onChange={(e) =>
                      handleUseAnotherNumber(e.target.checked)
                    }
                  />

                  <span>Use another phone number</span>
                </label>

                {useAnotherMpesaNumber && (
                  <div className="sale-customer-field">
                    <label>M-PESA phone number</label>

                    <input
                      type="tel"
                      placeholder="e.g. 0712345678"
                      value={mpesaPhone}
                      onChange={(e) =>
                        setMpesaPhone(e.target.value)
                      }
                      autoFocus
                    />
                  </div>
                )}

                {!useAnotherMpesaNumber &&
                  !getCustomerPhone(selectedCustomer) && (
                    <p className="sale-error">
                      This customer has no saved phone number.
                      Select "Use another phone number" to enter one.
                    </p>
                  )}
              </>
            ) : (
              <div className="sale-customer-field">
                <label>M-PESA phone number</label>

                <input
                  type="tel"
                  placeholder="e.g. 0712345678"
                  value={mpesaPhone}
                  onChange={(e) =>
                    setMpesaPhone(e.target.value)
                  }
                  autoFocus
                />

                <small>
                  This is a walk-in customer. Enter the phone number
                  to receive the payment request.
                </small>
              </div>
            )}

            {errorMessage && (
              <p className="sale-error">{errorMessage}</p>
            )}

            <div className="mpesa-modal-actions">
              <button
                type="button"
                className="btn"
                disabled={completeStkPush}
                onClick={closeMpesaModal}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn primary"
                disabled={completeStkPush}
                onClick={confirmMpesaPayment}
              >
                {completeStkPush ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Sending request...
                  </>
                ) : (
                  <>
                    <CreditCard size={16} />
                    Send STK Push
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
