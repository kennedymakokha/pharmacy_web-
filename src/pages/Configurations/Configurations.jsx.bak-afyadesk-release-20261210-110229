
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bluetooth,
  CheckCircle2,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Usb,
  Wifi,
} from "lucide-react";

import { useGetMyPharmacyQuery } from "../../app/services/pharmacyApi";
import {
  getPrinterStatus,
  getAvailablePrinters,
  getAvailableBluetoothDevices,
  configurePrinter,
  printReceipt,
  pairPrinterAutomatically,
} from "../../app/services/printerService";
import "./configurations.css";

const PRINTER_AGENT_VERSION = "1.0.7";

const PRINTER_AGENT_RELEASE =
  "https://github.com/kennedymakokha/phamacy-printer-agent-/releases/download/v1.0.7";

const installerLinks = {
  windows: `${PRINTER_AGENT_RELEASE}/Pharmacy.Printer.Agent.Setup.1.0.7.exe`,
  linuxDeb: `${PRINTER_AGENT_RELEASE}/pharmacy-printer-agent_1.0.7_amd64.deb`,
  linuxAppImage: `${PRINTER_AGENT_RELEASE}/Pharmacy.Printer.Agent-1.0.7.AppImage`,
};

function ConfigurationsPage({ notify }) {
  const { data } = useGetMyPharmacyQuery();
  const pharmacy = data?.data;

  const [printerStatus, setPrinterStatus] = useState(null);
  const [printers, setPrinters] = useState([]);
  const [bluetoothDevices, setBluetoothDevices] = useState([]);

  const [connectionType, setConnectionType] = useState("usb");
  const [paperProfile, setPaperProfile] = useState("58mm");

  const [selectedPrinter, setSelectedPrinter] = useState("");
  const [selectedBluetoothAddress, setSelectedBluetoothAddress] =
    useState("");

  const [bluetoothName, setBluetoothName] = useState("");
  const [bluetoothChannel, setBluetoothChannel] = useState(1);
  const [bluetoothDevicePath, setBluetoothDevicePath] =
    useState("/dev/rfcomm0");

  const [printerLoading, setPrinterLoading] = useState(true);
  const [bluetoothLoading, setBluetoothLoading] = useState(false);
  const [printerSaving, setPrinterSaving] = useState(false);
  const [printerTesting, setPrinterTesting] = useState(false);
  const [printerError, setPrinterError] = useState("");

  const [printerPaired, setPrinterPaired] = useState(false);
  const [printerPairing, setPrinterPairing] = useState(false);
  const [printerPairingMessage, setPrinterPairingMessage] = useState(
    "Connect to the printer agent to begin."
  );

  const notifyRef = useRef(notify);

  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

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
        setSelectedBluetoothAddress(status.bluetoothAddress || "");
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
  // BLUETOOTH SELECTION
  // ---------------------------------------------

  const handleBluetoothSelection = (address) => {
    setSelectedBluetoothAddress(address);

    const device = bluetoothDevices.find(
      (item) => item.address === address
    );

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
      setPrinterError(
        "Pair this browser with the printer before configuring it."
      );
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
      setPrinterError(
        "Pair this browser with the printer before testing it."
      );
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

  return (
    <div className="configurations-page">
      {/* PRINTER AGENT INSTALLERS */}

      <section className="panel installer-panel">
        <div className="config-section-heading">
          <div>
            <h3>
              <Download size={19} />
              Printer Agent installers
            </h3>

            <p className="muted">
              Install the local Pharmacy Printer Agent on each computer
              that will print receipts.
            </p>
          </div>
        </div>

        <div className="installer-grid">
          {/* WINDOWS */}

          <article className="installer-card">
            <div className="installer-icon windows" aria-label="Windows">
              <span className="windows-logo">
                <i></i>
                <i></i>
                <i></i>
                <i></i>
              </span>
            </div>

            <div className="installer-card-content">
              <strong>Windows installer</strong>

              <p className="muted">
                Windows 10/11 · 64-bit · Setup executable
              </p>

              <p className="muted">
                Version {PRINTER_AGENT_VERSION}
              </p>

              <a
                className="btn primary installer-download"
                href={installerLinks.windows}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={16} />
                Download for Windows
              </a>
            </div>
          </article>

          {/* LINUX DEB */}

          <article className="installer-card">
            <div className="installer-icon linux" aria-label="Linux">
              <span className="linux-logo">🐧</span>
            </div>

            <div className="installer-card-content">
              <strong>Linux installer</strong>

              <p className="muted">
                Debian / Ubuntu · 64-bit · DEB package
              </p>

              <p className="muted">
                Version {PRINTER_AGENT_VERSION}
              </p>

              <a
                className="btn primary installer-download"
                href={installerLinks.linuxDeb}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={16} />
                Download DEB
              </a>
            </div>
          </article>

          {/* LINUX APPIMAGE */}

          <article className="installer-card">
            <div
              className="installer-icon linux"
              aria-label="Linux AppImage"
            >
              <span className="linux-logo">🐧</span>
            </div>

            <div className="installer-card-content">
              <strong>Linux AppImage</strong>

              <p className="muted">
                Linux · 64-bit · Portable application
              </p>

              <p className="muted">
                Version {PRINTER_AGENT_VERSION}
              </p>

              <a
                className="btn primary installer-download"
                href={installerLinks.linuxAppImage}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={16} />
                Download AppImage
              </a>
            </div>
          </article>

          {/* MACOS */}

          <article className="installer-card">
            <div className="installer-icon mac" aria-label="macOS">
              <span className="mac-logo">●</span>
            </div>

            <div className="installer-card-content">
              <strong>macOS installer</strong>

              <p className="muted">
                macOS · Apple Silicon and Intel
              </p>

              <p className="muted">
                Version {PRINTER_AGENT_VERSION} · Coming soon
              </p>

              <button
                type="button"
                className="btn secondary installer-download"
                disabled
              >
                <Download size={16} />
                macOS installer coming soon
              </button>
            </div>
          </article>
        </div>

        <p className="muted installer-note">
          Printer Agent version {PRINTER_AGENT_VERSION} is available
          for Windows 64-bit and Linux 64-bit. Install and start the
          agent on each computer, then refresh the connection status
          below. The agent runs locally at http://127.0.0.1:3333.
          The macOS installer will be published separately when ready.
        </p>
      </section>

      {/* PHARMACY MANAGEMENT SYSTEM DESKTOP INSTALLERS */}

      <section className="panel installer-panel">
        <div className="installer-heading">
          <div>
            <h3>Pharmacy Management System Desktop Installers</h3>
            <p>
              Download the Pharmacy Management System desktop application
              for your operating system.
            </p>
          </div>
        </div>

        <div className="installer-grid">
          {/* WINDOWS */}
          <article className="installer-card">
            <div className="installer-icon windows">
              <span className="windows-logo">
                <i />
                <i />
                <i />
                <i />
              </span>
            </div>

            <div className="installer-card-content">
              <strong>Windows 10 / 11</strong>
              <p>64-bit Windows desktop installer.</p>
              <p className="muted">Version 1.0.0</p>

              <a
                className="btn btn-primary installer-download"
                href="https://github.com/kennedymakokha/phamacy-printer-agent-/releases/download/untagged-58e853a30810675ddd19/Pharmacy.Management.System.Setup.1.0.0.exe"
                download
              >
                <Download size={15} />
                Download EXE
              </a>
            </div>
          </article>

          {/* LINUX DEB */}
          <article className="installer-card">
            <div className="installer-icon linux">
              <span className="linux-logo">🐧</span>
            </div>

            <div className="installer-card-content">
              <strong>Linux DEB</strong>
              <p>For Ubuntu, Debian and compatible distributions.</p>
              <p className="muted">Version 1.0.0</p>

              <a
                className="btn btn-primary installer-download"
                href="https://github.com/kennedymakokha/phamacy-printer-agent-/releases/download/untagged-58e853a30810675ddd19/pharmacy-management-system_1.0.0_amd64.deb"
                download
              >
                <Download size={15} />
                Download DEB
              </a>
            </div>
          </article>

          {/* APPIMAGE NOT INCLUDED IN THE CURRENT GITHUB RELEASE */}
          <article className="installer-card">
            <div className="installer-icon linux">
              <span className="linux-logo">🐧</span>
            </div>

            <div className="installer-card-content">
              <strong>Linux AppImage</strong>
              <p>Portable application for 64-bit Linux systems.</p>
              <p className="muted">Not available in release 1.0.0</p>
              <button className="btn btn-primary installer-download" disabled>
                AppImage unavailable
              </button>
            </div>
          </article>
        </div>

        <p className="installer-note">
          Windows and Linux DEB installers download directly from the Pharmacy
          Management System Desktop v1.0.0 GitHub release. The release is
          currently marked as a draft; publish it on GitHub before making these
          downloads available to users. An AppImage is not included in this release.
        </p>
      </section>

      {/* RECEIPT PRINTER CONFIGURATION */}

      <div className="panel printer-settings-panel">
        <div className="printer-settings-heading">
          <div>
            <h3>
              <Printer />
              Receipt printer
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
                Pair this browser with the printer agent installed on
                this computer.
              </p>
            </div>
          </div>

          <div className="printer-pairing-status">
            <span
              className={`printer-pairing-indicator ${
                printerPaired ? "paired" : "unpaired"
              }`}
            />

            <strong>
              {printerPaired ? "Browser paired" : "Browser not paired"}
            </strong>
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
            <p
              className={`printer-pairing-message ${
                printerPaired ? "success" : ""
              }`}
            >
              {printerPairingMessage}
            </p>
          )}

          <p className="muted printer-pairing-help">
            The browser connects securely to the printer agent
            automatically. No installation token or terminal commands
            are required.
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
          <label htmlFor="printer-paper-profile">
            Thermal paper width
          </label>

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
            <label htmlFor="printer-selection">
              Installed USB printers
            </label>

            <select
              id="printer-selection"
              value={selectedPrinter}
              onChange={(e) => setSelectedPrinter(e.target.value)}
              disabled={
                !printerStatus ||
                printerLoading ||
                printers.length === 0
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

            {!printerLoading &&
              printerStatus &&
              printers.length === 0 && (
                <p className="muted">
                  No installed USB printers found.
                </p>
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

            <label htmlFor="bluetooth-printer">
              Select Bluetooth printer
            </label>

            <select
              id="bluetooth-printer"
              value={selectedBluetoothAddress}
              onChange={(e) =>
                handleBluetoothSelection(e.target.value)
              }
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
                  setSelectedBluetoothAddress(
                    e.target.value.toUpperCase()
                  )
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
                  onChange={(e) =>
                    setBluetoothChannel(e.target.value)
                  }
                />
              </label>

              <label>
                Device path

                <input
                  value={bluetoothDevicePath}
                  onChange={(e) =>
                    setBluetoothDevicePath(e.target.value)
                  }
                  placeholder="/dev/rfcomm0"
                />
              </label>
            </div>

            {bluetoothDevices.length === 0 && (
              <p className="muted printer-help">
                No Bluetooth devices discovered yet. Pair your printer
                using your computer's Bluetooth settings, then select
                Discover.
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
              <span>
                Device: {printerStatus.bluetoothDevicePath}
              </span>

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
              (connectionType === "bluetooth" &&
                !selectedBluetoothAddress)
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
            Make sure the Printer Agent is running on this computer.
            Its local address is http://127.0.0.1:3333.
          </p>
        )}
      </div>
    </div>
  );
}

export default ConfigurationsPage;