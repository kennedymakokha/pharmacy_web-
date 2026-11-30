
const PRINTER_URL =
  import.meta.env.VITE_PRINTER_URL || "http://127.0.0.1:3333";

const PRINTER_TOKEN =
  import.meta.env.VITE_PRINTER_TOKEN || "";

async function printerRequest(endpoint, options = {}) {
  const { authenticated = false, ...fetchOptions } = options;

  const headers = {
    ...(fetchOptions.body ? { "Content-Type": "application/json" } : {}),
    ...(authenticated ? { "x-printer-token": PRINTER_TOKEN } : {}),
    ...fetchOptions.headers,
  };

  let response;

  try {
    response = await fetch(`${PRINTER_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new Error(
      "Cannot connect to the printer agent. Make sure the printer application is running."
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response received from the printer agent.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message ||
        result.error ||
        `Printer request failed (${response.status}).`
    );
  }

  return result;
}

// Get printer agent status
export async function getPrinterStatus() {
  const result = await printerRequest("/api/status");
  return result.data ?? result;
}

// Get available USB/CUPS printers
export async function getAvailablePrinters() {
  const result = await printerRequest("/api/printers");
  return result.printers ?? result.data?.printers ?? [];
}

// Get paired/known Bluetooth devices
export async function getAvailableBluetoothDevices() {
  const result = await printerRequest("/api/bluetooth/devices");
  return result.devices ?? result.data?.devices ?? [];
}

// Configure USB or Bluetooth printer
export async function configurePrinter(config) {
  const payload =
    typeof config === "string"
      ? {
          connectionType: "usb",
          printerName: config,
        }
      : config;

  if (!payload || !payload.connectionType) {
    throw new Error("Select a printer connection type.");
  }

  if (payload.connectionType === "usb" && !payload.printerName) {
    throw new Error("Select a USB printer.");
  }

  if (
    payload.connectionType === "bluetooth" &&
    !payload.bluetoothAddress
  ) {
    throw new Error("Select a Bluetooth printer.");
  }

  return printerRequest("/api/configure", {
    method: "POST",
    authenticated: true,
    body: JSON.stringify(payload),
  });
}

// Send receipt to the printer agent
export async function printReceipt(receipt) {
  if (!receipt) {
    throw new Error("Receipt information is required.");
  }

  return printerRequest("/api/print", {
    method: "POST",
    authenticated: true,
    body: JSON.stringify(receipt),
  });
}
