import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Building2,
  ShieldCheck,
  Archive,
  Bell,
  Palette,
  Save,
  Loader2,
  Printer,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Usb,
  Bluetooth,
  Wifi,
  Search,
} from "lucide-react";

import {
  useGetMyPharmacyQuery,
  useUpdateMyPharmacyMutation,
} from "../../app/services/pharmacyApi";
import "./settings.css";
import {
  getPrinterStatus,
  getAvailablePrinters,
  getAvailableBluetoothDevices,
  configurePrinter,
  printReceipt,
  pairPrinterAutomatically,
} from "../../app/services/printerService";



function SettingsPage({ notify }) {
  const { data, isLoading, isError } = useGetMyPharmacyQuery();

  const [updatePharmacy, { isLoading: isSaving }] =
    useUpdateMyPharmacyMutation();

  const pharmacy = data?.data;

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

  // Printer state
  const [printerStatus, setPrinterStatus] = useState(null);
  const [printers, setPrinters] = useState([]);
  const [bluetoothDevices, setBluetoothDevices] = useState([]);

  const [connectionType, setConnectionType] = useState("usb");
  const [paperProfile, setPaperProfile] = useState("58mm");

  const [selectedPrinter, setSelectedPrinter] = useState("");
  const [selectedBluetoothAddress, setSelectedBluetoothAddress] = useState("");

  const [bluetoothName, setBluetoothName] = useState("");
  const [bluetoothChannel, setBluetoothChannel] = useState(1);
  const [bluetoothDevicePath, setBluetoothDevicePath] =
    useState("/dev/rfcomm0");

  const [printerLoading, setPrinterLoading] = useState(true);
  const [bluetoothLoading, setBluetoothLoading] = useState(false);
  const [printerSaving, setPrinterSaving] = useState(false);
  const [printerTesting, setPrinterTesting] = useState(false);
  const [printerError, setPrinterError] = useState("");

  // Automatic printer pairing state
  const [printerPaired, setPrinterPaired] = useState(false);
  const [printerPairing, setPrinterPairing] = useState(false);
  const [printerPairingMessage, setPrinterPairingMessage] = useState(
    "Connect to the printer agent to begin."
  );

  // ---------------------------------------------
  // PHARMACY DATA
  // ---------------------------------------------
  const notifyRef = useRef(notify);

  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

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
  // BLUETOOTH DEVICE DISCOVERY
  // ---------------------------------------------

 const refreshBluetoothDevices = useCallback(async () => {
  setBluetoothLoading(true);
  setPrinterError("");

  try {
    const devices = await getAvailableBluetoothDevices();

    const deviceList = Array.isArray(devices) ? devices : [];

    setBluetoothDevices(deviceList);

    notifyRef.current?.(
      deviceList.length
        ? `${deviceList.length} Bluetooth device(s) found`
        : "No paired Bluetooth devices found"
    );
  } catch (error) {
    setPrinterError(
      error.message || "Could not discover Bluetooth devices"
    );
  } finally {
    setBluetoothLoading(false);
  }
}, []);

  // ---------------------------------------------
  // PRINTER STATUS AND DISCOVERY
  // ---------------------------------------------

const refreshPrinter = useCallback(async () => {
  setPrinterLoading(true);
  setPrinterError("");

  try {
    const status = await getPrinterStatus();

    setPrinterStatus(status);
    setConnectionType(status.connectionType || "usb");
    setPaperProfile(status.paperProfile || "58mm");

    if (status.connectionType === "bluetooth") {
      setSelectedBluetoothAddress(
        status.bluetoothAddress || ""
      );

      setBluetoothName(status.bluetoothName || status.printer || "");

      setBluetoothChannel(status.bluetoothChannel || 1);

      setBluetoothDevicePath(
        status.bluetoothDevicePath || "/dev/rfcomm0"
      );
    } else {
      setSelectedPrinter(status.printer || "");
    }

    const usbResult = await getAvailablePrinters()
      .then((value) => ({
        success: true,
        value: Array.isArray(value) ? value : [],
      }))
      .catch(() => ({
        success: false,
        value: [],
      }));

    setPrinters(usbResult.value);

    if (status.connectionType === "bluetooth") {
      await refreshBluetoothDevices();
    }
  } catch (error) {
    setPrinterStatus(null);
    setPrinters([]);

    setPrinterError(
      error.message || "Cannot connect to Printer Agent"
    );
  } finally {
    setPrinterLoading(false);
  }
}, [refreshBluetoothDevices]);
  useEffect(() => {
    refreshPrinter();
  }, [refreshPrinter]);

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

  const handleSave = async (e) => {
    e.preventDefault();

    try {
      await updatePharmacy(form).unwrap();
      notify?.("Pharmacy settings saved successfully");
    } catch (error) {
      notify?.(error?.data?.message || "Failed to save pharmacy settings");
    }
  };

  // ---------------------------------------------
  // BLUETOOTH SELECTION
  // ---------------------------------------------

  const handleBluetoothSelection = (address) => {
    setSelectedBluetoothAddress(address);

    const device = bluetoothDevices.find((item) => item.address === address);

    if (device) {
      setBluetoothName(device.name);
    }
  };

  // ---------------------------------------------
  // PRINTER TOKEN PAIRING
  // ---------------------------------------------

  const handlePairPrinter = async () => {
    setPrinterPairing(true);
    setPrinterPairingMessage("Connecting to the printer agent...");
    setPrinterError("");

    try {
      await pairPrinterAutomatically();

      setPrinterPaired(true);
      setPrinterPairingMessage(
        "This browser is securely connected to the printer."
      );

      notify?.("Printer connected successfully");
    } catch (error) {
      setPrinterPaired(false);
      setPrinterPairingMessage(
        error.message || "Automatic printer pairing failed."
      );
    } finally {
      setPrinterPairing(false);
    }
  };

  // ---------------------------------------------
  // SAVE PRINTER CONFIGURATION
  // ---------------------------------------------

  const handleConfigurePrinter = async () => {
    if (!printerPaired) {
      setPrinterError("Pair this browser with the printer before configuring it.");
      return;
    }

    setPrinterSaving(true);
    setPrinterError("");

    try {
      if (connectionType === "usb") {
        if (!selectedPrinter) {
          throw new Error("Please select a USB printer");
        }

        await configurePrinter({
          connectionType: "usb",
          printerName: selectedPrinter,
          paperProfile,
        });
      } else {
        if (!selectedBluetoothAddress) {
          throw new Error("Please select a Bluetooth printer");
        }

        await configurePrinter({
          connectionType: "bluetooth",
          bluetoothName,
          bluetoothAddress: selectedBluetoothAddress,
          bluetoothChannel: Number(bluetoothChannel),
          bluetoothDevicePath,
          paperProfile,
        });
      }

      await refreshPrinter();

      notify?.("Printer configured successfully");
    } catch (error) {
      setPrinterError(error.message);
      notify?.(error.message || "Failed to configure printer");
    } finally {
      setPrinterSaving(false);
    }
  };

  // ---------------------------------------------
  // TEST PRINTING
  // ---------------------------------------------

  const handleTestPrinter = async () => {
    if (!printerPaired) {
      setPrinterError("Pair this browser with the printer before testing it.");
      return;
    }

    if (!printerStatus?.configured) {
      notify?.("Please configure a printer first");
      return;
    }

    setPrinterTesting(true);
    setPrinterError("");

    try {
      const receiptPharmacy = {
        name: pharmacy?.name || "TEST PHARMACY",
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
      };

      const sale = {
        reference: `TEST-${Date.now()}`,
        createdAt: new Date().toISOString(),
        customerName: "Printer Test",
        paymentMethod: "CASH",
        totalAmount: 100,
        amountPaid: 100,
        changeAmount: 0,
      };

      const items = [
        {
          name: "Printer test item",
          quantity: 1,
          price: 100,
          total: 100,
        },
      ];

      await printReceipt({
        pharmacy: receiptPharmacy,
        sale,
        items,
      });

      notify?.("Test receipt sent to printer successfully");
    } catch (error) {
      setPrinterError(error.message);
      notify?.(error.message || "Test printing failed");
    } finally {
      setPrinterTesting(false);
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

          <label>
            Pharmacy logo URL
            <input
              name="logo"
              value={form.logo}
              onChange={handleChange}
              placeholder="https://example.com/logo.png"
            />
          </label>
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
              {form.logo && (
                <img
                  src={form.logo}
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

      {/* PRINTER CONFIGURATION */}

      <div className="panel printer-settings-panel">
        <div className="printer-settings-heading">
          <div>
            <h3>
              <Printer /> Receipt printer
            </h3>

            <p className="muted">
              Connect a USB or Bluetooth thermal receipt printer.
            </p>
          </div>

          <button
            type="button"
            className="btn secondary printer-refresh-btn"
            onClick={refreshPrinter}
            disabled={printerLoading}
          >
            <RefreshCw
              size={16}
              className={printerLoading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* AGENT STATUS */}

        <div className="printer-status-card">
          <div className="printer-status-icon">
            {printerLoading ? (
              <Loader2 className="animate-spin" />
            ) : printerStatus ? (
              <CheckCircle2 />
            ) : (
              <AlertCircle />
            )}
          </div>

          <div className="printer-status-details">
            <strong>
              {printerLoading
                ? "Checking printer agent..."
                : printerStatus
                  ? "Printer agent connected"
                  : "Printer agent unavailable"}
            </strong>

            <small>
              {printerLoading
                ? "Please wait"
                : printerStatus
                  ? `Running on ${printerStatus.platform || "your computer"}`
                  : "Start the Pharmacy Printer Agent on this computer"}
            </small>
          </div>

          <span
            className={`printer-status-badge ${
              printerStatus ? "online" : "offline"
            }`}
          >
            {printerStatus ? "Online" : "Offline"}
          </span>
        </div>

        {/* PRINTER SECURITY AND PAIRING */}

        <div className="printer-pairing-card">
          <div className="printer-pairing-heading">
            <ShieldCheck size={20} />
            <div>
              <strong>Secure printer pairing</strong>
              <p className="muted">
                Pair this browser with the printer agent installed on this computer.
              </p>
            </div>
          </div>

          <div className="printer-pairing-status">
            <span className={`printer-pairing-indicator ${printerPaired ? "paired" : "unpaired"}`} />
            <strong>{printerPaired ? "Browser paired" : "Browser not paired"}</strong>
          </div>

          {!printerPaired && (
            <button
              type="button"
              className="btn primary"
              onClick={handlePairPrinter}
              disabled={printerPairing}
            >
              {printerPairing ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <RefreshCw size={16} />
                  Reconnect printer
                </>
              )}
            </button>
          )}

          {printerPairingMessage && (
            <p className={`printer-pairing-message ${printerPaired ? "success" : ""}`}>
              {printerPairingMessage}
            </p>
          )}

          <p className="muted printer-pairing-help">
            The browser connects securely to the printer agent automatically.
            No installation token or terminal commands are required.
          </p>
        </div>

        {printerError && (
          <div className="printer-error">
            <AlertCircle size={16} />
            <span>{printerError}</span>
          </div>
        )}

        {/* CONNECTION TYPE */}

        <div className="printer-selection">
          <label>Printer connection type</label>

          <div className="printer-connection-options">
            <button
              type="button"
              className={`printer-connection-option ${
                connectionType === "usb" ? "active" : ""
              }`}
              onClick={() => setConnectionType("usb")}
            >
              <Usb size={19} />
              <span>
                <strong>USB</strong>
                <small>Connected through USB / CUPS</small>
              </span>
            </button>

            <button
              type="button"
              className={`printer-connection-option ${
                connectionType === "bluetooth" ? "active" : ""
              }`}
              onClick={() => setConnectionType("bluetooth")}
            >
              <Bluetooth size={19} />
              <span>
                <strong>Bluetooth</strong>
                <small>Wireless RFCOMM printer</small>
              </span>
            </button>
          </div>
        </div>

        {/* THERMAL PAPER PROFILE */}

        <div className="printer-selection">
          <label htmlFor="printer-paper-profile">Thermal paper width</label>

          <select
            id="printer-paper-profile"
            value={paperProfile}
            onChange={(e) => setPaperProfile(e.target.value)}
            disabled={!printerStatus || printerLoading}
          >
            <option value="58mm">58mm — Compact receipt</option>
            <option value="80mm">80mm — Standard receipt</option>
            <option value="100mm">100mm — Wide receipt</option>
          </select>

          <p className="muted">
            Choose the paper width supported by your thermal printer.
            Save printer settings to apply the selected profile.
          </p>
        </div>

        {/* USB SELECTION */}

        {connectionType === "usb" && (
          <div className="printer-selection">
            <label htmlFor="printer-selection">Installed USB printers</label>

            <select
              id="printer-selection"
              value={selectedPrinter}
              onChange={(e) => setSelectedPrinter(e.target.value)}
              disabled={
                !printerStatus || printerLoading || printers.length === 0
              }
            >
              <option value="">Select a printer</option>

              {printers.map((printer) => (
                <option key={printer.name} value={printer.name}>
                  {printer.name}
                  {printer.isDefault ? " (Default)" : ""}
                </option>
              ))}
            </select>

            {!printerLoading && printerStatus && printers.length === 0 && (
              <p className="muted">No installed USB printers found.</p>
            )}
          </div>
        )}

        {/* BLUETOOTH SELECTION */}

        {connectionType === "bluetooth" && (
          <div className="bluetooth-printer-settings">
            <div className="bluetooth-discovery-heading">
              <div>
                <strong>Bluetooth devices</strong>
                <p className="muted">
                  Discover paired Bluetooth printers on this computer.
                </p>
              </div>

              <button
                type="button"
                className="btn secondary"
                onClick={refreshBluetoothDevices}
                disabled={bluetoothLoading}
              >
                {bluetoothLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Search size={16} />
                )}
                Discover
              </button>
            </div>

            <label htmlFor="bluetooth-printer">Select Bluetooth printer</label>

            <select
              id="bluetooth-printer"
              value={selectedBluetoothAddress}
              onChange={(e) => handleBluetoothSelection(e.target.value)}
            >
              <option value="">Select a Bluetooth device</option>

              {bluetoothDevices.map((device) => (
                <option key={device.address} value={device.address}>
                  {device.name} ({device.address})
                </option>
              ))}
            </select>

            <label>
              Printer name
              <input
                value={bluetoothName}
                onChange={(e) => setBluetoothName(e.target.value)}
                placeholder="P58E"
              />
            </label>

            <label>
              Bluetooth MAC address
              <input
                value={selectedBluetoothAddress}
                onChange={(e) =>
                  setSelectedBluetoothAddress(e.target.value.toUpperCase())
                }
                placeholder="02:00:46:61:5F:5C"
              />
            </label>

            <div className="bluetooth-fields">
              <label>
                RFCOMM channel
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={bluetoothChannel}
                  onChange={(e) => setBluetoothChannel(e.target.value)}
                />
              </label>

              <label>
                Device path
                <input
                  value={bluetoothDevicePath}
                  onChange={(e) => setBluetoothDevicePath(e.target.value)}
                  placeholder="/dev/rfcomm0"
                />
              </label>
            </div>

            {bluetoothDevices.length === 0 && (
              <p className="muted printer-help">
                No Bluetooth devices discovered yet. Pair your printer using
                your computer's Bluetooth settings, then select Discover.
              </p>
            )}
          </div>
        )}

        {/* CURRENT PRINTER */}

        {printerStatus?.configured && (
          <div className="printer-current">
            <div>
              {printerStatus.connectionType === "bluetooth" ? (
                <Bluetooth size={17} />
              ) : (
                <Usb size={17} />
              )}

              <span>Currently configured printer</span>
            </div>

            <strong>{printerStatus.printer}</strong>
          </div>
        )}

        {/* CONNECTION INFORMATION */}

        {printerStatus && (
          <div className="printer-connection-info">
            <span>
              <Wifi size={15} />
              {printerStatus.connection || "Local printer connection"}
            </span>

            {connectionType === "usb" ? (
              <span>
                <Printer size={15} />
                {printers.length} USB printer(s) detected
              </span>
            ) : (
              <span>
                <Bluetooth size={15} />
                {bluetoothDevices.length} Bluetooth device(s) detected
              </span>
            )}
          </div>
        )}

        {connectionType === "bluetooth" &&
          printerStatus?.connectionType === "bluetooth" && (
            <div className="printer-connection-info">
              <span>Device: {printerStatus.bluetoothDevicePath}</span>

              <span
                className={
                  printerStatus.permissionGranted
                    ? "printer-permission-ok"
                    : "printer-permission-error"
                }
              >
                {printerStatus.permissionGranted
                  ? "Device permission granted"
                  : "Device permission unavailable"}
              </span>
            </div>
          )}

        {/* ACTIONS */}

        <div className="printer-actions">
          <button
            type="button"
            className="btn primary"
            onClick={handleConfigurePrinter}
            disabled={
              !printerPaired ||
              !printerStatus ||
              printerSaving ||
              printerLoading ||
              (connectionType === "usb" && !selectedPrinter) ||
              (connectionType === "bluetooth" && !selectedBluetoothAddress)
            }
          >
            {printerSaving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={16} />
                Save printer
              </>
            )}
          </button>

          <button
            type="button"
            className="btn secondary"
            onClick={handleTestPrinter}
            disabled={
              !printerPaired ||
              !printerStatus?.configured ||
              printerTesting ||
              printerLoading ||
              printerStatus.connectionType !== connectionType
            }
          >
            {printerTesting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Printing...
              </>
            ) : (
              <>
                <Printer size={16} />
                Print test receipt
              </>
            )}
          </button>
        </div>

        {!printerStatus && !printerLoading && (
          <p className="muted printer-help">
            Make sure the Printer Agent is running on this computer. Its local
            address is http://127.0.0.1:3333.
          </p>
        )}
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
